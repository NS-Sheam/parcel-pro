import { Types } from 'mongoose';
import { ERROR_CODES } from '../../constants/errorCodes';
import { USER_ROLES } from '../../constants/roles';
import { AppError } from '../../utils/AppError';
import { recordAudit } from '../audit/audit.service';
import { Branch } from '../branch/branch.model';
import { Parcel, PARCEL_STATUSES, ParcelStatus } from './parcel.model';
import { CreateParcelInput, ListParcelsQuery } from './parcel.validation';
import { AuditActorRole } from '../audit/audit.interface';

export interface ParcelAuditContext {
  actorUserId: string;
  actorRole: string;
  requestId?: string;
  ipAddress?: string;
  userAgent?: string;
}

const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const STATUS_TRANSITIONS: Record<ParcelStatus, ParcelStatus[]> = {
  BOOKED: ['RECEIVED_AT_ORIGIN', 'CANCELLED'],
  RECEIVED_AT_ORIGIN: ['IN_TRANSIT', 'CANCELLED'],
  IN_TRANSIT: ['RECEIVED_AT_DESTINATION', 'RETURN_TO_SENDER'],
  RECEIVED_AT_DESTINATION: ['OUT_FOR_DELIVERY', 'RETURN_TO_SENDER'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'DELIVERY_FAILED'],
  DELIVERY_FAILED: ['OUT_FOR_DELIVERY', 'RETURN_TO_SENDER'],
  DELIVERED: [],
  RETURN_TO_SENDER: [],
  CANCELLED: [],
};

const validateObjectId = (id: string): void => {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError(400, 'Invalid ID', ERROR_CODES.VALIDATION_ERROR);
  }
};

const getParcelById = async (id: string, customerId?: string) => {
  validateObjectId(id);

  const parcel = await Parcel.findById(id)
    .populate('customer', 'name email phone')
    .populate('originBranch', 'name branchCode district')
    .populate('destinationBranch', 'name branchCode district')
    .populate('currentBranch', 'name branchCode district')
    .lean();

  if (!parcel) {
    throw new AppError(404, 'Parcel not found', ERROR_CODES.NOT_FOUND);
  }

  if (customerId) {
    const ownerId =
      parcel.customer && typeof parcel.customer === 'object' && '_id' in parcel.customer
        ? String((parcel.customer as { _id: Types.ObjectId })._id)
        : String(parcel.customer);

    if (ownerId !== customerId) {
      throw new AppError(404, 'Parcel not found', ERROR_CODES.NOT_FOUND);
    }
  }

  return parcel;
};

const getParcelByTrackingId = async (trackingId: string) => {
  const parcel = await Parcel.findOne({
    trackingId: trackingId.trim().toUpperCase(),
  })
    .populate('originBranch', 'name branchCode district')
    .populate('destinationBranch', 'name branchCode district')
    .populate('currentBranch', 'name branchCode district')
    .lean();

  if (!parcel) {
    throw new AppError(404, 'Parcel not found', ERROR_CODES.NOT_FOUND);
  }

  return parcel;
};

