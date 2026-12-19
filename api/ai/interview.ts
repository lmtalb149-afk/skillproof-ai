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

    const jobTitle = typeof body.jobTitle === 'string' ? body.jobTitle.slice(0, 140) : '';
    const jobDescription =
      typeof body.jobDescription === 'string' ? body.jobDescription.slice(0, 2000) : '';
    const requiredSkills: string[] = Array.isArray(body.requiredSkills)
      ? body.requiredSkills.slice(0, 25).map(String)
      : [];
    const verifiedSkills: string[] = Array.isArray(body.verifiedSkills)
      ? body.verifiedSkills.slice(0, 30).map(String)
      : [];
    const messages: Array<{ role: 'user' | 'assistant'; content: string }> = Array.isArray(
      body.messages,
    )
      ? (body.messages.slice(-16) as Array<{ role: 'user' | 'assistant'; content: string }>)
      : [];

    const userAnswersCount = messages.filter((m) => m.role === 'user').length;
    const totalQuestions = 4;

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY_MISSING');
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const coachLang =
      lang === 'ar'
        ? 'Respond in clear, encouraging professional Arabic.'
        : 'Respond in clear, encouraging professional English.';

    const transcript =
      messages.length === 0
        ? 'The interview is just starting. Greet the candidate briefly and ask Question 1.'
        : messages
            .map((m) => `${m.role === 'user' ? 'Candidate' : 'Interviewer'}: ${m.content}`)
            .join('\n\n');

    const stageInstruction =
      userAnswersCount >= totalQuestions
        ? `The candidate has answered all ${totalQuestions} questions. Do NOT ask another question. Provide concise closing encouragement in "reply", set "isComplete" to true, and populate "evaluation" with an overall score (0-100), 2-3 specific strengths, and 2-3 actionable improvement tips based on their actual answers.`
        : `We are on question ${userAnswersCount + 1} of ${totalQuestions}. ${
            userAnswersCount > 0
              ? 'Briefly acknowledge and evaluate their previous answer in 1-2 sentences, then ask the next job-specific practical question.'
              : 'Welcome the candidate concisely and ask Question 1 tailored to the job requirements.'
          } Set "isComplete" to false.`;

    const parsed = await withTimeout(
      withRetry(async (attempt) => {
        const model = attempt === 1 ? FALLBACK_MODEL : PRIMARY_MODEL;
        const interaction = await withTimeout(
          ai.interactions.create({
            model,
            system_instruction: `You are an expert AI Interview Coach for SkillProof AI. ${coachLang} Focus strictly on practical skills, problem-solving, and job scenarios—never ask about degrees or years of formal education.`,
            input: `Target Role: ${jobTitle}
Job Description: ${jobDescription}
Required Skills: ${requiredSkills.join(', ')}
Candidate Verified Skills: ${verifiedSkills.join(', ') || 'None yet'}

Conversation so far:
${transcript}

Instruction: ${stageInstruction}`,
            store: false,
            generation_config: { thinking_level: 'low' },
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  reply: { type: 'string' },
                  isComplete: { type: 'boolean' },
                  questionNumber: { type: 'integer' },
                  totalQuestions: { type: 'integer' },
                  evaluation: {
                    type: 'object',
                    properties: {
                      score: { type: 'integer' },
                      strengths: { type: 'array', items: { type: 'string' } },
                      improvements: { type: 'array', items: { type: 'string' } },
                    },
                    required: ['score', 'strengths', 'improvements'],
                  },
                },
                required: ['reply', 'isComplete', 'questionNumber', 'totalQuestions'],
              },
            },
          }),
          ATTEMPT_TIMEOUT_MS,
        );

        return safeParseJson<{
          reply: string;
          isComplete: boolean;
          questionNumber: number;
          totalQuestions: number;
          evaluation?: {
            score: number;
            strengths: string[];
            improvements: string[];
          };
        }>(interaction.output_text, 'Empty response from AI interview coach.');
      }, 2),
      TOTAL_TIMEOUT_MS,
    );

    sendJson(res, 200, {
      reply: parsed.reply,
      isComplete: userAnswersCount >= totalQuestions ? true : Boolean(parsed.isComplete),
      questionNumber: Math.min(
        totalQuestions,
        userAnswersCount + (userAnswersCount >= totalQuestions ? 0 : 1),
      ),
      totalQuestions,
      evaluation: parsed.evaluation,
    });
  } catch (err) {
    const { status, message } = extractGeminiError(err, lang);
    sendJson(res, status, { error: message });
  }
}
