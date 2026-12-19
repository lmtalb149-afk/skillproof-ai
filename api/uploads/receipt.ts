export const maxDuration = 30;

type AnyReq = {
  method?: string;
  body?: unknown;
  on?: (event: string, cb: (...args: unknown[]) => void) => void;
};

type AnyRes = {
  statusCode?: number;
  setHeader?: (name: string, value: string) => void;
  status?: (code: number) => AnyRes;
  json?: (payload: unknown) => void;
  end?: (chunk?: string) => void;
};

function sendJson(res: AnyRes, status: number, payload: unknown): void {
  res.setHeader?.('Content-Type', 'application/json; charset=utf-8');
  res.setHeader?.('Cache-Control', 'no-store');
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    res.status(status).json?.(payload);
    return;
  }
  res.statusCode = status;
  res.end?.(JSON.stringify(payload));
}

async function readBody(req: AnyReq): Promise<Record<string, unknown>> {
  const parseString = (raw: string): Record<string, unknown> => {
    const trimmed = raw.trim();
    if (!trimmed) return {};
    try {
      const parsed = JSON.parse(trimmed);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  };

  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') return parseString(req.body);
    if (Buffer.isBuffer(req.body)) return parseString(req.body.toString('utf8'));
    if (typeof req.body === 'object') return req.body as Record<string, unknown>;
  }

  if (typeof req.on !== 'function') return {};

  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    const timer = setTimeout(() => resolve({}), 5000);
    req.on?.('data', (chunk: unknown) => {
      if (Buffer.isBuffer(chunk)) chunks.push(chunk);
      else if (typeof chunk === 'string') chunks.push(Buffer.from(chunk, 'utf8'));
    });
    req.on?.('end', () => {
      clearTimeout(timer);
      resolve(parseString(Buffer.concat(chunks).toString('utf8')));
    });
    req.on?.('error', () => {
      clearTimeout(timer);
      resolve({});
    });
  });
}

export default async function handler(req: AnyReq, res: AnyRes) {
  try {
    if (req.method === 'OPTIONS') {
      res.setHeader?.('Allow', 'POST, OPTIONS');
      res.statusCode = 204;
      if (typeof res.status === 'function') res.status(204).end?.();
      else res.end?.();
      return;
    }

    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'طريقة الطلب غير مدعومة.' });
      return;
    }

    const body = await readBody(req);
    const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl : '';
    const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      sendJson(res, 400, { error: 'يُسمح فقط برفع صور بصيغة JPG أو PNG لسند الحوالة.' });
      return;
    }

    const estimatedBytes = Math.ceil((match[2].length * 3) / 4);
    if (estimatedBytes > 5 * 1024 * 1024) {
      sendJson(res, 400, { error: 'يجب أن يكون حجم صورة السند أقل من 5 ميجابايت.' });
      return;
    }

    sendJson(res, 501, {
      error:
        'تُحفظ سندات الحوالات مباشرة داخل قاعدة البيانات الآمنة (Firestore) عند النشر على Vercel. يرجى تحديث الصفحة والمحاولة مجدداً.',
    });
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'تعذر معالجة صورة السند.',
    });
  }
}
