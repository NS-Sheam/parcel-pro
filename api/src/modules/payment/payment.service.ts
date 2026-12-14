import { Types } from 'mongoose';

import { Payment, PaymentAttemptStatus, PaymentDocument } from './payment.model';
import { IParcel, Parcel, ParcelStatus } from '../parcel/parcel.model';
import '../branch/branch.model';
import { AppError } from '../../utils/AppError';
import { ERROR_CODES } from '../../constants/errorCodes';
import { USER_ROLES } from '../../constants/roles';
import { recordAudit } from '../audit/audit.service';

import type { PrepareCheckoutInput, RegisterAttemptInput, SettleCheckoutInput } from './payment.validation';

// Stripe rejects checkouts worth less than US$0.50, which a ৳60 delivery charge is.
export const MIN_CHECKOUT_AMOUNT_BDT = 70;

const UNPAYABLE_PARCEL_STATUSES: ParcelStatus[] = ['CANCELLED', 'DELIVERED', 'RETURN_TO_SENDER'];
const OPEN_ATTEMPT_STATUSES: PaymentAttemptStatus[] = ['INITIATED', 'PENDING'];

const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && (error as { code?: number }).code === 11000;

const getChargeAmountPoisha = (parcel: Pick<IParcel, 'price'>): number => {
  // Parcel prices are stored in BDT; payment records are stored in poisha.
  const totalBDT = parcel.price?.total;

  if (!Number.isFinite(totalBDT) || totalBDT <= 0) {
    throw new AppError(400, 'Invalid parcel payment amount', ERROR_CODES.VALIDATION_ERROR);
  }

  return Math.round(Math.max(totalBDT, MIN_CHECKOUT_AMOUNT_BDT) * 100);
};

/** Brings the parcel in line with a successful payment. Safe to run repeatedly. */
const markParcelPaid = (parcelId: Types.ObjectId) =>
  Parcel.updateOne({ _id: parcelId, paymentStatus: { $nin: ['PAID', 'REFUNDED'] } }, { $set: { paymentStatus: 'PAID' } });

const findOwnedParcel = async (parcelId: string, userId: string) => {
  const parcel = await Parcel.findOne({ _id: parcelId, customer: userId }).lean();

  if (!parcel) {
    throw new AppError(404, 'Parcel not found', ERROR_CODES.NOT_FOUND);
  }

  return parcel;
};

const getNextAttemptNumber = async (parcelId: string | Types.ObjectId): Promise<number> => {
  const last = await Payment.findOne({ parcelId }).sort({ attemptNumber: -1 }).select('attemptNumber').lean();
  return (last?.attemptNumber ?? 0) + 1;
};

/**
 * Creates an attempt for a Stripe Checkout session, or returns the one that already
 * exists for it (concurrent requests and webhook replays land here).
 */
const findOrCreateAttempt = async (input: {
  parcelId: string;
  userId: string;
  sessionId: string;
  amountPoisha: number;
  gatewayUrl?: string;
  attemptNumber?: number;
}): Promise<{ payment: PaymentDocument; created: boolean }> => {
  let attemptNumber = input.attemptNumber;

  for (let retry = 0; retry < 3; retry += 1) {
    const existing = await Payment.findOne({ gatewayReference: input.sessionId });
    if (existing) {
      return { payment: existing, created: false };
    }

    try {
      const payment = await Payment.create({
        parcelId: input.parcelId,
        customerId: input.userId,
        attemptNumber: attemptNumber ?? (await getNextAttemptNumber(input.parcelId)),
        provider: 'STRIPE',
        purpose: 'DELIVERY_CHARGE',
        amountPoisha: input.amountPoisha,
        currency: 'BDT',
        status: 'PENDING',
        reconciliationStatus: 'NONE',
        idempotencyKey: input.sessionId,
        gatewayReference: input.sessionId,
        gatewayUrl: input.gatewayUrl ?? null,
        initiatedAt: new Date(),
      });
      return { payment, created: true };
    } catch (error) {
      if (!isDuplicateKeyError(error)) {
        throw error;
      }
      attemptNumber = undefined;
    }
  }

  throw new AppError(409, 'Payment attempt could not be recorded. Please try again.', ERROR_CODES.DUPLICATE_RESOURCE);
};

