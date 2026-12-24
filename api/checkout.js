import { packageById, stripeForm, stripeSecret } from './stripe.js';

function originOf(req) {
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  return `${proto}://${host}`;
}

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const secret = stripeSecret();
    res.status(200).json({
      connected: secret.ok,
      mode: secret.ok ? 'test' : 'unconnected',
      message: secret.ok ? 'Stripe test checkout is connected.' : secret.message,
    });
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Use POST to start checkout.' });
    return;
  }
  const secret = stripeSecret();
  if (!secret.ok) {
    res.status(503).json({ error: secret.message, connected: false, mode: 'unconnected' });
    return;
  }
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const pkg = packageById(String(body.packageId || ''));
  if (!pkg) {
    res.status(400).json({ error: 'Unknown Gold Coin stack.' });
    return;
  }
  const origin = originOf(req);
  try {
    const session = await stripeForm('checkout/sessions', secret.key, {
      mode: 'payment',
      success_url: `${origin}/?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/?checkout=cancel`,
      'line_items[0][quantity]': '1',
      'line_items[0][price_data][currency]': 'usd',
      'line_items[0][price_data][unit_amount]': String(pkg.usdCents),
      'line_items[0][price_data][product_data][name]': `${pkg.label} · ${pkg.gc.toLocaleString('en-US')} Gold Coins`,
      'metadata[packageId]': pkg.id,
      'metadata[gc]': String(pkg.gc),
      'metadata[bonusSc]': String(pkg.bonusSc),
    });
    res.status(200).json({ id: session.id, url: session.url, mode: 'test' });
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message || 'Checkout could not start.' });
  }
}
