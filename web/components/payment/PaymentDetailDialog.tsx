'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { DetailDialog, DetailSection } from '@/components/dashboard/DetailDialog';
import { ErrorState, LoadingState } from '@/components/dashboard/DataState';
import { ParcelPaymentStatusBadge, ParcelStatusBadge } from '@/components/dashboard/ParcelBadges';
import { PaymentStatusBadge } from '@/components/payment/PaymentStatusBadge';
import { buttonVariants } from '@/components/ui/button';
import { ApiError, apiRequest } from '@/lib/api';
import type { PaymentDetail } from '@/lib/api-types';
import { formatDateTime, formatPhone } from '@/lib/format';
import { formatBDT, formatPoishaAsBDT, formatWeight } from '@/lib/parcel-payment-format';

interface Props {
  /** The API path for this viewer: platform-wide for Admins, own records for customers. */
  path: string;
  onClose: () => void;
  /** Where "Open booking" goes; omitted for Admins, who have no parcel page yet. */
  bookingHref?: (parcelId: string) => string;
}

export function PaymentDetailDialog({ path, onClose, bookingHref }: Props) {
  const [result, setResult] = useState<{ data?: PaymentDetail; error?: string } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    apiRequest<PaymentDetail>(path)
      .then((data) => active && setResult({ data }))
      .catch(
        (error: unknown) =>
          active && setResult({ error: error instanceof ApiError ? error.message : 'Unable to load this payment.' })
      );
    return () => {
      active = false;
    };
  }, [path, reloadKey]);

  const payment = result?.data;

  return (
    <DetailDialog title="Payment details" onClose={onClose}>
      {!result ? <LoadingState label="Loading payment..." /> : null}
      {result?.error ? (
        <ErrorState
          message={result.error}
          onRetry={() => {
            setResult(null);
            setReloadKey((key) => key + 1);
          }}
        />
      ) : null}

      {payment ? (
        <>
          <DetailSection
            title="Transaction"
            items={[
              ['Status', <PaymentStatusBadge key="status" status={payment.status} />],
              ['Amount', `${formatPoishaAsBDT(payment.amountPoisha)} ${payment.currency}`],
              ['Method', `Prepaid · ${payment.provider}`],
              ['Transaction ID', payment.transactionId ?? 'Not issued'],
              ['Payment record', payment._id],
              ...(payment.sessionId ? [['Checkout session', payment.sessionId] as [string, string]] : []),
              ...(payment.attemptNumber ? [['Attempt', payment.attemptNumber] as [string, number]] : []),
              ['Started', formatDateTime(payment.initiatedAt)],
              ['Completed', payment.completedAt ? formatDateTime(payment.completedAt) : 'Not completed'],
              ...(payment.failureReason ? [['Failure reason', payment.failureReason] as [string, string]] : []),
              ...(payment.needsReview ? [['Reconciliation', 'Needs review'] as [string, string]] : []),
            ]}
          />

          {payment.customer !== undefined ? (
            <DetailSection
              title="Customer"
              items={
                payment.customer
                  ? [
                      ['Name', payment.customer.name],
                      ['Email', payment.customer.email],
                      ['Phone', formatPhone(payment.customer.phone)],
                    ]
                  : [['Account', 'No longer available']]
              }
            />
          ) : null}

          {payment.parcel && payment.booking ? (
            <DetailSection
              title="Parcel"
              items={[
                ['Tracking ID', payment.parcel.trackingId],
                ['Shipment', <ParcelStatusBadge key="shipment" status={payment.parcel.status} />],
                [
                  'Parcel payment',
                  <ParcelPaymentStatusBadge
                    key="paid"
                    paymentMethod={payment.booking.paymentMethod}
                    paymentStatus={payment.booking.paymentStatus}
                  />,
                ],
                [
                  'Route',
                  `${payment.parcel.originBranch?.name ?? '—'} → ${payment.parcel.destinationBranch?.name ?? '—'}`,
                ],
                ['Recipient', `${payment.booking.recipientName}, ${payment.booking.recipientDistrict}`],
                ['Contents', `${payment.booking.description} (${formatWeight(payment.booking.weight)})`],
                ['Delivery charge', formatBDT(payment.booking.totalCharge)],
                ['Booked', formatDateTime(payment.booking.bookedAt)],
              ]}
            />
          ) : null}

          {payment.parcel && bookingHref ? (
            <Link href={bookingHref(payment.parcel._id)} className={buttonVariants({ variant: 'outline' })}>
              Open booking
            </Link>
          ) : null}
        </>
      ) : null}
    </DetailDialog>
  );
}
