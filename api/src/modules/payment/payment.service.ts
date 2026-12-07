import { randomBytes } from 'crypto';

import { Payment } from './payment.model';
import { Parcel } from '../parcel/parcel.model';
import { User } from '../user/user.model';
import { AppError } from '../../utils/AppError';
import { ERROR_CODES } from '../../constants/errorCodes';

import type { InitiatePaymentInput } from './payment.validation';

import { recordAudit } from '../audit/audit.service';
import { sslcommerzClient } from '../../config/sslcommerz';

type PaymentAuditContext = {
  actorUserId: string;
  actorRole: string;
  requestId?: string;
  ipAddress?: string;
  userAgent?: string;
};

const generateTransactionId = () => `PAY-${Date.now()}-${randomBytes(8).toString('hex').toUpperCase()}`;

const getPaymentAmount = (parcel: any): number => {
  // Parcel prices are stored in poisha.
  const amountInPoisha = parcel.price?.total;

  if (!Number.isSafeInteger(amountInPoisha) || amountInPoisha <= 0) {
    throw new AppError(400, 'Invalid parcel payment amount', ERROR_CODES.VALIDATION_ERROR);
  }

  return amountInPoisha / 100;
};

const verifyTransaction = async (tranId: string, valId?: string) => {
  if (valId) {
    return sslcommerzClient.validateByValId(valId);
  }

  const query = await sslcommerzClient.queryByTranId(tranId);

  const transaction = query.element?.find((item) => item.tran_id === tranId);

  if (!transaction) {
    throw new AppError(400, 'Transaction could not be verified with SSLCommerz', ERROR_CODES.PAYMENT_GATEWAY_ERROR);
  }

  return transaction;
};

const markPaymentSuccessful = async (payment: any, validation: any) => {
  const validStatuses = ['VALID', 'VALIDATED'];

  if (!validStatuses.includes(validation.status)) {
    throw new AppError(400, 'SSLCommerz transaction is not valid', ERROR_CODES.PAYMENT_GATEWAY_ERROR);
  }

  if (validation.tran_id !== payment.tranId) {
    throw new AppError(400, 'Transaction ID mismatch', ERROR_CODES.PAYMENT_GATEWAY_ERROR);
  }

  if (Number(validation.amount).toFixed(2) !== Number(payment.amount).toFixed(2)) {
    throw new AppError(400, 'Payment amount mismatch', ERROR_CODES.PAYMENT_GATEWAY_ERROR);
  }

  if (
    validation.currency !== payment.currency ||
    (validation.currency_type && validation.currency_type !== payment.currency)
  ) {
    throw new AppError(400, 'Payment currency mismatch', ERROR_CODES.PAYMENT_GATEWAY_ERROR);
  }

  // Only transition a pending attempt once.
  const updatedPayment = await Payment.findOneAndUpdate(
    {
      _id: payment._id,
      status: 'PENDING',
    },
    {
      $set: {
        status: 'SUCCESS',
        valId: validation.val_id,
        bankTranId: validation.bank_tran_id,
        reconciliationStatus: 'PENDING',
      },
    },
    { new: true }
  );

  // A duplicate callback must not process the parcel again.
  if (!updatedPayment) {
    const existingPayment = await Payment.findById(payment._id);

    if (existingPayment?.status === 'SUCCESS') {
      return existingPayment;
    }

    throw new AppError(409, 'Payment attempt is no longer pending');
  }

  await Parcel.updateOne(
    {
      _id: updatedPayment.parcel,
      paymentStatus: { $ne: 'PAID' },
    },
    {
      $set: {
        paymentStatus: 'PAID',
      },
    }
  );

  return updatedPayment;
};

