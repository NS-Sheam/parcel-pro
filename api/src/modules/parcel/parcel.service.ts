import { ClientSession, Types, startSession } from 'mongoose';
import { ERROR_CODES } from '../../constants/errorCodes';
import { USER_ROLES } from '../../constants/roles';
import { AppError } from '../../utils/AppError';
import { recordAudit } from '../audit/audit.service';
import { buildPagination } from '../../utils/pagination';
import { Branch } from '../branch/branch.model';
import { Parcel, PARCEL_STATUSES, ParcelDocument, ParcelStatus } from './parcel.model';
import { appendTrackingHistory, ITrackingHistory, TrackingEventInput } from './tracking-history.model';
import { CreateParcelInput, ListParcelsQuery } from './parcel.validation';
import { AuditActorRole } from '../audit/audit.interface';

export interface ParcelAuditContext {
  actorUserId: string;
  actorRole: string;
  requestId?: string;
  ipAddress?: string;
  userAgent?: string;
}

export const MAX_DELIVERY_ATTEMPTS = 3;

export const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const STATUS_TRANSITIONS: Record<ParcelStatus, ParcelStatus[]> = {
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

  const session = await startSession();
  let created: ParcelDocument | undefined;
  try {
    await session.withTransaction(async () => {
      const [parcel] = await Parcel.create(
        [
          {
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
          },
        ],
        { session }
      );

      await appendTrackingHistory(
        parcel._id,
        [
          {
            fromStatus: null,
            toStatus: 'BOOKED',
            actorUserId: new Types.ObjectId(audit.actorUserId),
            actorRole: audit.actorRole as ITrackingHistory['actorRole'],
            actorBranchId: null,
            branchId: parcel.originBranch,
            note: null,
            metadata: null,
          },
        ],
        session
      );
      created = parcel;
    });
  } finally {
    await session.endSession();
  }

  const parcel = created as ParcelDocument;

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

  return { data: parcels, pagination: buildPagination({ page, limit }, total) };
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
    /** Branch of the acting operator, read from their user record. */
    actorBranchId?: string;
    /** Extra permission check, run against the parcel as read inside the transaction. */
    authorize?: (parcel: ParcelDocument) => void;
  }
) => {
  validateObjectId(parcelId);

  if (!PARCEL_STATUSES.includes(nextStatus)) {
    throw new AppError(400, 'Invalid parcel status', ERROR_CODES.VALIDATION_ERROR);
  }

  // A concurrent update to the same parcel aborts and retries this transaction, so the
  // checks below always run against the latest state.
  const applyTransition = async (session: ClientSession) => {
    const parcel = await Parcel.findById(parcelId).session(session);

    if (!parcel) {
      throw new AppError(404, 'Parcel not found', ERROR_CODES.NOT_FOUND);
    }

    options?.authorize?.(parcel);

    const previousStatus = parcel.status;
    const previousBranch = parcel.currentBranch;

    if (!STATUS_TRANSITIONS[previousStatus].includes(nextStatus)) {
      throw new AppError(
        400,
        `Cannot transition parcel from ${previousStatus} to ${nextStatus}`,
        ERROR_CODES.INVALID_TRANSITION
      );
    }

    const before = {
      status: previousStatus,
      currentBranch: previousBranch?.toString(),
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

    if (nextStatus === 'OUT_FOR_DELIVERY' && parcel.deliveryAttempts >= MAX_DELIVERY_ATTEMPTS) {
      throw new AppError(400, 'Maximum delivery attempts reached', ERROR_CODES.MAX_DELIVERY_ATTEMPTS_REACHED);
    }

    if (nextStatus === 'DELIVERY_FAILED') {
      if (parcel.deliveryAttempts >= MAX_DELIVERY_ATTEMPTS) {
        throw new AppError(400, 'Maximum delivery attempts reached', ERROR_CODES.MAX_DELIVERY_ATTEMPTS_REACHED);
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

    const events: TrackingEventInput[] = [
      {
        fromStatus: previousStatus,
        toStatus: nextStatus,
        actorUserId: new Types.ObjectId(audit.actorUserId),
        actorRole: audit.actorRole as ITrackingHistory['actorRole'],
        actorBranchId: options?.actorBranchId ? new Types.ObjectId(options.actorBranchId) : null,
        // A departing parcel has no current branch, so record the one it left.
        branchId: parcel.currentBranch ?? previousBranch ?? null,
        note: options?.reason?.trim() || null,
        metadata: nextStatus === 'DELIVERY_FAILED' ? { attemptNumber: parcel.deliveryAttempts } : null,
      },
    ];

    // BR-FAIL-06: the third failed attempt sends the parcel back.
    if (nextStatus === 'DELIVERY_FAILED' && parcel.deliveryAttempts >= MAX_DELIVERY_ATTEMPTS) {
      parcel.status = 'RETURN_TO_SENDER';
      events.push({
        fromStatus: 'DELIVERY_FAILED',
        toStatus: 'RETURN_TO_SENDER',
        actorUserId: null,
        actorRole: 'SYSTEM',
        actorBranchId: null,
        branchId: parcel.currentBranch ?? previousBranch ?? null,
        note: `Returned after ${MAX_DELIVERY_ATTEMPTS} failed delivery attempts`,
        metadata: null,
      });
    }

    await parcel.save({ session });
    await appendTrackingHistory(parcel._id, events, session);

    return { parcel, before };
  };

  const session = await startSession();
  let outcome: Awaited<ReturnType<typeof applyTransition>> | undefined;
  try {
    await session.withTransaction(async () => {
      outcome = await applyTransition(session);
    });
  } finally {
    await session.endSession();
  }

  const { parcel, before } = outcome as Awaited<ReturnType<typeof applyTransition>>;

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
  listParcels,
  getCustomerParcels,
  updateParcelStatus,
  updatePaymentStatus,
  getParcelsByBranch,
};
