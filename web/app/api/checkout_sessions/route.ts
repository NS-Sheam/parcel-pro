// /app/api/checkout_sessions/route.js
import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { stripe } from '@/lib/stripe';

export async function POST(req: Request) {
  try {
    const origin = (await headers()).get('origin');
    const body = await req.json();

    // Dynamic price: pass price_data inline (no dashboard setup required)
    body.price = body.price == 60 ? 70 : body.price;
    const lineItem = {
      price_data: {
        currency: 'bdt',
        unit_amount: body.price * 100, // Stripe expects amount in cents
        product_data: { name: body.title },
      },
      quantity: body.quantity,
    };
    const mode = 'payment';
    const successUrl = `${origin}/dashboard/customer/success?session_id={CHECKOUT_SESSION_ID}`;

    // Store whatever you need to identify this transaction later
    const metadata = {
      userId: body.userId || '',
      parcelId: body.parcelId || '',
      title: body.title || '',
      quantity: body.quantity || 1,
      amount: body.price || 0,
    };

    // ── 2. Create the Stripe Checkout Session ──────────────────────
    const session = await stripe.checkout.sessions.create({
      line_items: [lineItem],
      mode,
      metadata,
      success_url: successUrl,
      cancel_url: `${origin}/dashboard/customer/cancel-payment`,
      customer_email: body.email || undefined, // optional: pre-fill email
    });

    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: err.message }, { status: err.statusCode || 500 });
  }
}
