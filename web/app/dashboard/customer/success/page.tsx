// /app/payment-success/page.jsx
// This is a Server Component — do NOT add 'use client'

import { redirect } from 'next/navigation';
import { stripe } from '@/lib/stripe';
import { auth } from '@/lib/auth';
import { headers } from 'next/headers';

export default async function PaymentSuccessPage({ searchParams }: { searchParams: { session_id?: string } }) {
  const { session_id } = await searchParams;
  if (!session_id) redirect('/');

  // ── Step 1: Retrieve session from Stripe (server-side) ────────
  let session;
  try {
    session = await stripe.checkout.sessions.retrieve(session_id, {
      expand: ['line_items', 'payment_intent', 'customer_details'],
    });
  } catch {
    redirect('/');
  }
  console.log(session);

  // ── Step 2: Guard — only 'complete' means money was received ──
  if (session.status !== 'complete') redirect('/');

  // ── Step 3: Get auth token to call your Express API ───────────
  const { token } = await auth.api.getToken({ headers: await headers() });

  //   ── Step 4: Save to your database ─────────────────────────────
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/payments/success`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      ...session.metadata, // all data you stored at checkout
      transactionId: session.payment_intent, // Stripe PaymentIntent ID: pi_xxx
      customerEmail: session.customer_details?.email,
      amountPaid: session.amount_total / 100, // back to dollars
    }),
  });
  const data = await res.json();
  console.log(data);

  // ── Step 5: Render success UI ──────────────────────────────────
  return (
    <div>
      <h1>Payment successful!</h1>
      <p>Order: {session.metadata.parcelId}</p>
      <p>Paid: ${session.amount_total / 100}</p>
    </div>
  );
}
