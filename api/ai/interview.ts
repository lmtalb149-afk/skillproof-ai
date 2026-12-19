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

    const ai = getAiClient();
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

    const parsed = await withRetry(async () => {
      const interaction = await ai.interactions.create({
        model: AI_MODEL,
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
      });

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
    }, 2);

    res.status(200).json({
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
    res.status(status).json({ error: message });
  }
}
