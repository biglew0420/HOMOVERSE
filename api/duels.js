import { challengePlayer, getDuel, listDuels, respondChallenge, spinDuel } from '../server/duel-core.js';
import { queryOf, readBody, send } from '../server/http.js';

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const query = queryOf(req);
    const duelId = query.get('duelId');
    if (duelId) {
      const payload = await getDuel(duelId);
      send(res, payload.ok ? 200 : 404, payload);
      return;
    }
    const playerId = query.get('playerId') || '';
    const payload = await listDuels(playerId);
    send(res, 200, payload);
    return;
  }
  if (req.method === 'POST') {
    const body = readBody(req);
    const action = String(body.action || '');
    let payload;
    if (action === 'challenge') payload = await challengePlayer(body);
    else if (action === 'respond') payload = await respondChallenge(body);
    else if (action === 'spin') payload = await spinDuel(body);
    else {
      send(res, 400, { error: 'Unknown duel action.' });
      return;
    }
    send(res, payload.ok ? 200 : 400, payload);
    return;
  }
  send(res, 405, { error: 'Use GET to read duels or POST to challenge, respond, or spin.' });
}
