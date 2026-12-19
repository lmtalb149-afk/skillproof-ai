import { GoogleGenAI } from '@google/genai';

export const AI_MODEL = 'gemini-4-hydrogen';

export interface VercelRequestLike {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
}

export interface VercelResponseLike {
  status: (code: number) => VercelResponseLike;
  setHeader: (name: string, value: string) => void;
  json: (payload: unknown) => void;
  end: () => void;
}

export function setJsonHeaders(res: VercelResponseLike): void {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
}

export function parseRequestBody(req: VercelRequestLike): Record<string, unknown> {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    const trimmed = req.body.trim();
    if (!trimmed) return {};
    try {
      const parsed = JSON.parse(trimmed);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  if (typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  return {};
}

export function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function safeParseJson<T>(raw: string | undefined, fallbackError: string): T {
  if (!raw || !raw.trim()) {
    throw new Error(fallbackError);
  }
  const cleaned = raw.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  if (!cleaned) {
    throw new Error(fallbackError);
  }
  return JSON.parse(cleaned) as T;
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

export async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && isRetryableError(err)) {
        const delayMs = 600 * (attempt + 1);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

export function extractGeminiError(
  err: unknown,
  lang: 'ar' | 'en' = 'ar',
): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);

  if (msg.includes('GEMINI_API_KEY_MISSING')) {
    return {
      status: 503,
      message:
        lang === 'ar'
          ? 'خدمة الذكاء الاصطناعي غير مهيأة حالياً على الخادم. يرجى إضافة GEMINI_API_KEY في إعدادات متغيرات البيئة على Vercel ثم إعادة النشر.'
          : 'AI service is not configured on the server. Please add GEMINI_API_KEY in Vercel Environment Variables and redeploy.',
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
          : 'Could not parse AI service response. Please retry.',
    };
  }

  return {
    status: 500,
    message:
      lang === 'ar'
        ? 'حدث خطأ غير متوقع أثناء الاتصال بخدمة الذكاء الاصطناعي. يرجى إعادة المحاولة.'
        : msg || 'Unexpected AI service error. Please retry.',
  };
}

export function ensurePostMethod(
  req: VercelRequestLike,
  res: VercelResponseLike,
  lang: 'ar' | 'en' = 'ar',
): boolean {
  setJsonHeaders(res);
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return false;
  }
  if (req.method !== 'POST') {
    res.status(405).json({
      error: lang === 'ar' ? 'طريقة الطلب غير مدعومة.' : 'Method not allowed.',
    });
    return false;
  }
  return true;
}
