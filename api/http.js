export function readBody(req) {
  if (req.body == null || req.body === '') return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body || '{}');
    } catch {
      return {};
    }
  }
  if (typeof req.body === 'object') return req.body;
  return {};
}

export function queryOf(req) {
  const raw = req.url || '/';
  const url = new URL(raw, 'http://localhost');
  return url.searchParams;
}

export function send(res, status, payload) {
  res.status(status).json(payload);
}