const prepareCheckout = async ({ parcelId, userId }: PrepareCheckoutInput) => {
  const parcel = await findOwnedParcel(parcelId, userId);

  if (await Payment.exists({ parcelId: parcel._id, status: 'SUCCESS' })) {
    await markParcelPaid(parcel._id);
    throw new AppError(409, 'This parcel has already been paid', ERROR_CODES.PARCEL_ALREADY_PAID);
  }

  if (parcel.paymentStatus === 'PAID') {
    throw new AppError(409, 'This parcel has already been paid', ERROR_CODES.PARCEL_ALREADY_PAID);
  }

  if (
    parcel.paymentMethod !== 'PREPAID' ||
    (parcel.paymentStatus !== 'PENDING' && parcel.paymentStatus !== 'FAILED') ||
    UNPAYABLE_PARCEL_STATUSES.includes(parcel.status)
  ) {
    throw new AppError(409, 'Online payment is not available for this parcel', ERROR_CODES.DOMAIN_RULE_VIOLATION);
  }

  const openAttempt = await Payment.findOne({
    parcelId: parcel._id,
    provider: 'STRIPE',
    status: 'PENDING',
    gatewayReference: { $type: 'string' },
  })
    .sort({ attemptNumber: -1 })
    .lean();

  return {
    trackingId: parcel.trackingId,
    amountPoisha: getChargeAmountPoisha(parcel),
    nextAttemptNumber: await getNextAttemptNumber(parcel._id),
    openSessionId: openAttempt?.gatewayReference ?? null,
  };
};

const registerAttempt = async (input: RegisterAttemptInput) => {
  const parcel = await findOwnedParcel(input.parcelId, input.userId);
  const { payment, created } = await findOrCreateAttempt(input);

  if (created) {
    await recordAudit({
      actorUserId: input.userId,
      actorRole: USER_ROLES.CUSTOMER,
      action: 'PAYMENT_INITIATED',
      targetType: 'PAYMENT',
      targetId: payment._id.toString(),
      parcelId: parcel._id.toString(),
      after: { sessionId: input.sessionId, amountPoisha: input.amountPoisha, currency: 'BDT' },
    });
  }

  return { paymentId: payment._id, status: payment.status };
};

/** A second charge for an already-paid parcel is kept on record for an Admin to refund. */
const flagDuplicateCharge = async (paymentId: Types.ObjectId, paymentIntentId: string) =>
  Payment.findByIdAndUpdate(
    paymentId,
    {
      $set: {
        providerTransactionId: paymentIntentId,
        reconciliationStatus: 'REQUIRED',
        failureReason: 'Charged again for a parcel that was already paid',
        completedAt: new Date(),
      },
    },
    { returnDocument: 'after' }
  );

const settlePaid = async (payment: PaymentDocument, input: SettleCheckoutInput) => {
  const paymentIntentId = input.paymentIntentId as string;

  if (payment.status === 'SUCCESS') {
    // Replayed confirmation: only repair the parcel if an earlier write was interrupted.
    await markParcelPaid(payment.parcelId);
    return payment;
  }

  if (await Payment.exists({ parcelId: payment.parcelId, status: 'SUCCESS' })) {
    await markParcelPaid(payment.parcelId);
    return flagDuplicateCharge(payment._id, paymentIntentId);
  }

  const parcel = await Parcel.findById(payment.parcelId).select('status').lean();
  const needsReview =
    !parcel || UNPAYABLE_PARCEL_STATUSES.includes(parcel.status) || input.amountPoisha !== payment.amountPoisha;

  let updated: PaymentDocument | null;
  try {
    // A confirmed charge wins over an earlier FAILED, CANCELLED or EXPIRED mark.
    updated = await Payment.findOneAndUpdate(
      { _id: payment._id, status: { $ne: 'SUCCESS' } },
      {
        $set: {
          status: 'SUCCESS',
          amountPoisha: input.amountPoisha,
          providerTransactionId: paymentIntentId,
          gatewayReference: input.sessionId,
          validatedAt: new Date(),
          completedAt: new Date(),
          failureReason: null,
          reconciliationStatus: needsReview ? 'REQUIRED' : 'NONE',
        },
      },
      { returnDocument: 'after' }
    );
  } catch (error) {
    if (!isDuplicateKeyError(error)) {
      throw error;
    }
    // Another attempt for this parcel succeeded between the check and the write.
    return flagDuplicateCharge(payment._id, paymentIntentId);
  }

  await markParcelPaid(payment.parcelId);

  if (updated) {
    await recordAudit({
      actorRole: 'SYSTEM',
      action: 'PAYMENT_SUCCESS',
      targetType: 'PAYMENT',
      targetId: updated._id.toString(),
      parcelId: updated.parcelId.toString(),
      after: { paymentIntentId, amountPoisha: updated.amountPoisha, status: 'SUCCESS' },
    });
  }

  return updated ?? (await Payment.findById(payment._id));
};

