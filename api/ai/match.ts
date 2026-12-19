import {
  AI_MODEL,
  ensurePostMethod,
  extractGeminiError,
  getAiClient,
  parseRequestBody,
  safeParseJson,
  VercelRequestLike,
  VercelResponseLike,
  withRetry,
} from '../_gemini';

export const maxDuration = 60;

export default async function handler(req: VercelRequestLike, res: VercelResponseLike) {
  const body = parseRequestBody(req);
  const lang = body.lang === 'en' ? 'en' : 'ar';

  if (!ensurePostMethod(req, res, lang)) return;

  try {
    const jobTitle = typeof body.jobTitle === 'string' ? body.jobTitle.slice(0, 140) : '';
    const jobDescription =
      typeof body.jobDescription === 'string' ? body.jobDescription.slice(0, 2000) : '';
    const requiredSkills: string[] = Array.isArray(body.requiredSkills)
      ? body.requiredSkills.slice(0, 25).map(String)
      : [];
    const candidateVerifiedSkills: string[] = Array.isArray(body.candidateVerifiedSkills)
      ? body.candidateVerifiedSkills.slice(0, 30).map(String)
      : [];
    const candidateAllSkills: string[] = Array.isArray(body.candidateAllSkills)
      ? body.candidateAllSkills.slice(0, 30).map(String)
      : [];

    const ai = getAiClient();
    const explanationLang = lang === 'ar' ? 'Arabic' : 'English';

    const parsed = await withRetry(async () => {
      const interaction = await ai.interactions.create({
        model: AI_MODEL,
        system_instruction:
          'You evaluate skill-based job fit fairly without considering degrees or titles. Verified skills carry full weight (1.0x) and unverified claimed skills carry partial weight (0.35x). Recognize semantic equivalents (e.g., ReactJS = React, Node = Node.js, UI Design = Figma/UI).',
        input: `Job Title: ${jobTitle}
Job Summary: ${jobDescription}
Required Skills: ${JSON.stringify(requiredSkills)}
Candidate Verified Skills (passed assessment >= 70%): ${JSON.stringify(candidateVerifiedSkills)}
Candidate All Listed Skills: ${JSON.stringify(candidateAllSkills)}

Compute a realistic matchScore (integer 0-100), list which required skills are matched (semantically or directly), list missing/unverified skills, and write a concise 2-sentence explanation in ${explanationLang}.`,
        store: false,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              matchScore: { type: 'integer' },
              matchedSkills: { type: 'array', items: { type: 'string' } },
              missingSkills: { type: 'array', items: { type: 'string' } },
              explanation: { type: 'string' },
            },
            required: ['matchScore', 'matchedSkills', 'missingSkills', 'explanation'],
          },
        },
      });

      return safeParseJson<{
        matchScore: number;
        matchedSkills: string[];
        missingSkills: string[];
        explanation: string;
      }>(interaction.output_text, 'Empty response from AI matcher.');
    }, 2);

    res.status(200).json({
      matchScore: Math.max(0, Math.min(100, Math.round(parsed.matchScore || 0))),
      matchedSkills: Array.isArray(parsed.matchedSkills) ? parsed.matchedSkills : [],
      missingSkills: Array.isArray(parsed.missingSkills) ? parsed.missingSkills : [],
      explanation: typeof parsed.explanation === 'string' ? parsed.explanation.slice(0, 1000) : '',
    });
  } catch (err) {
    const { status, message } = extractGeminiError(err, lang);
    res.status(status).json({ error: message });
  }
}