const initiatePayment = async (payload: InitiatePaymentInput, audit: PaymentAuditContext) => {
  const { parcelId, idempotencyKey } = payload;

  const parcel = await Parcel.findOne({
    _id: parcelId,
    customer: audit.actorUserId,
  }).lean();

  if (!parcel) {
    throw new AppError(404, 'Parcel not found');
  }

  if (parcel.paymentStatus === 'PAID') {
    throw new AppError(409, 'This parcel has already been paid');
  }

  // Online payment is enabled for PREPAID parcels.
  if (parcel.paymentMethod !== 'PREPAID') {
    throw new AppError(400, 'Online payment is not available for this payment method', ERROR_CODES.VALIDATION_ERROR);
  }

  const amount = getPaymentAmount(parcel);

  // Reuse an existing attempt for the same idempotency key.
  if (idempotencyKey) {
    const existingPayment = await Payment.findOne({
      customer: audit.actorUserId,
      idempotencyKey,
    }).lean();

    if (existingPayment) {
      if (existingPayment.parcel.toString() !== parcelId) {
        throw new AppError(409, 'Idempotency key is already associated with another parcel');
      }

      if (existingPayment.status === 'PENDING' && existingPayment.gatewayUrl) {
        return {
          payment: existingPayment,
          gatewayUrl: existingPayment.gatewayUrl,
        };
      }

      if (existingPayment.status === 'SUCCESS') {
        throw new AppError(409, 'This parcel has already been paid');
      }
    }
  }

  // Avoid creating multiple active attempts for the same parcel.
  const activePayment = await Payment.findOne({
    parcel: parcel._id,
    customer: audit.actorUserId,
    status: 'PENDING',
  }).lean();

  if (activePayment?.gatewayUrl) {
    return {
      payment: activePayment,
      gatewayUrl: activePayment.gatewayUrl,
    };
  }

  const customer = await User.findById(audit.actorUserId).select('name email phone address city district').lean();

  if (!customer?.email || !customer?.phone) {
    throw new AppError(400, 'Customer email and phone are required for payment', ERROR_CODES.VALIDATION_ERROR);
  }

  const transactionId = generateTransactionId();
  console.log({
    parcelId: parcel._id,
    transactionId,
    customerId: audit.actorUserId,
    amountPoisha: Math.round(amount * 100),
    currency: 'BDT',
    status: 'PENDING',
    reconciliationStatus: 'NONE',
    idempotencyKey,
  });

  const lastPayment = await Payment.findOne({
    parcelId: parcel._id,
  })
    .sort({ attemptNumber: -1 })
    .select('attemptNumber')
    .lean();

  const attemptNumber = (lastPayment?.attemptNumber ?? 0) + 1;

  const amountPoisha = parcel.price?.total;

  if (!Number.isSafeInteger(amountPoisha) || amountPoisha <= 0) {
    throw new AppError(400, 'Invalid parcel payment amount', ERROR_CODES.VALIDATION_ERROR);
  }

  const payment = await Payment.create({
    parcelId: parcel._id,
    customerId: audit.actorUserId,

    attemptNumber,

    provider: 'SSLCOMMERZ',
    purpose: 'DELIVERY_CHARGE',

    amountPoisha,
    currency: 'BDT',

    status: 'INITIATED',
    reconciliationStatus: 'NONE',

    idempotencyKey: idempotencyKey!,
    initiatedAt: new Date(),
  });

  try {
    const gatewaySession = await sslcommerzClient.initSession({
      tranId: transactionId,
      amountBDT: amount,
      currency: 'BDT',

      productName: `Parcel Delivery - ${parcel.trackingId}`,

      customerName: customer.name || 'Customer',
      customerEmail: customer.email,
      customerPhone: customer.phone,
      customerAddress: parcel.recipient.address,
      customerCity: parcel.recipient.district,
      shipName: parcel.recipient.name,
      shipAddress: parcel.recipient.address,
      shipCity: parcel.recipient.district,

      paymentId: payment._id.toString(),
      parcelId: parcel._id.toString(),
      trackingId: parcel.trackingId,
    });

    const updatedPayment = await Payment.findByIdAndUpdate(
      payment._id,
      {
        $set: {
          gatewayUrl: gatewaySession.gatewayUrl,
          sessionKey: gatewaySession.sessionKey,
        },
      },
      { new: true }
    );

    await recordAudit({
      actorUserId: audit.actorUserId,
      actorRole: audit.actorRole as any,
      action: 'PAYMENT_INITIATED',
      targetType: 'PAYMENT',
      targetId: payment._id.toString(),
      after: {
        tranId: transactionId,
        parcelId: parcel._id.toString(),
        amount,
        currency: 'BDT',
      },
      requestId: audit.requestId,
      ipAddress: audit.ipAddress,
      userAgent: audit.userAgent,
    });

    return {
      payment: updatedPayment,
      gatewayUrl: gatewaySession.gatewayUrl,
    };
  } catch (error) {
    await Payment.findByIdAndUpdate(payment._id, {
      $set: {
        status: 'FAILED',
      },
    });

    throw error;
  }
};

