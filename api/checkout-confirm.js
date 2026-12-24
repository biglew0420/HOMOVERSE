import { packageById, stripeGet, stripeSecret } from './stripe.js';

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.status(405).json({ error: 'Use GET or POST to confirm checkout.' });
    return;
  }
  const secret = stripeSecret();
  if (!secret.ok) {
    res.status(503).json({ paid: false, error: secret.message, connected: false });
    return;
  }
  const url = new URL(req.url, 'http://localhost');
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const sessionId = String(url.searchParams.get('session_id') || body.sessionId || '');
  if (!sessionId.startsWith('cs_')) {
    res.status(400).json({ paid: false, error: 'A Stripe Checkout session id is required.' });
    return;
  }
  try {
    const session = await stripeGet(`checkout/sessions/${encodeURIComponent(sessionId)}`, secret.key);
    const paid = session.payment_status === 'paid' && session.status === 'complete';
    const packageId = session.metadata?.packageId;
    const pkg = packageById(packageId);
    if (!paid || !pkg) {
      res.status(200).json({
        paid: false,
        status: session.status,
        paymentStatus: session.payment_status,
        error: paid ? 'That checkout is missing a known Gold Coin stack.' : 'Payment is not confirmed yet. Coins were not credited.',
      });
      return;
    }
    res.status(200).json({
      paid: true,
      mode: 'test',
      paymentId: session.id,
      packageId: pkg.id,
      gc: pkg.gc,
      bonusSc: pkg.bonusSc,
      amountTotal: session.amount_total,
    });
  } catch (error) {
    res.status(error.status || 500).json({ paid: false, error: error.message || 'Checkout could not be confirmed.' });
  }
}