const createParcel = async (payload: CreateParcelInput, audit: ParcelAuditContext, userId: string) => {
  const [originBranch, destinationBranch] = await Promise.all([
    Branch.findOne({
      _id: payload.originBranch,
      isActive: { $ne: false },
    })
      .select('_id')
      .lean(),

    Branch.findOne({
      _id: payload.destinationBranch,
      isActive: { $ne: false },
    })
      .select('_id district')
      .lean(),
  ]);

  if (!originBranch) {
    throw new AppError(404, 'Origin branch not found or inactive', ERROR_CODES.NOT_FOUND);
  }

  if (!destinationBranch) {
    throw new AppError(404, 'Destination branch not found or inactive', ERROR_CODES.NOT_FOUND);
  }

  const trackingId = `PKG-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

  // Calculate delivery charge in poisha.
  const isInsideDhaka = destinationBranch.district?.trim().toLowerCase() === 'dhaka';

  const deliveryCharge = isInsideDhaka ? 60 : 120;
  const codCharge = 0;
  const discount = 0;

  const total = deliveryCharge + codCharge - discount;

  const parcel = await Parcel.create({
    ...payload,
    trackingId,
    currentBranch: payload.originBranch,
    status: 'BOOKED',
    paymentStatus: 'PENDING',
    deliveryAttempts: 0,
    customer: userId,

    price: {
      deliveryCharge,
      codCharge,
      discount,
      total,
    },
  });

  await recordAudit({
    actorUserId: audit.actorUserId,
    actorRole: audit.actorRole as AuditActorRole,
    action: 'PARCEL_CREATED',
    targetType: 'PARCEL',
    targetId: parcel._id.toString(),
    after: {
      trackingId: parcel.trackingId,
      originBranch: parcel.originBranch.toString(),
      destinationBranch: parcel.destinationBranch.toString(),
      status: parcel.status,
      paymentMethod: parcel.paymentMethod,
    },
    requestId: audit.requestId,
    ipAddress: audit.ipAddress,
    userAgent: audit.userAgent,
  });

  return parcel.toObject();
};

const listParcels = async (query: ListParcelsQuery) => {
  const {
    page = 1,
    limit = 20,
    search,
    status,
    paymentStatus,
    paymentMethod,
    originBranch,
    destinationBranch,
    currentBranch,
    customer,
    from,
    to,
  } = query;

  const filter: Record<string, unknown> = {};

  if (status) filter.status = status;
  if (paymentStatus) filter.paymentStatus = paymentStatus;
  if (paymentMethod) filter.paymentMethod = paymentMethod;

  if (originBranch) filter.originBranch = originBranch;
  if (destinationBranch) filter.destinationBranch = destinationBranch;
  if (currentBranch) filter.currentBranch = currentBranch;
  if (customer) filter.customer = customer;

  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');

    filter.$or = [{ trackingId: regex }, { 'recipient.name': regex }, { 'recipient.phone': regex }];
  }

  if (from || to) {
    const createdAt: Record<string, Date> = {};

    if (from) createdAt.$gte = new Date(from);
    if (to) createdAt.$lte = new Date(to);

    filter.createdAt = createdAt;
  }

  const skip = (page - 1) * limit;

  const [parcels, total] = await Promise.all([
    Parcel.find(filter)
      .populate('customer', 'name email')
      .populate('originBranch', 'name branchCode')
      .populate('destinationBranch', 'name branchCode')
      .populate('currentBranch', 'name branchCode')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    Parcel.countDocuments(filter),
  ]);

  return {
    parcels,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

const getCustomerParcels = async (customerId: string, query: ListParcelsQuery) => {
  validateObjectId(customerId);

  return listParcels({
    ...query,
    customer: customerId,
  });
};

const updateParcelStatus = async (
  parcelId: string,
  nextStatus: ParcelStatus,
  audit: ParcelAuditContext,
  options?: {
    reason?: string;
    currentBranch?: string;
    receiverName?: string;
  }
) => {
  validateObjectId(parcelId);

  if (!PARCEL_STATUSES.includes(nextStatus)) {
    throw new AppError(400, 'Invalid parcel status', ERROR_CODES.VALIDATION_ERROR);
  }

  const parcel = await Parcel.findById(parcelId);

  if (!parcel) {
    throw new AppError(404, 'Parcel not found', ERROR_CODES.NOT_FOUND);
  }

  const previousStatus = parcel.status;

  if (!STATUS_TRANSITIONS[previousStatus].includes(nextStatus)) {
    throw new AppError(
      400,
      `Cannot transition parcel from ${previousStatus} to ${nextStatus}`,
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  const before = {
    status: previousStatus,
    currentBranch: parcel.currentBranch?.toString(),
    deliveryAttempts: parcel.deliveryAttempts,
  };

  // Branch transfer / receiving logic.
  if (nextStatus === 'RECEIVED_AT_DESTINATION' && options?.currentBranch) {
    validateObjectId(options.currentBranch);

    if (options.currentBranch !== parcel.destinationBranch.toString()) {
      throw new AppError(400, 'Parcel must be received at its destination branch', ERROR_CODES.VALIDATION_ERROR);
    }

    parcel.currentBranch = new Types.ObjectId(options.currentBranch);
  }

  if (nextStatus === 'RECEIVED_AT_ORIGIN') {
    parcel.currentBranch = parcel.originBranch;
  }

  if (nextStatus === 'IN_TRANSIT') {
    // The parcel has left the origin branch.
    parcel.currentBranch = undefined;
  }

  if (nextStatus === 'DELIVERY_FAILED') {
    if (parcel.deliveryAttempts >= 3) {
      throw new AppError(400, 'Maximum delivery attempts reached', ERROR_CODES.VALIDATION_ERROR);
    }

    if (!options?.reason?.trim()) {
      throw new AppError(400, 'Delivery failure reason is required', ERROR_CODES.VALIDATION_ERROR);
    }

    parcel.deliveryAttempts += 1;
    parcel.lastDeliveryFailureReason = options.reason.trim();
  }

  if (nextStatus === 'DELIVERED') {
    if (!options?.receiverName?.trim()) {
      throw new AppError(400, 'Receiver name is required', ERROR_CODES.VALIDATION_ERROR);
    }

    parcel.deliveryConfirmation = {
      receiverName: options.receiverName.trim(),
      confirmedAt: new Date(),
    };
  }

  if (nextStatus === 'CANCELLED') {
    if (!options?.reason?.trim()) {
      throw new AppError(400, 'Cancellation reason is required', ERROR_CODES.VALIDATION_ERROR);
    }

    parcel.cancellation = {
      cancelledBy: new Types.ObjectId(audit.actorUserId),
      reason: options.reason.trim(),
      cancelledAt: new Date(),
    };
  }

  parcel.status = nextStatus;

  await parcel.save();

  await recordAudit({
    actorUserId: audit.actorUserId,
    actorRole: audit.actorRole as AuditActorRole,
    action: 'PARCEL_STATUS_UPDATED',
    targetType: 'PARCEL',
    targetId: parcel._id.toString(),
    before,
    after: {
      status: parcel.status,
      currentBranch: parcel.currentBranch?.toString(),
      deliveryAttempts: parcel.deliveryAttempts,
      reason: options?.reason,
    },
    requestId: audit.requestId,
    ipAddress: audit.ipAddress,
    userAgent: audit.userAgent,
  });

  return parcel.toObject();
};

const updatePaymentStatus = async (
  parcelId: string,
  paymentStatus: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED' | 'NOT_REQUIRED',
  audit: ParcelAuditContext
) => {
  validateObjectId(parcelId);

  const parcel = await Parcel.findById(parcelId);

  if (!parcel) {
    throw new AppError(404, 'Parcel not found', ERROR_CODES.NOT_FOUND);
  }

  const previousStatus = parcel.paymentStatus;

  parcel.paymentStatus = paymentStatus;
  await parcel.save();

  await recordAudit({
    actorUserId: audit.actorUserId,
    actorRole: audit.actorRole as AuditActorRole,
    action: 'PARCEL_PAYMENT_STATUS_UPDATED',
    targetType: 'PARCEL',
    targetId: parcel._id.toString(),
    before: { paymentStatus: previousStatus },
    after: { paymentStatus },
    requestId: audit.requestId,
    ipAddress: audit.ipAddress,
    userAgent: audit.userAgent,
  });

  return parcel.toObject();
};

const getParcelsByBranch = async (branchId: string, query: ListParcelsQuery) => {
  validateObjectId(branchId);

  return listParcels({
    ...query,
    currentBranch: branchId,
  });
};

export const ParcelService = {
  createParcel,
  getParcelById,
  getParcelByTrackingId,
  listParcels,
  getCustomerParcels,
  updateParcelStatus,
  updatePaymentStatus,
  getParcelsByBranch,
};