const handleSuccess = async (callback: any, audit?: PaymentAuditContext) => {
  if (!callback.tran_id || !callback.val_id) {
    throw new AppError(400, 'Missing SSLCommerz transaction information', ERROR_CODES.VALIDATION_ERROR);
  }

  console.log(callback.tran_id, callback.val_id);

  const payment = await Payment.findOne({
    tranId: callback.tran_id,
  });
  console.log('handleSuccess payment:', payment);

  if (!payment) {
    throw new AppError(404, 'Payment attempt not found', ERROR_CODES.NOT_FOUND);
  }

  const validation = await verifyTransaction(callback.tran_id, callback.val_id);

  const updatedPayment = await markPaymentSuccessful(payment, validation);

  if (audit) {
    await recordAudit({
      actorUserId: audit.actorUserId,
      actorRole: audit.actorRole as any,
      action: 'PAYMENT_SUCCESS',
      targetType: 'PAYMENT',
      targetId: payment._id.toString(),
      after: {
        tranId: payment.tranId,
        status: 'SUCCESS',
        amount: payment.amount,
      },
      requestId: audit.requestId,
      ipAddress: audit.ipAddress,
      userAgent: audit.userAgent,
    });
  }

  return updatedPayment;
};

const handleFailure = async (callback: any) => {
  if (!callback.tran_id) {
    throw new AppError(400, 'Missing transaction ID', ERROR_CODES.VALIDATION_ERROR);
  }

  const payment = await Payment.findOne({
    tranId: callback.tran_id,
  });

  if (!payment) {
    throw new AppError(404, 'Payment attempt not found', ERROR_CODES.NOT_FOUND);
  }

  if (payment.status === 'SUCCESS') {
    throw new AppError(409, 'A successful payment cannot be marked as failed', ERROR_CODES.CONFLICT);
  }

  return Payment.findOneAndUpdate(
    {
      _id: payment._id,
      status: 'PENDING',
    },
    {
      $set: {
        status: 'FAILED',
      },
    },
    { new: true }
  );
};

const handleCancellation = async (callback: any) => {
  if (!callback.tran_id) {
    throw new AppError(400, 'Missing transaction ID', ERROR_CODES.VALIDATION_ERROR);
  }

  const payment = await Payment.findOne({
    tranId: callback.tran_id,
  });

  if (!payment) {
    throw new AppError(404, 'Payment attempt not found', ERROR_CODES.NOT_FOUND);
  }

  if (payment.status === 'SUCCESS') {
    throw new AppError(409, 'A successful payment cannot be cancelled', ERROR_CODES.CONFLICT);
  }

  return Payment.findOneAndUpdate(
    {
      _id: payment._id,
      status: 'PENDING',
    },
    {
      $set: {
        status: 'CANCELLED',
      },
    },
    { new: true }
  );
};

const getPaymentById = async (paymentId: string, customerId: string) => {
  const payment = await Payment.findOne({
    _id: paymentId,
    customer: customerId,
  })
    .populate('parcel', 'trackingId status paymentStatus')
    .lean();

  if (!payment) {
    throw new AppError(404, 'Payment not found', ERROR_CODES.NOT_FOUND);
  }

  return payment;
};

export const PaymentService = {
  initiatePayment,
  handleSuccess,
  handleFailure,
  handleCancellation,
  getPaymentById,
};
