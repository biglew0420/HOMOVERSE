export type CheckoutStatus = {
  connected: boolean;
  mode: 'test' | 'unconnected';
  message: string;
};

export async function readCheckoutStatus(): Promise<CheckoutStatus> {
  try {
    const response = await fetch('/api/checkout');
    const json = await response.json() as CheckoutStatus & { error?: string };
    return {
      connected: Boolean(json.connected),
      mode: json.connected ? 'test' : 'unconnected',
      message: json.message || json.error || 'Checkout status is unavailable.',
    };
  } catch {
    return { connected: false, mode: 'unconnected', message: 'Checkout is not connected yet. A Gold Coin stack cannot be purchased until test checkout is configured.' };
  }
}

export async function startCheckout(packageId: string): Promise<{ url: string; id: string }> {
  const response = await fetch('/api/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ packageId }),
  });
  const json = await response.json() as { url?: string; id?: string; error?: string };
  if (!response.ok || !json.url || !json.id) throw new Error(json.error || 'Checkout could not start.');
  return { url: json.url, id: json.id };
}

export async function confirmCheckout(sessionId: string): Promise<{ paid: boolean; paymentId?: string; packageId?: string; error?: string }> {
  const response = await fetch(`/api/checkout-confirm?session_id=${encodeURIComponent(sessionId)}`);
  const json = await response.json() as { paid?: boolean; paymentId?: string; packageId?: string; error?: string };
  if (!response.ok) return { paid: false, error: json.error || 'Checkout could not be confirmed.' };
  return { paid: Boolean(json.paid), paymentId: json.paymentId, packageId: json.packageId, error: json.error };
}
