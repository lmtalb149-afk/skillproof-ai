import {
  AssessmentQuestion,
  InterviewEvaluation,
  InterviewMessage,
  Language,
  MatchAnalysis,
} from '../types';

function isTransientStatus(status: number): boolean {
  return status === 502 || status === 503 || status === 504;
}

const REQUEST_TIMEOUT_MS = 55000;

async function postJson<T>(url: string, body: unknown, lang: Language = 'ar'): Promise<T> {
  const maxAttempts = 2;
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      const rawText = await res.text();
      const trimmed = rawText.trim();

      if (!trimmed) {
        if (attempt < maxAttempts && isTransientStatus(res.status)) {
          await new Promise((r) => setTimeout(r, 700));
          continue;
        }
        throw new Error(
          lang === 'ar'
            ? 'لم يصل رد من خدمة الذكاء الاصطناعي (استجابة فارغة). يرجى الضغط على "إعادة المحاولة".'
            : 'Received an empty response from the AI service. Please click Retry.',
        );
      }

      if (/^<!doctype\s+html/i.test(trimmed) || /^<html[\s>]/i.test(trimmed)) {
        throw new Error(
          lang === 'ar'
            ? 'تعذر الوصول إلى مسار خدمة الذكاء الاصطناعي على الخادم. يرجى المحاولة لاحقاً أو التحقق من إعدادات النشر على Vercel.'
            : 'Could not reach the AI server endpoint. Please try again later or check Vercel deployment routing.',
        );
      }

      let data: unknown;
      try {
        data = JSON.parse(trimmed);
      } catch {
        if (attempt < maxAttempts && isTransientStatus(res.status)) {
          await new Promise((r) => setTimeout(r, 700));
          continue;
        }
        throw new Error(
          lang === 'ar'
            ? 'استلم التطبيق رداً غير صالح من الخادم. يرجى الضغط على "إعادة المحاولة".'
            : 'Received an invalid response format from the server. Please click Retry.',
        );
      }

      if (!res.ok) {
        const errPayload = data as { error?: string } | null;
        if (attempt < maxAttempts && isTransientStatus(res.status)) {
          await new Promise((r) => setTimeout(r, 700));
          continue;
        }
        throw new Error(
          errPayload?.error ||
            (lang === 'ar'
              ? `فشل الاتصال بخدمة الذكاء الاصطناعي (${res.status}). يرجى إعادة المحاولة.`
              : `AI request failed (${res.status}). Please retry.`),
        );
      }

      return data as T;
    } catch (err) {
      const isAbortErr =
        err instanceof DOMException && err.name === 'AbortError'
          ? true
          : err instanceof Error && err.name === 'AbortError';

      if (isAbortErr) {
        lastError = new Error(
          lang === 'ar'
            ? 'انتهت مهلة الاتصال بالخادم (استغرق الرد وقتاً أطول من المعتاد). يرجى الضغط على "إعادة المحاولة".'
            : 'Request timed out waiting for the AI server. Please click Retry.',
        );
        if (attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 700));
          continue;
        }
        break;
      }

      const message =
        err instanceof Error
          ? err.message
          : lang === 'ar'
            ? 'حدث خطأ غير متوقع أثناء الاتصال بالخادم.'
            : 'Unexpected error communicating with the server.';

      const isNetworkErr =
        err instanceof TypeError || /failed to fetch|networkerror|load failed/i.test(message);

      if (attempt < maxAttempts && isNetworkErr) {
        await new Promise((r) => setTimeout(r, 700));
        lastError = new Error(
          lang === 'ar'
            ? 'تعذر الاتصال بالخادم. تحقق من اتصال الإنترنت واضغط "إعادة المحاولة".'
            : 'Network error connecting to the server. Check your connection and retry.',
        );
        continue;
      }

      lastError = new Error(
        isNetworkErr
          ? lang === 'ar'
            ? 'تعذر الاتصال بالخادم. تحقق من اتصال الإنترنت واضغط "إعادة المحاولة".'
            : 'Network error connecting to the server. Check your connection and retry.'
          : message,
      );
      break;
    } finally {
      window.clearTimeout(timeoutId);
    }
  }

  throw (
    lastError ||
    new Error(
      lang === 'ar'
        ? 'تعذر إكمال طلب الذكاء الاصطناعي. يرجى إعادة المحاولة.'
        : 'Could not complete AI request. Please retry.',
    )
  );
}

export async function generateSkillAssessment(
  skill: string,
  lang: Language,
): Promise<{ skill: string; questions: AssessmentQuestion[] }> {
  return postJson('/api/ai/assessment/generate', { skill, lang }, lang);
}

export async function extractSkillsFromJob(
  title: string,
  description: string,
  lang: Language,
): Promise<string[]> {
  const data = await postJson<{ skills: string[] }>(
    '/api/ai/extract-skills',
    {
      title,
      description,
      lang,
    },
    lang,
  );
  return data.skills || [];
}

export async function analyzeJobMatch(params: {
  jobTitle: string;
  jobDescription: string;
  requiredSkills: string[];
  candidateVerifiedSkills: string[];
  candidateAllSkills: string[];
  lang: Language;
}): Promise<MatchAnalysis> {
  return postJson('/api/ai/match', params, params.lang);
}

export async function sendInterviewTurn(params: {
  jobTitle: string;
  jobDescription: string;
  requiredSkills: string[];
  verifiedSkills: string[];
  messages: InterviewMessage[];
  lang: Language;
}): Promise<{
  reply: string;
  isComplete: boolean;
  questionNumber: number;
  totalQuestions: number;
  evaluation?: InterviewEvaluation;
}> {
  return postJson('/api/ai/interview', params, params.lang);
}

export function computeQuickMatch(
  requiredSkills: string[],
  verifiedSkills: string[],
  allSkills: string[],
): { score: number; matchedVerified: string[]; matchedUnverified: string[]; missing: string[] } {
  if (!requiredSkills.length) {
    return { score: verifiedSkills.length > 0 ? 75 : 40, matchedVerified: [], matchedUnverified: [], missing: [] };
  }

  const norm = (s: string) => s.trim().toLowerCase();
  const verifiedSet = new Set(verifiedSkills.map(norm));
  const allSet = new Set(allSkills.map(norm));

  const matchedVerified: string[] = [];
  const matchedUnverified: string[] = [];
  const missing: string[] = [];

  let points = 0;
  for (const req of requiredSkills) {
    const nReq = norm(req);
    const hasVerified =
      verifiedSet.has(nReq) ||
      Array.from(verifiedSet).some((v) => v.includes(nReq) || nReq.includes(v));
    if (hasVerified) {
      points += 1;
      matchedVerified.push(req);
      continue;
    }

    const hasUnverified =
      allSet.has(nReq) || Array.from(allSet).some((s) => s.includes(nReq) || nReq.includes(s));
    if (hasUnverified) {
      points += 0.35;
      matchedUnverified.push(req);
    } else {
      missing.push(req);
    }
  }

  const score = Math.round((points / requiredSkills.length) * 100);
  return { score: Math.min(100, Math.max(0, score)), matchedVerified, matchedUnverified, missing };
}
