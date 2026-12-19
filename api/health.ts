import { setJsonHeaders, VercelRequestLike, VercelResponseLike } from './_gemini';

export const maxDuration = 15;

export default function handler(_req: VercelRequestLike, res: VercelResponseLike) {
  setJsonHeaders(res);
  res.status(200).json({
    status: 'ok',
    hasGeminiKey: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
}
