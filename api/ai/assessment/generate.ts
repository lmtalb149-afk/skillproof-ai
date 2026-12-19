import { GoogleGenAI } from '@google/genai';

export const maxDuration = 60;

const PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODEL = 'gemini-helium';
const TOTAL_TIMEOUT_MS = 48000;
const ATTEMPT_TIMEOUT_MS = 18000;

type AnyReq = {
  method?: string;
  body?: unknown;
  on?: (event: string, cb: (...args: unknown[]) => void) => void;
};

type AnyRes = {
  statusCode?: number;
  setHeader?: (name: string, value: string) => void;
  status?: (code: number) => AnyRes;
  json?: (payload: unknown) => void;
  end?: (chunk?: string) => void;
};

function sendJson(res: AnyRes, status: number, payload: unknown): void {
  try {
    res.setHeader?.('Content-Type', 'application/json; charset=utf-8');
    res.setHeader?.('Cache-Control', 'no-store');
    if (typeof res.status === 'function' && typeof res.json === 'function') {
      res.status(status).json?.(payload);
      return;
    }
    res.statusCode = status;
    res.end?.(JSON.stringify(payload));
  } catch {
    try {
      res.statusCode = status;
      res.end?.(JSON.stringify(payload));
    } catch {
      // Response already closed
    }
  }
}

async function readBody(req: AnyReq): Promise<Record<string, unknown>> {
  const parseString = (raw: string): Record<string, unknown> => {
    const trimmed = raw.trim();
    if (!trimmed) return {};
    try {
      const parsed = JSON.parse(trimmed);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  };

  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') return parseString(req.body);
    if (Buffer.isBuffer(req.body)) return parseString(req.body.toString('utf8'));
    if (typeof req.body === 'object') return req.body as Record<string, unknown>;
  }

  if (typeof req.on !== 'function') return {};

  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    const timer = setTimeout(() => resolve({}), 5000);
    req.on?.('data', (chunk: unknown) => {
      if (Buffer.isBuffer(chunk)) chunks.push(chunk);
      else if (typeof chunk === 'string') chunks.push(Buffer.from(chunk, 'utf8'));
    });
    req.on?.('end', () => {
      clearTimeout(timer);
      resolve(parseString(Buffer.concat(chunks).toString('utf8')));
    });
    req.on?.('error', () => {
      clearTimeout(timer);
      resolve({});
    });
  });
}

function withTimeout<T>(promise: Promise<T>, ms: number, code = 'AI_TIMEOUT'): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(code)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

function isRetryableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  if (
    msg.includes('GEMINI_API_KEY_MISSING') ||
    msg.includes('API_KEY_INVALID') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('403') ||
    msg.includes('400')
  ) {
    return false;
  }
  return (
    msg.includes('AI_TIMEOUT') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('500') ||
    msg.includes('502') ||
    msg.includes('503') ||
    msg.includes('504') ||
    msg.includes('fetch failed') ||
    msg.includes('ETIMEDOUT') ||
    msg.includes('ECONNRESET') ||
    msg.includes('Empty response')
  );
}

async function withRetry<T>(fn: (attempt: number) => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && isRetryableError(err)) {
        await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

function safeParseJson<T>(raw: string | undefined, fallbackError: string): T {
  if (!raw || !raw.trim()) {
    throw new Error(fallbackError);
  }
  const cleaned = raw.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  if (!cleaned) {
    throw new Error(fallbackError);
  }
  return JSON.parse(cleaned) as T;
}

function extractGeminiError(err: unknown, lang: 'ar' | 'en'): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);

  if (msg.includes('GEMINI_API_KEY_MISSING')) {
    return {
      status: 503,
      message:
        lang === 'ar'
          ? 'خدمة الذكاء الاصطناعي غير مهيأة حالياً على الخادم. يرجى إضافة GEMINI_API_KEY في متغيرات البيئة على Vercel ثم إعادة النشر.'
          : 'AI service is not configured on the server. Please add GEMINI_API_KEY in Vercel Environment Variables and redeploy.',
    };
  }

  if (msg.includes('AI_TIMEOUT')) {
    return {
      status: 504,
      message:
        lang === 'ar'
          ? 'انتهت مهلة الاتصال بخدمة الذكاء الاصطناعي. يرجى الضغط على "إعادة المحاولة".'
          : 'AI service request timed out. Please click Retry.',
    };
  }

  if (msg.includes('403') || msg.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message:
        lang === 'ar'
          ? 'تم رفض الوصول إلى خدمة الذكاء الاصطناعي. يرجى التحقق من صلاحية GEMINI_API_KEY.'
          : 'Gemini API permission denied. Please verify your GEMINI_API_KEY.',
    };
  }

  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        lang === 'ar'
          ? 'تم الوصول إلى حد الطلبات المؤقت لخدمة الذكاء الاصطناعي. يرجى الانتظار لحظات والمحاولة مجدداً.'
          : 'AI rate limit reached temporarily. Please try again in a moment.',
    };
  }

  if (msg.includes('API_KEY_INVALID') || msg.includes('400')) {
    return {
      status: 400,
      message:
        lang === 'ar'
          ? 'مفتاح GEMINI_API_KEY غير صالح أو البيانات المرسلة غير مكتملة.'
          : 'Invalid GEMINI_API_KEY or malformed request.',
    };
  }

  if (msg.includes('JSON') || msg.includes('Empty response')) {
    return {
      status: 502,
      message:
        lang === 'ar'
          ? 'تعذر قراءة رد خدمة الذكاء الاصطناعي بشكل صحيح. يرجى الضغط على "إعادة المحاولة".'
          : 'Could not parse AI service response. Please click Retry.',
    };
  }

  return {
    status: 500,
    message:
      lang === 'ar'
        ? 'حدث خطأ غير متوقع أثناء الاتصال بخدمة الذكاء الاصطناعي. يرجى الضغط على "إعادة المحاولة".'
        : msg || 'Unexpected AI service error. Please retry.',
  };
}

