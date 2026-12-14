export { formatBDT, formatPoishaAsBDT, formatWeight } from './parcel-payment-format';

/** Sends the customer to Stripe Checkout for one of their parcels. */
export async function initiateParcelPayment(parcelId: string): Promise<{ redirected: boolean; message: string }> {
  try {
    const response = await fetch('/api/checkout_sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ parcelId }),
    });
    const result = (await response.json().catch(() => null)) as { url?: string; error?: string } | null;

    if (response.ok && result?.url) {
      window.location.assign(result.url);
      return { redirected: true, message: 'Redirecting to payment gateway...' };
    }

    return { redirected: false, message: result?.error ?? 'Failed to initiate payment. Please try again.' };
  } catch {
    return { redirected: false, message: 'Failed to initiate payment. Please check your connection.' };
  }
}
