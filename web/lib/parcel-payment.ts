import { ApiError, apiRequest } from '@/lib/api';
import type { PaymentInitiateResponse } from '@/lib/api-types';
import { getAuthJwtToken } from './auth-client';

export function formatBDT(amountBDT: number): string {
  return `৳${amountBDT.toFixed(2)}`;
}

export function formatPoishaAsBDT(amountPoisha: number): string {
  return `৳${(amountPoisha / 100).toFixed(2)}`;
}

export function formatWeight(weightGrams: number): string {
  if (weightGrams >= 1000) {
    return `${(weightGrams / 1000).toFixed(2).replace(/\.00$/, '')} kg`;
  }
  return `${weightGrams} g`;
}

export async function initiateParcelPayment(parcelId: string): Promise<{ redirected: boolean; message: string }> {
  const idempotencyKey =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${parcelId}-${Date.now()}`;

  const token = await getAuthJwtToken();

  try {
    const result = await apiRequest<PaymentInitiateResponse>('/payments/initiate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        parcelId,
        idempotencyKey,
      }),
    });

    const paymentUrl = result?.gatewayUrl ?? result?.redirectUrl ?? result?.paymentUrl;

    if (paymentUrl) {
      window.location.assign(paymentUrl);
      return {
        redirected: true,
        message: 'Redirecting to payment gateway...',
      };
    }

    return {
      redirected: false,
      message: 'Payment session did not return a gateway URL. Please try again later.',
    };
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.status === 404) {
        return {
          redirected: false,
          message: 'Online SSLCommerz payment initiation is not enabled on the server yet.',
        };
      }
      return {
        redirected: false,
        message: err.message,
      };
    }

    return {
      redirected: false,
      message: 'Failed to initiate payment. Please try again.',
    };
  }
}
