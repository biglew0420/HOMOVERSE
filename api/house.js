import { authStatus, houseState, joinRaffle, postChat, tickPools } from '../server/house-core.js';
import { queryOf, readBody, send } from '../server/http.js';

export default async function handler(req, res) {
  const query = queryOf(req);
  const view = query.get('view') || 'pools';
  if (req.method === 'GET') {
    if (view === 'auth') {
      send(res, 200, authStatus());
      return;
    }
    if (view === 'chat') {
      send(res, 200, { chat: houseState().chat });
      return;
    }
    send(res, 200, { pools: tickPools(), raffle: houseState().raffle.slice(-20), now: Date.now() });
    return;
  }
  if (req.method === 'POST') {
    const body = readBody(req);
    if (body.action === 'chat') {
      const payload = postChat(body);
      send(res, payload.ok ? 200 : 400, payload);
      return;
    }
    if (body.action === 'raffle') {
      const payload = joinRaffle(body);
      send(res, payload.ok ? 200 : 400, payload);
      return;
    }
    send(res, 400, { error: 'Unknown house action.' });
    return;
  }
  send(res, 405, { error: 'Use GET or POST.' });
}
