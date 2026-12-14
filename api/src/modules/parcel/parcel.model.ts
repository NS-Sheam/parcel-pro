import { Schema, model, Types, HydratedDocument } from 'mongoose';

// Parcel status lifecycle
export const PARCEL_STATUSES = [
  'BOOKED',
  'RECEIVED_AT_ORIGIN',
  'IN_TRANSIT',
  'RECEIVED_AT_DESTINATION',
  'OUT_FOR_DELIVERY',
  'DELIVERY_FAILED',
  'DELIVERED',
  'RETURN_TO_SENDER',
  'CANCELLED',
] as const;

export type ParcelStatus = (typeof PARCEL_STATUSES)[number];

export const PAYMENT_METHODS = ['PREPAID', 'COD'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = ['PENDING', 'PAID', 'FAILED', 'REFUNDED', 'NOT_REQUIRED'] as const;

// Recipient information
interface IRecipient {
  name: string;
  phone: string;
  address: string;
  district: string;
  area?: string;
}

// Parcel dimensions
interface IDimensions {
  length?: number;
  width?: number;
  height?: number;
}

// Price snapshot
interface IPriceBreakdown {
  deliveryCharge: number;
  codCharge: number;
  discount: number;
  total: number;
}

// Delivery confirmation
interface IDeliveryConfirmation {
  receiverName?: string;
  confirmedAt?: Date;
}

// Cancellation information
interface ICancellation {
  cancelledBy?: Types.ObjectId;
  reason?: string;
  cancelledAt?: Date;
}

// Main Parcel interface
export interface IParcel {
  trackingId: string;

  customer: Types.ObjectId;

  originBranch: Types.ObjectId;
  destinationBranch: Types.ObjectId;
  currentBranch?: Types.ObjectId;

  recipient: IRecipient;

  description: string;
  weight: number;
  dimensions?: IDimensions;

  paymentMethod: PaymentMethod;
  paymentStatus: (typeof PAYMENT_STATUSES)[number];

  codAmount: number;

  price: IPriceBreakdown;

  status: ParcelStatus;

  deliveryAttempts: number;
  lastDeliveryFailureReason?: string;

  deliveryConfirmation?: IDeliveryConfirmation;
  cancellation?: ICancellation;

  createdAt: Date;
  updatedAt: Date;
}

export type ParcelDocument = HydratedDocument<IParcel>;

const recipientSchema = new Schema<IRecipient>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    address: {
      type: String,
      required: true,
      trim: true,
    },
    district: {
      type: String,
      required: true,
      trim: true,
    },
    area: {
      type: String,
      trim: true,
    },
  },
  { _id: false }
);

const dimensionsSchema = new Schema<IDimensions>(
  {
    length: { type: Number, min: 0 },
    width: { type: Number, min: 0 },
    height: { type: Number, min: 0 },
  },
  { _id: false }
);

const priceSchema = new Schema<IPriceBreakdown>(
  {
    deliveryCharge: {
      type: Number,
      required: true,
      min: 0,
    },
    codCharge: {
      type: Number,
      default: 0,
      min: 0,
    },
    discount: {
      type: Number,
      default: 0,
      min: 0,
    },
    total: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

const deliveryConfirmationSchema = new Schema<IDeliveryConfirmation>(
  {
    receiverName: {
      type: String,
      trim: true,
    },
    confirmedAt: Date,
  },
  { _id: false }
);

const cancellationSchema = new Schema<ICancellation>(
  {
    cancelledBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    reason: String,
    cancelledAt: Date,
  },
  { _id: false }
);

const parcelSchema = new Schema<IParcel>(
  {
    trackingId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      trim: true,
    },

    customer: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true,
    },

    originBranch: {
      type: Schema.Types.ObjectId,
      ref: 'Branch',
      required: true,
      immutable: true,
    },

    destinationBranch: {
      type: Schema.Types.ObjectId,
      ref: 'Branch',
      required: true,
      immutable: true,
    },

    currentBranch: {
      type: Schema.Types.ObjectId,
      ref: 'Branch',
    },

    recipient: {
      type: recipientSchema,
      required: true,
    },

    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },

    // Weight in grams
    weight: {
      type: Number,
      required: true,
      min: 1,
    },

    dimensions: dimensionsSchema,

    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS,
      required: true,
    },

    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
      required: true,
      default: 'PENDING',
    },

    // COD amount in BDT poisha
    codAmount: {
      type: Number,
      default: 0,
      min: 0,
    },

    price: {
      type: priceSchema,
      required: true,
    },

    status: {
      type: String,
      enum: PARCEL_STATUSES,
      default: 'BOOKED',
      required: true,
    },

    deliveryAttempts: {
      type: Number,
      default: 0,
      min: 0,
      max: 3,
    },

    lastDeliveryFailureReason: {
      type: String,
      trim: true,
    },

    deliveryConfirmation: deliveryConfirmationSchema,

    cancellation: cancellationSchema,
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Indexes
parcelSchema.index({ customer: 1, createdAt: -1 });
parcelSchema.index({ originBranch: 1, status: 1 });
parcelSchema.index({ destinationBranch: 1, status: 1 });
parcelSchema.index({ currentBranch: 1, status: 1 });
parcelSchema.index({ status: 1, createdAt: -1 });
parcelSchema.index({ paymentStatus: 1 });

export const Parcel = model<IParcel>('Parcel', parcelSchema);
