import { heartbeat, listPresence } from '../server/presence-core.js';
import { queryOf, readBody, send } from '../server/http.js';

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const planet = queryOf(req).get('planet') || '';
    const payload = await listPresence(Date.now(), planet || undefined);
    send(res, 200, payload);
    return;
  }
  if (req.method === 'POST') {
    const payload = await heartbeat(readBody(req));
    send(res, payload.ok ? 200 : 400, payload);
    return;
  }
  send(res, 405, { error: 'Use GET to list players or POST to heartbeat.' });
}
