import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL = 'gemini-3.5-flash-lite';
const UPLOADS_DIR = path.resolve(__dirname, 'uploads', 'receipts');

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function safeParseJson<T>(raw: string | undefined, fallbackError: string): T {
  if (!raw) {
    throw new Error(fallbackError);
  }
  const cleaned = raw.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  return JSON.parse(cleaned) as T;
}

function isRetryableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  if (
    msg.includes('GEMINI_API_KEY') ||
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

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && isRetryableError(err)) {
        await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

function extractGeminiError(
  err: unknown,
  lang: 'ar' | 'en' = 'ar',
): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('GEMINI_API_KEY')) {
    return {
      status: 503,
      message:
        lang === 'ar'
          ? 'خدمة الذكاء الاصطناعي غير مهيأة حالياً على الخادم. يرجى إضافة GEMINI_API_KEY في إعدادات متغيرات البيئة.'
          : 'GEMINI_API_KEY is not configured on the server.',
    };
  }
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message:
        lang === 'ar'
          ? 'تم رفض الوصول إلى خدمة الذكاء الاصطناعي. يرجى التحقق من صلاحية GEMINI_API_KEY.'
          : 'Gemini API permission denied. Please verify your API key in Settings > Secrets.',
    };
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        lang === 'ar'
          ? 'تم الوصول إلى حد الطلبات المؤقت لخدمة الذكاء الاصطناعي. يرجى الانتظار لحظات والمحاولة مجدداً.'
          : 'Gemini API rate limit reached. Please try again in a moment.',
    };
  }
  if (msg.includes('API_KEY_INVALID') || msg.includes('400')) {
    return {
      status: 400,
      message:
        lang === 'ar'
          ? 'مفتاح GEMINI_API_KEY غير صالح أو البيانات المرسلة غير مكتملة.'
          : msg,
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
        : msg || 'Unexpected AI service error.',
  };
}

