/** Stripe Checkout helpers. Test keys only. Live charges stay refused. */

const PACKAGES = {
  salon: { id: 'salon', label: 'Salon stack', usdCents: 499, gc: 5000, bonusSc: 100 },
  house: { id: 'house', label: 'House stack', usdCents: 1999, gc: 20000, bonusSc: 200 },
};

export function packageById(id) {
  return PACKAGES[id] ?? null;
}

export function stripeSecret() {
  const key = process.env.STRIPE_SECRET_KEY || '';
  if (!key) return { ok: false, reason: 'missing', message: 'Checkout is not connected yet. A Gold Coin stack cannot be purchased until test checkout is configured.' };
  if (key.startsWith('sk_live_')) return { ok: false, reason: 'live', message: 'Live charges are turned off. Checkout stays in test mode only.' };
  if (!key.startsWith('sk_test_')) return { ok: false, reason: 'invalid', message: 'Checkout is not connected yet. Test checkout is required before a stack can be purchased.' };
  return { ok: true, key };
}

export async function stripeForm(path, key, fields) {
  const body = new URLSearchParams(fields);
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  });
  const json = await response.json();
  if (!response.ok) {
    const message = json?.error?.message || 'Stripe rejected the checkout request.';
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return json;
}

export async function stripeGet(path, key) {
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    headers: { Authorization: `Bearer ${key}` },
  });
  const json = await response.json();
  if (!response.ok) {
    const message = json?.error?.message || 'Stripe could not confirm that checkout.';
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return json;
}
