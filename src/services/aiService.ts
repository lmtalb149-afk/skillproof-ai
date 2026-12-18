import {
  AssessmentQuestion,
  InterviewEvaluation,
  InterviewMessage,
  Language,
  MatchAnalysis,
} from '../types';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function generateSkillAssessment(
  skill: string,
  lang: Language,
): Promise<{ skill: string; questions: AssessmentQuestion[] }> {
  return postJson('/api/ai/assessment/generate', { skill, lang });
}

export async function extractSkillsFromJob(
  title: string,
  description: string,
  lang: Language,
): Promise<string[]> {
  const data = await postJson<{ skills: string[] }>('/api/ai/extract-skills', {
    title,
    description,
    lang,
  });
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
  return postJson('/api/ai/match', params);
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
  return postJson('/api/ai/interview', params);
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