async function startServer() {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const app = express();
  app.use(express.json({ limit: '8mb' }));
  app.use('/uploads', express.static(path.resolve(__dirname, 'uploads')));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', hasGeminiKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/uploads/receipt', (req, res) => {
    try {
      const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
      const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        res.status(400).json({ error: 'Only JPG and PNG receipt images are allowed.' });
        return;
      }

      const mime = match[1];
      const ext = mime.includes('png') ? 'png' : 'jpg';
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.byteLength > 5 * 1024 * 1024) {
        res.status(400).json({ error: 'Receipt image must be smaller than 5MB.' });
        return;
      }

      const fileName = `rcpt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
      fs.writeFileSync(path.join(UPLOADS_DIR, fileName), buffer);
      res.json({ url: `/uploads/receipts/${fileName}` });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
    }
  });

  // 1. Micro-Assessment Generator (5 questions for a given skill)
  app.post('/api/ai/assessment/generate', async (req, res) => {
    try {
      const skill = typeof req.body?.skill === 'string' ? req.body.skill.trim().slice(0, 80) : '';
      const lang = req.body?.lang === 'en' ? 'en' : 'ar';
      if (!skill) {
        res.status(400).json({ error: 'Skill name is required.' });
        return;
      }

      const ai = getAiClient();
      const languageDirective =
        lang === 'ar'
          ? 'Write all questions, options, and explanations in clear, natural modern Arabic (keeping standard technical terms like React, SQL, API in English where appropriate).'
          : 'Write all questions, options, and explanations in clear, concise professional English.';

      const interaction = await withRetry(() => ai.interactions.create({
        model: MODEL,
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
      }));

      const parsed = safeParseJson<{
        questions: Array<{
          id: string;
          question: string;
          options: string[];
          correctIndex: number;
          explanation: string;
        }>;
      }>(interaction.output_text, 'Empty response from AI assessment generator.');

      const questions = (parsed.questions || []).slice(0, 5).map((q, idx) => ({
        id: q.id || `q_${idx + 1}`,
        question: q.question,
        options: Array.isArray(q.options) ? q.options.slice(0, 4) : [],
        correctIndex:
          typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex <= 3
            ? q.correctIndex
            : 0,
        explanation: q.explanation || '',
      }));

      if (questions.length < 5) {
        throw new Error('Could not generate a complete 5-question assessment.');
      }

      res.json({ skill, questions });
    } catch (err) {
      const reqLang = req.body?.lang === 'en' ? 'en' : 'ar';
      const { status, message } = extractGeminiError(err, reqLang);
      res.status(status).json({ error: message });
    }
  });

  // 2. Extract Required Skills from Job Description
  app.post('/api/ai/extract-skills', async (req, res) => {
    try {
      const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 140) : '';
      const description =
        typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 4000) : '';
      const lang = req.body?.lang === 'en' ? 'en' : 'ar';

      if (!description || description.length < 10) {
        res.status(400).json({ error: 'Please provide a job description of at least 10 characters.' });
        return;
      }

      const ai = getAiClient();
      const interaction = await withRetry(() => ai.interactions.create({
        model: MODEL,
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
      }));

      const parsed = safeParseJson<{ skills: string[] }>(
        interaction.output_text,
        'Empty response from skill extractor.',
      );

      const uniqueSkills = Array.from(
        new Set(
          (parsed.skills || [])
            .map((s) => s.trim())
            .filter((s) => s.length >= 1 && s.length <= 60),
        ),
      ).slice(0, 15);

      res.json({ skills: uniqueSkills });
    } catch (err) {
      const reqLang = req.body?.lang === 'en' ? 'en' : 'ar';
      const { status, message } = extractGeminiError(err, reqLang);
      res.status(status).json({ error: message });
    }
  });

  // 3. Semantic Job-to-Candidate Skill Match Analysis
  app.post('/api/ai/match', async (req, res) => {
    try {
      const jobTitle = typeof req.body?.jobTitle === 'string' ? req.body.jobTitle.slice(0, 140) : '';
      const jobDescription =
        typeof req.body?.jobDescription === 'string' ? req.body.jobDescription.slice(0, 2000) : '';
      const requiredSkills: string[] = Array.isArray(req.body?.requiredSkills)
        ? req.body.requiredSkills.slice(0, 25)
        : [];
      const candidateVerifiedSkills: string[] = Array.isArray(req.body?.candidateVerifiedSkills)
        ? req.body.candidateVerifiedSkills.slice(0, 30)
        : [];
      const candidateAllSkills: string[] = Array.isArray(req.body?.candidateAllSkills)
        ? req.body.candidateAllSkills.slice(0, 30)
        : [];
      const lang = req.body?.lang === 'en' ? 'en' : 'ar';

      const ai = getAiClient();
      const explanationLang = lang === 'ar' ? 'Arabic' : 'English';

      const interaction = await withRetry(() => ai.interactions.create({
        model: MODEL,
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
      }));

      const parsed = safeParseJson<{
        matchScore: number;
        matchedSkills: string[];
        missingSkills: string[];
        explanation: string;
      }>(interaction.output_text, 'Empty response from AI matcher.');

      res.json({
        matchScore: Math.max(0, Math.min(100, Math.round(parsed.matchScore || 0))),
        matchedSkills: Array.isArray(parsed.matchedSkills) ? parsed.matchedSkills : [],
        missingSkills: Array.isArray(parsed.missingSkills) ? parsed.missingSkills : [],
        explanation: typeof parsed.explanation === 'string' ? parsed.explanation.slice(0, 1000) : '',
      });
    } catch (err) {
      const reqLang = req.body?.lang === 'en' ? 'en' : 'ar';
      const { status, message } = extractGeminiError(err, reqLang);
      res.status(status).json({ error: message });
    }
  });

  // 4. AI Interview Coach (Multi-turn 3-5 job-specific questions + final evaluation)
  app.post('/api/ai/interview', async (req, res) => {
    try {
      const jobTitle = typeof req.body?.jobTitle === 'string' ? req.body.jobTitle.slice(0, 140) : '';
      const jobDescription =
        typeof req.body?.jobDescription === 'string' ? req.body.jobDescription.slice(0, 2000) : '';
      const requiredSkills: string[] = Array.isArray(req.body?.requiredSkills)
        ? req.body.requiredSkills.slice(0, 25)
        : [];
      const verifiedSkills: string[] = Array.isArray(req.body?.verifiedSkills)
        ? req.body.verifiedSkills.slice(0, 30)
        : [];
      const messages: Array<{ role: 'user' | 'assistant'; content: string }> = Array.isArray(
        req.body?.messages,
      )
        ? req.body.messages.slice(-16)
        : [];
      const lang = req.body?.lang === 'en' ? 'en' : 'ar';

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

      const interaction = await withRetry(() => ai.interactions.create({
        model: MODEL,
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
      }));

      const parsed = safeParseJson<{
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

      res.json({
        reply: parsed.reply,
        isComplete: userAnswersCount >= totalQuestions ? true : Boolean(parsed.isComplete),
        questionNumber: Math.min(totalQuestions, userAnswersCount + (userAnswersCount >= totalQuestions ? 0 : 1)),
        totalQuestions,
        evaluation: parsed.evaluation,
      });
    } catch (err) {
      const reqLang = req.body?.lang === 'en' ? 'en' : 'ar';
      const { status, message } = extractGeminiError(err, reqLang);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SkillProof AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
