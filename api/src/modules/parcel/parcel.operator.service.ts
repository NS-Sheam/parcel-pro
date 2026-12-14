import { Types } from 'mongoose';
import { ERROR_CODES } from '../../constants/errorCodes';
import { AppError } from '../../utils/AppError';
import '../branch/branch.model';
import { IParcel, Parcel, PARCEL_STATUSES, ParcelStatus } from './parcel.model';
import { escapeRegex, MAX_DELIVERY_ATTEMPTS, ParcelAuditContext, ParcelService } from './parcel.service';
import { buildHistory, HistorySource } from './parcel.tracking.service';
import { TrackingHistory } from './tracking-history.model';
import type { ListOperatorParcelsQuery, OperatorStatusInput } from './parcel.operator.validation';

/**
 * Everything here takes the operator's branch from their authenticated user record.
 * A parcel is visible only if that branch is its origin or destination.
 */

type Transitions = Partial<Record<ParcelStatus, ParcelStatus[]>>;

const ORIGIN_TRANSITIONS: Transitions = {
  BOOKED: ['RECEIVED_AT_ORIGIN'],
  RECEIVED_AT_ORIGIN: ['IN_TRANSIT'],
};

const DESTINATION_TRANSITIONS: Transitions = {
  IN_TRANSIT: ['RECEIVED_AT_DESTINATION'],
  RECEIVED_AT_DESTINATION: ['OUT_FOR_DELIVERY'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'DELIVERY_FAILED'],
  DELIVERY_FAILED: ['OUT_FOR_DELIVERY'],
};

type ActionSource = Pick<
  IParcel,
  'status' | 'paymentMethod' | 'paymentStatus' | 'deliveryAttempts' | 'originBranch' | 'destinationBranch'
>;

const idOf = (branch: unknown): string => String((branch as { _id?: Types.ObjectId })?._id ?? branch);

export const getAllowedActions = (
  parcel: ActionSource,
  branchId: string
): { actions: ParcelStatus[]; blockedReason: string | null } => {
  const isOrigin = idOf(parcel.originBranch) === branchId;
  const isDestination = idOf(parcel.destinationBranch) === branchId;

  let actions: ParcelStatus[] = [
    ...(isOrigin ? ORIGIN_TRANSITIONS[parcel.status] ?? [] : []),
    ...(isDestination ? DESTINATION_TRANSITIONS[parcel.status] ?? [] : []),
  ];

  // Parcels left at three failures before automatic return existed.
  if (isDestination && parcel.status === 'DELIVERY_FAILED' && parcel.deliveryAttempts >= MAX_DELIVERY_ATTEMPTS) {
    actions = ['RETURN_TO_SENDER'];
  }

  // BR-PAY-03: an unpaid prepaid parcel can be received but not dispatched.
  if (actions.includes('IN_TRANSIT') && parcel.paymentMethod === 'PREPAID' && parcel.paymentStatus !== 'PAID') {
    return {
      actions: actions.filter((action) => action !== 'IN_TRANSIT'),
      blockedReason: 'The prepaid delivery charge has not been paid, so this parcel cannot be dispatched yet.',
    };
  }

  return { actions, blockedReason: null };
};

const branchScope = (branchId: string) => {
  const id = new Types.ObjectId(branchId);
  return { $or: [{ originBranch: id }, { destinationBranch: id }] };
};

const LIST_FIELDS =
  'trackingId status paymentMethod paymentStatus originBranch destinationBranch recipient.name recipient.district createdAt updatedAt';

