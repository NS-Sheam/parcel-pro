import "server-only";

import { headers } from "next/headers";
import type Stripe from "stripe";
import { auth } from "./auth";
import type { PaymentView } from "./api-types";

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api/v1").replace(
  /\/+$/,
  ""
);

export class PaymentApiError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
    this.name = "PaymentApiError";
  }
}

const readData = async <T>(response: Response): Promise<T> => {
  const body = (await response.json().catch(() => null)) as {
    success?: boolean;
    message?: string;
    data?: T;
  } | null;

  if (!response.ok || !body?.success) {
    throw new PaymentApiError(response.status, body?.message ?? "Payment service is unavailable");
  }

  return body.data as T;
};

const internalRequest = async <T>(path: string, payload: unknown): Promise<T> =>
  readData<T>(
    await fetch(`${API_BASE_URL}/payments/stripe/${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-internal-secret": process.env.AUTH_INTERNAL_SECRET?.trim() ?? "",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    })
  );

export interface CheckoutPreparation {
  trackingId: string;
  amountPoisha: number;
  nextAttemptNumber: number;
  openSessionId: string | null;
}

export const prepareCheckout = (parcelId: string, userId: string) =>
  internalRequest<CheckoutPreparation>("prepare", { parcelId, userId });

export const registerAttempt = (payload: {
  parcelId: string;
  userId: string;
  sessionId: string;
  gatewayUrl: string;
  amountPoisha: number;
  attemptNumber: number;
}) => internalRequest("attempts", payload);

export type CheckoutOutcome = "PAID" | "FAILED" | "CANCELLED" | "EXPIRED";

/**
 * Records the outcome of a Checkout session in the database. Only pass sessions that were
 * read from Stripe (API call or signature-verified webhook), never browser input.
 */
export const settleSession = async (
  session: Stripe.Checkout.Session,
  outcome: CheckoutOutcome
): Promise<void> => {
  const { parcelId, userId } = session.metadata ?? {};

  if (!parcelId || !userId || !session.amount_total) {
    return;
  }

  const paymentIntent = session.payment_intent;

  await internalRequest("settle", {
    sessionId: session.id,
    outcome,
    parcelId,
    userId,
    amountPoisha: session.amount_total,
    paymentIntentId: typeof paymentIntent === "string" ? paymentIntent : paymentIntent?.id,
  });
};

export const isSessionPaid = (session: Stripe.Checkout.Session): boolean =>
  session.status === "complete" && session.payment_status === "paid";

/** Reads the signed-in customer's payment record. Returns null when none exists. */
export const getPaymentBySession = async (sessionId: string): Promise<PaymentView | null> => {
  const { token } = await auth.api.getToken({ headers: await headers() });
  const response = await fetch(`${API_BASE_URL}/payments/session/${encodeURIComponent(sessionId)}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });

  if (response.status === 404) {
    return null;
  }

  return readData<PaymentView>(response);
};
