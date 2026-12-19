import {
  ensurePostMethod,
  parseRequestBody,
  VercelRequestLike,
  VercelResponseLike,
} from '../_gemini';

export const maxDuration = 30;

export default function handler(req: VercelRequestLike, res: VercelResponseLike) {
  if (!ensurePostMethod(req, res, 'ar')) return;

  try {
    const body = parseRequestBody(req);
    const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl : '';
    const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      res.status(400).json({ error: 'يُسمح فقط برفع صور بصيغة JPG أو PNG لسند الحوالة.' });
      return;
    }

    const base64Length = match[2].length;
    const estimatedBytes = Math.ceil((base64Length * 3) / 4);
    if (estimatedBytes > 5 * 1024 * 1024) {
      res.status(400).json({ error: 'يجب أن يكون حجم صورة السند أقل من 5 ميجابايت.' });
      return;
    }

    // On Vercel serverless, persistent local filesystem isn't available; return a clear JSON error
    // instead of a silent empty response if no cloud storage bucket is configured.
    res.status(501).json({
      error:
        'تخزين ملفات السندات محلياً غير متاح على خادم Vercel Serverless. يرجى تشغيل الخادم الكامل أو ربط خدمة تخزين سحابية (Firebase Storage).',
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'تعذر معالجة صورة السند.',
    });
  }
}