const listParcels = async (branchId: string, { page, limit, search, status }: ListOperatorParcelsQuery) => {
  const filter = {
    ...branchScope(branchId),
    ...(status ? { status } : {}),
    ...(search ? { trackingId: new RegExp(escapeRegex(search), 'i') } : {}),
  };

  // total: 100
  // page limit: 10
  // skip: (3-1) * 10 = 20 for page 3
  // skip: (5-1) * 10 = 40 for page 5

  const [parcels, total] = await Promise.all([
    Parcel.find(filter)
      .select(LIST_FIELDS)
      .populate('originBranch', 'name branchCode district')
      .populate('destinationBranch', 'name branchCode district')
      .sort({ updatedAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Parcel.countDocuments(filter),
  ]);

  return { parcels, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};

const getParcel = async (parcelId: string, branchId: string) => {
  const parcel = await Parcel.findOne({ _id: parcelId, ...branchScope(branchId) })
    .select('-price')
    .populate('customer', 'name phone')
    .populate('originBranch', 'name branchCode district')
    .populate('destinationBranch', 'name branchCode district')
    .populate('currentBranch', 'name branchCode district')
    .lean();

  // Other branches' parcels are reported as missing, not as forbidden.
  if (!parcel) {
    throw new AppError(404, 'Parcel not found', ERROR_CODES.NOT_FOUND);
  }

  return {
    parcel,
    isOriginBranch: idOf(parcel.originBranch) === branchId,
    isDestinationBranch: idOf(parcel.destinationBranch) === branchId,
    ...getAllowedActions(parcel, branchId),
    history: await buildHistory(parcel as unknown as HistorySource, true),
  };
};

const updateStatus = async (
  parcelId: string,
  branchId: string,
  input: OperatorStatusInput,
  audit: ParcelAuditContext
) => {
  await ParcelService.updateParcelStatus(parcelId, input.status, audit, {
    reason: input.reason,
    receiverName: input.receiverName,
    currentBranch: input.status === 'RECEIVED_AT_DESTINATION' ? branchId : undefined,
    actorBranchId: branchId,
    authorize: (parcel) => {
      const isOrigin = parcel.originBranch.toString() === branchId;
      const isDestination = parcel.destinationBranch.toString() === branchId;

      if (!isOrigin && !isDestination) {
        throw new AppError(404, 'Parcel not found', ERROR_CODES.NOT_FOUND);
      }

      const { actions, blockedReason } = getAllowedActions(parcel, branchId);
      if (actions.includes(input.status)) {
        return;
      }

      if (blockedReason && input.status === 'IN_TRANSIT') {
        throw new AppError(409, blockedReason, ERROR_CODES.PREPAID_PAYMENT_REQUIRED);
      }

      // Distinguish "another branch's step" from "not a possible step".
      const otherStage = isOrigin ? DESTINATION_TRANSITIONS : ORIGIN_TRANSITIONS;
      if (otherStage[parcel.status]?.includes(input.status)) {
        throw new AppError(
          403,
          `Only the ${isOrigin ? 'destination' : 'origin'} branch can make this update`,
          ERROR_CODES.FORBIDDEN
        );
      }

      throw new AppError(
        400,
        `Cannot transition parcel from ${parcel.status} to ${input.status}`,
        ERROR_CODES.INVALID_TRANSITION
      );
    },
  });

  return getParcel(parcelId, branchId);
};

const getBranchSummary = async (branchId: string) => {
  const scope = branchScope(branchId);

  const [counts, recentParcels, recentActivity] = await Promise.all([
    Parcel.aggregate<{ _id: ParcelStatus; count: number }>([
      { $match: scope },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Parcel.find(scope)
      .select(LIST_FIELDS)
      .populate('originBranch', 'name branchCode district')
      .populate('destinationBranch', 'name branchCode district')
      .sort({ updatedAt: -1 })
      .limit(5)
      .lean(),
    TrackingHistory.aggregate<{
      _id: Types.ObjectId;
      parcelId: Types.ObjectId;
      trackingId: string;
      status: ParcelStatus;
      at: Date;
    }>([
      { $sort: { occurredAt: -1, sequence: -1 } },
      { $lookup: { from: Parcel.collection.name, localField: 'parcelId', foreignField: '_id', as: 'parcel' } },
      { $unwind: '$parcel' },
      {
        $match: {
          $or: [
            { 'parcel.originBranch': new Types.ObjectId(branchId) },
            { 'parcel.destinationBranch': new Types.ObjectId(branchId) },
          ],
        },
      },
      { $limit: 8 },
      { $project: { parcelId: 1, trackingId: '$parcel.trackingId', status: '$toStatus', at: '$occurredAt' } },
    ]),
  ]);

  const byStatus = Object.fromEntries(PARCEL_STATUSES.map((status) => [status, 0])) as Record<ParcelStatus, number>;
  for (const { _id, count } of counts) {
    byStatus[_id] = count;
  }

  return {
    total: counts.reduce((sum, { count }) => sum + count, 0),
    byStatus,
    recentParcels,
    recentActivity,
  };
};

export const OperatorParcelService = { listParcels, getParcel, updateStatus, getBranchSummary };
