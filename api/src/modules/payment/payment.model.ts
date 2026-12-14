import { HydratedDocument, Schema, Types, model } from 'mongoose';

export const PAYMENT_PROVIDERS = ['SSLCOMMERZ', 'STRIPE'] as const;
export type PaymentProvider = (typeof PAYMENT_PROVIDERS)[number];

export const PAYMENT_PURPOSES = ['DELIVERY_CHARGE'] as const;
export type PaymentPurpose = (typeof PAYMENT_PURPOSES)[number];

export const PAYMENT_ATTEMPT_STATUSES = ['INITIATED', 'PENDING', 'SUCCESS', 'FAILED', 'CANCELLED', 'EXPIRED'] as const;
export type PaymentAttemptStatus = (typeof PAYMENT_ATTEMPT_STATUSES)[number];

export const PAYMENT_RECONCILIATION_STATUSES = ['NONE', 'REQUIRED', 'RESOLVED'] as const;
export type PaymentReconciliationStatus = (typeof PAYMENT_RECONCILIATION_STATUSES)[number];

export interface IPayment {
  parcelId: Types.ObjectId;
  customerId: Types.ObjectId;
  attemptNumber: number;
  provider: PaymentProvider;
  purpose: PaymentPurpose;
  amountPoisha: number;
  currency: 'BDT';
  status: PaymentAttemptStatus;
  idempotencyKey: string;
  providerTransactionId?: string | null;
  providerValidationId?: string | null;
  gatewayReference?: string | null;
  gatewayUrl?: string | null;
  initiatedAt: Date;
  validatedAt?: Date | null;
  completedAt?: Date | null;
  failureReason?: string | null;
  reconciliationStatus: PaymentReconciliationStatus;
  createdAt: Date;
  updatedAt: Date;
}

export type PaymentDocument = HydratedDocument<IPayment>;

const paymentSchema = new Schema<IPayment>(
  {
    parcelId: {
      type: Schema.Types.ObjectId,
      ref: 'Parcel',
      required: true,
      immutable: true,
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true,
    },
    attemptNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    provider: {
      type: String,
      enum: PAYMENT_PROVIDERS,
      required: true,
      default: 'SSLCOMMERZ',
      immutable: true,
    },
    purpose: {
      type: String,
      enum: PAYMENT_PURPOSES,
      required: true,
      default: 'DELIVERY_CHARGE',
      immutable: true,
    },
    amountPoisha: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'amountPoisha must be a positive integer',
      },
    },
    currency: {
      type: String,
      enum: ['BDT'],
      required: true,
      default: 'BDT',
      immutable: true,
    },
    status: {
      type: String,
      enum: PAYMENT_ATTEMPT_STATUSES,
      required: true,
      default: 'INITIATED',
    },
    idempotencyKey: {
      type: String,
      required: true,
      immutable: true,
      trim: true,
    },
    providerTransactionId: {
      type: String,
      default: null,
      trim: true,
    },
    providerValidationId: {
      type: String,
      default: null,
      trim: true,
    },
    gatewayReference: {
      type: String,
      default: null,
      trim: true,
    },
    gatewayUrl: {
      type: String,
      default: null,
      trim: true,
    },
    initiatedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    validatedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    failureReason: {
      type: String,
      default: null,
      trim: true,
      maxlength: 300,
    },
    reconciliationStatus: {
      type: String,
      enum: PAYMENT_RECONCILIATION_STATUSES,
      required: true,
      default: 'NONE',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

paymentSchema.index({ idempotencyKey: 1 }, { unique: true });
paymentSchema.index(
  { providerTransactionId: 1 },
  {
    unique: true,
    partialFilterExpression: { providerTransactionId: { $type: 'string' } },
  }
);
paymentSchema.index(
  { gatewayReference: 1 },
  {
    unique: true,
    partialFilterExpression: { gatewayReference: { $type: 'string' } },
  }
);
paymentSchema.index({ parcelId: 1, attemptNumber: 1 }, { unique: true });
paymentSchema.index(
  { parcelId: 1, status: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'SUCCESS' },
  }
);
paymentSchema.index({ createdAt: -1 });
paymentSchema.index({ customerId: 1, createdAt: -1 });
paymentSchema.index({ status: 1, createdAt: -1 });

export const Payment = model<IPayment>('Payment', paymentSchema);