export default async function handler(req: AnyReq, res: AnyRes) {
  let lang: 'ar' | 'en' = 'ar';
  try {
    if (req.method === 'OPTIONS') {
      res.setHeader?.('Allow', 'POST, OPTIONS');
      res.statusCode = 204;
      if (typeof res.status === 'function') res.status(204).end?.();
      else res.end?.();
      return;
    }

    const body = await readBody(req);
    lang = body.lang === 'en' ? 'en' : 'ar';

    if (req.method !== 'POST') {
      sendJson(res, 405, {
        error: lang === 'ar' ? 'طريقة الطلب غير مدعومة.' : 'Method not allowed.',
      });
      return;
    }

    const skill = typeof body.skill === 'string' ? body.skill.trim().slice(0, 80) : '';
    if (!skill) {
      sendJson(res, 400, {
        error: lang === 'ar' ? 'يرجى تحديد اسم المهارة لبدء الاختبار.' : 'Skill name is required.',
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY_MISSING');
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const languageDirective =
      lang === 'ar'
        ? 'Write all questions, options, and explanations in clear, natural modern Arabic (keeping standard technical terms like React, SQL, API in English where appropriate).'
        : 'Write all questions, options, and explanations in clear, concise professional English.';

    const parsed = await withTimeout(
      withRetry(async (attempt) => {
        const model = attempt === 1 ? FALLBACK_MODEL : PRIMARY_MODEL;
        const interaction = await withTimeout(
          ai.interactions.create({
            model,
            system_instruction:
              'You are a senior technical & domain assessment designer. Create practical, scenario-based micro-assessments that test real applied competence rather than rote trivia.',
            input: `Generate exactly 5 multiple-choice assessment questions to verify practical proficiency in the skill: "${skill}". ${languageDirective} Each question must have 4 distinct options and exactly 1 unambiguous correct answer index (0-3).`,
            store: false,
            generation_config: { thinking_level: 'low' },
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  questions: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        id: { type: 'string' },
                        question: { type: 'string' },
                        options: {
                          type: 'array',
                          items: { type: 'string' },
                        },
                        correctIndex: { type: 'integer' },
                        explanation: { type: 'string' },
                      },
                      required: ['id', 'question', 'options', 'correctIndex', 'explanation'],
                    },
                  },
                },
                required: ['questions'],
              },
            },
          }),
          ATTEMPT_TIMEOUT_MS,
        );

        const result = safeParseJson<{
          questions: Array<{
            id: string;
            question: string;
            options: string[];
            correctIndex: number;
            explanation: string;
          }>;
        }>(interaction.output_text, 'Empty response from AI assessment generator.');

        if (!Array.isArray(result.questions) || result.questions.length < 5) {
          throw new Error('Empty response: incomplete 5-question assessment.');
        }
        return result;
      }, 2),
      TOTAL_TIMEOUT_MS,
    );

    const questions = parsed.questions.slice(0, 5).map((q, idx) => ({
      id: q.id || `q_${idx + 1}`,
      question: q.question,
      options: Array.isArray(q.options) ? q.options.slice(0, 4) : [],
      correctIndex:
        typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex <= 3
          ? q.correctIndex
          : 0,
      explanation: q.explanation || '',
    }));

    sendJson(res, 200, { skill, questions });
  } catch (err) {
    const { status, message } = extractGeminiError(err, lang);
    sendJson(res, status, { error: message });
  }
}
