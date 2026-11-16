// Payment gateway (Razorpay) integration point.
//
// Flow once the backend is connected:
//   1. createOrder(): our Supabase function creates a Razorpay order for the amount
//      (the amount is fixed on the server, never trusted from the phone).
//   2. openCheckout(): Razorpay Checkout opens (native SDK on Android, checkout.js on web).
//   3. verify(): our server checks Razorpay's signature, records the payment,
//      reduces the outstanding balance and adds a ledger entry.
//
// Until RAZORPAY_KEY_ID and PAYMENTS_API_URL are set, startPayment() reports that the
// gateway is unavailable, so the app never shows a payment as received when it wasn't.

export const RAZORPAY_KEY_ID = ''; // e.g. 'rzp_test_xxxxxxxx' (public key id, safe in the app)
export const PAYMENTS_API_URL = ''; // e.g. 'https://<project>.supabase.co/functions/v1/payments'

export type PaymentPurpose = 'dues' | 'order';
export type PaymentRequest = { amount: number; purpose: PaymentPurpose; customerId: string; orderId?: string };
export type PaymentResult =
  | { ok: true; paymentId: string; method: string; amount: number; at: string }
  | { ok: false; reason: 'unavailable' | 'cancelled' | 'failed'; message: string };

export const gatewayReady = () => !!(RAZORPAY_KEY_ID && PAYMENTS_API_URL);

export async function startPayment(req: PaymentRequest): Promise<PaymentResult> {
  if (!gatewayReady()) {
    await new Promise(r => setTimeout(r, 1800));
    return { ok: false, reason: 'unavailable', message: "We couldn't open the payment page right now. No money has been deducted." };
  }
  // 1. Create order on our server
  const res = await fetch(`${PAYMENTS_API_URL}/create-order`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
  });
  if (!res.ok) return { ok: false, reason: 'failed', message: 'Could not start the payment. Please try again.' };
  // 2 & 3. Open Razorpay Checkout and verify on the server: wired up with the backend.
  return { ok: false, reason: 'unavailable', message: "We couldn't open the payment page right now. No money has been deducted." };
}
