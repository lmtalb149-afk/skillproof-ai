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
} from '../../_gemini';

export const maxDuration = 60;

export default async function handler(req: VercelRequestLike, res: VercelResponseLike) {
  const body = parseRequestBody(req);
  const lang = body.lang === 'en' ? 'en' : 'ar';

  if (!ensurePostMethod(req, res, lang)) return;

  try {
    const skill = typeof body.skill === 'string' ? body.skill.trim().slice(0, 80) : '';
    if (!skill) {
      res.status(400).json({
        error: lang === 'ar' ? 'يرجى تحديد اسم المهارة لبدء الاختبار.' : 'Skill name is required.',
      });
      return;
    }

    const ai = getAiClient();
    const languageDirective =
      lang === 'ar'
        ? 'Write all questions, options, and explanations in clear, natural modern Arabic (keeping standard technical terms like React, SQL, API in English where appropriate).'
        : 'Write all questions, options, and explanations in clear, concise professional English.';

    const parsed = await withRetry(async () => {
      const interaction = await ai.interactions.create({
        model: AI_MODEL,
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
      });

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
    }, 2);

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

    res.status(200).json({ skill, questions });
  } catch (err) {
    const { status, message } = extractGeminiError(err, lang);
    res.status(status).json({ error: message });
  }
}
