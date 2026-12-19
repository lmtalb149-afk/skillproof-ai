export const maxDuration = 15;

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

export default function handler(_req: unknown, res: AnyRes) {
  try {
    sendJson(res, 200, {
      status: 'ok',
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY?.trim()),
      runtime: 'node',
    });
  } catch (err) {
    sendJson(res, 500, {
      status: 'error',
      error: err instanceof Error ? err.message : 'Health check failed.',
    });
  }
}