const settleUnpaid = async (payment: PaymentDocument, outcome: 'FAILED' | 'CANCELLED' | 'EXPIRED') => {
  // Stripe reports a session we expired on cancellation as "expired"; CANCELLED is the truer record.
  const from: PaymentAttemptStatus[] =
    outcome === 'CANCELLED' ? [...OPEN_ATTEMPT_STATUSES, 'EXPIRED'] : [...OPEN_ATTEMPT_STATUSES];

  const updated = await Payment.findOneAndUpdate(
    { _id: payment._id, status: { $in: from } },
    { $set: { status: outcome, completedAt: new Date() } },
    { returnDocument: 'after' }
  );

  const current = updated ?? (await Payment.findById(payment._id));

  if (current?.status === 'FAILED') {
    await Parcel.updateOne({ _id: current.parcelId, paymentStatus: 'PENDING' }, { $set: { paymentStatus: 'FAILED' } });
  }

  return current;
};

/**
 * Applies a Stripe Checkout outcome to the Payment and Parcel records. Called by both
 * the success page and the webhook, in any order and any number of times.
 */
const settleCheckout = async (input: SettleCheckoutInput) => {
  let payment = await Payment.findOne({ gatewayReference: input.sessionId });

  // Records written before sessions were stored are keyed by PaymentIntent.
  if (!payment && input.paymentIntentId) {
    payment = await Payment.findOne({ providerTransactionId: input.paymentIntentId });
    if (payment && !payment.gatewayReference) {
      payment.gatewayReference = input.sessionId;
      await payment.save();
    }
  }

  if (!payment) {
    await findOwnedParcel(input.parcelId, input.userId);
    payment = (await findOrCreateAttempt(input)).payment;
  }

  if (payment.parcelId.toString() !== input.parcelId || payment.customerId.toString() !== input.userId) {
    throw new AppError(409, 'Checkout session does not match this payment', ERROR_CODES.DOMAIN_RULE_VIOLATION);
  }

  const result =
    input.outcome === 'PAID' ? await settlePaid(payment, input) : await settleUnpaid(payment, input.outcome);

  return { paymentId: result?._id, status: result?.status };
};

const toPaymentView = async (payment: PaymentDocument) => {
  const parcel = await Parcel.findById(payment.parcelId)
    .populate('originBranch', 'name branchCode district')
    .populate('destinationBranch', 'name branchCode district')
    .select(
      'trackingId status paymentStatus paymentMethod originBranch destinationBranch recipient.name recipient.district description weight price createdAt'
    )
    .lean();

  return {
    payment: {
      _id: payment._id,
      status: payment.status,
      provider: payment.provider,
      amountPoisha: payment.amountPoisha,
      currency: payment.currency,
      transactionId: payment.providerTransactionId ?? null,
      initiatedAt: payment.initiatedAt,
      completedAt: payment.completedAt ?? null,
      needsReview: payment.reconciliationStatus === 'REQUIRED',
    },
    parcel,
  };
};

const getPaymentBySession = async (sessionId: string, customerId: string) => {
  const payment = await Payment.findOne({ gatewayReference: sessionId, customerId });

  if (!payment) {
    throw new AppError(404, 'Payment not found', ERROR_CODES.NOT_FOUND);
  }

  return toPaymentView(payment);
};

const getPaymentById = async (paymentId: string, customerId: string) => {
  const payment = await Payment.findOne({ _id: paymentId, customerId });

  if (!payment) {
    throw new AppError(404, 'Payment not found', ERROR_CODES.NOT_FOUND);
  }

  return toPaymentView(payment);
};

export const PaymentService = {
  prepareCheckout,
  registerAttempt,
  settleCheckout,
  getPaymentBySession,
  getPaymentById,
};
