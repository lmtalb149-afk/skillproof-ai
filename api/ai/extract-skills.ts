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
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 140) : '';
    const description =
      typeof body.description === 'string' ? body.description.trim().slice(0, 4000) : '';

    if (!description || description.length < 10) {
      res.status(400).json({
        error:
          lang === 'ar'
            ? 'يرجى كتابة وصف وظيفي من 10 أحرف على الأقل لاستخراج المهارات.'
            : 'Please provide a job description of at least 10 characters.',
      });
      return;
    }

    const ai = getAiClient();
    const parsed = await withRetry(async () => {
      const interaction = await ai.interactions.create({
        model: AI_MODEL,
        system_instruction:
          'You are an expert talent intelligence parser. Extract concise, standardized, verifiable skills from job descriptions.',
        input: `Job Title: ${title || 'Not specified'}\nJob Description:\n${description}\n\nExtract 4 to 10 concrete required skills (short 1-3 word skill labels, no degrees or soft fluff). Prefer concise industry-standard names${lang === 'ar' ? ' (keep technical frameworks/tools in English like React, Python, SQL, Figma, or clean Arabic for domain skills)' : ''}.`,
        store: false,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              skills: {
                type: 'array',
                items: { type: 'string' },
              },
            },
            required: ['skills'],
          },
        },
      });

      return safeParseJson<{ skills: string[] }>(
        interaction.output_text,
        'Empty response from skill extractor.',
      );
    }, 2);

    const uniqueSkills = Array.from(
      new Set(
        (parsed.skills || [])
          .map((s) => s.trim())
          .filter((s) => s.length >= 1 && s.length <= 60),
      ),
    ).slice(0, 15);

    res.status(200).json({ skills: uniqueSkills });
  } catch (err) {
    const { status, message } = extractGeminiError(err, lang);
    res.status(status).json({ error: message });
  }
}
