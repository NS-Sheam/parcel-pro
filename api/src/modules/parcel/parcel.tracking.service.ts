import { Types } from 'mongoose';
import { ERROR_CODES } from '../../constants/errorCodes';
import { AppError } from '../../utils/AppError';
import { AuditLog } from '../audit/audit.model';
import { Branch } from '../branch/branch.model';
import { Parcel, ParcelStatus } from './parcel.model';
import { TrackingHistory } from './tracking-history.model';

/**
 * Tracking history comes from TrackingHistory records. Parcels that changed before those
 * existed are covered by the audit log entries written at the time. Both views below are explicit allow-lists: nothing from a
 * parcel or log entry is exposed unless it is named here.
 */

interface BranchView {
  name: string;
  district: string;
}

interface HistoryEntry {
  status: ParcelStatus;
  at: Date;
  location: BranchView | null;
  note?: string;
}

const toBranchView = (branch: unknown): BranchView | null => {
  const value = branch as BranchView | null | undefined;
  return value?.name ? { name: value.name, district: value.district } : null;
};

const findParcel = async (filter: Record<string, unknown>) => {
  const parcel = await Parcel.findOne(filter)
    .populate('originBranch', 'name district')
    .populate('destinationBranch', 'name district')
    .populate('currentBranch', 'name district')
    .lean();

  if (!parcel) {
    throw new AppError(404, 'Parcel not found', ERROR_CODES.NOT_FOUND);
  }

  return parcel;
};

type TrackedParcel = Awaited<ReturnType<typeof findParcel>>;

/** Any parcel with populated origin and destination branches. */
export interface HistorySource {
  _id: Types.ObjectId;
  createdAt: Date;
  originBranch: unknown;
  destinationBranch: unknown;
}

export const buildHistory = async (
  parcel: TrackedParcel | HistorySource,
  includeNotes: boolean
): Promise<HistoryEntry[]> => {
  const events = await TrackingHistory.find({ parcelId: parcel._id }).sort({ sequence: 1 }).lean();

  const legacyLogs = await AuditLog.find({
    targetType: 'PARCEL',
    targetId: parcel._id,
    action: { $in: ['PARCEL_CREATED', 'PARCEL_STATUS_UPDATED'] },
    ...(events.length > 0 ? { createdAt: { $lt: events[0].occurredAt } } : {}),
  })
    .sort({ createdAt: 1 })
    .lean();

  const branchIds = [
    ...events.map((event) => event.branchId),
    ...legacyLogs.flatMap((log) => [log.after?.currentBranch, log.before?.currentBranch]),
  ]
    .filter(Boolean)
    .map(String)
    .filter((id) => Types.ObjectId.isValid(id));

  const branches = await Branch.find({ _id: { $in: branchIds } })
    .select('name district')
    .lean();
  const branchById = new Map(branches.map((branch) => [String(branch._id), branch]));
  const viewOf = (id: unknown): BranchView | null => toBranchView(id ? branchById.get(String(id)) : null);

  // Where the lifecycle itself implies the place, for legacy entries with no recorded
  // branch. Cancellations and returns can happen anywhere.
  const fallbackBranch = (status: ParcelStatus): unknown => {
    if (status === 'CANCELLED' || status === 'RETURN_TO_SENDER') return null;
    return status === 'BOOKED' || status === 'RECEIVED_AT_ORIGIN' || status === 'IN_TRANSIT'
      ? parcel.originBranch
      : parcel.destinationBranch;
  };

  const legacy: HistoryEntry[] = legacyLogs.flatMap((log) => {
    const status = log.after?.status as ParcelStatus | undefined;
    if (!status || !log.createdAt) return [];

    const branchId = status === 'BOOKED' ? undefined : (log.after?.currentBranch ?? log.before?.currentBranch);
    const reason = log.after?.reason;

    return [
      {
        status,
        at: log.createdAt,
        location: viewOf(branchId) ?? toBranchView(fallbackBranch(status)),
        ...(includeNotes && typeof reason === 'string' && reason ? { note: reason } : {}),
      },
    ];
  });

  const history = [
    ...legacy,
    ...events.map((event) => ({
      status: event.toStatus,
      at: event.occurredAt,
      location: viewOf(event.branchId),
      ...(includeNotes && event.note ? { note: event.note } : {}),
    })),
  ];

  // The booking itself is a stored fact even if no record of it exists.
  if (!history.some((entry) => entry.status === 'BOOKED')) {
    history.unshift({ status: 'BOOKED', at: parcel.createdAt, location: toBranchView(parcel.originBranch) });
  }

  return history;
};

const toPublicView = async (parcel: TrackedParcel, includeNotes: boolean) => ({
  trackingId: parcel.trackingId,
  status: parcel.status,
  originBranch: toBranchView(parcel.originBranch),
  destinationBranch: toBranchView(parcel.destinationBranch),
  currentBranch: toBranchView(parcel.currentBranch),
  bookedAt: parcel.createdAt,
  updatedAt: parcel.updatedAt,
  history: await buildHistory(parcel, includeNotes),
});

const getPublicTracking = async (trackingId: string) => {
  const parcel = await findParcel({ trackingId });
  return toPublicView(parcel, false);
};

const getOwnerTracking = async (trackingId: string, customerId: string) => {
  const parcel = await findParcel({ trackingId, customer: customerId });

  return {
    ...(await toPublicView(parcel, true)),
    private: {
      parcelId: parcel._id,
      recipient: parcel.recipient,
      description: parcel.description,
      weight: parcel.weight,
      paymentMethod: parcel.paymentMethod,
      paymentStatus: parcel.paymentStatus,
      totalCharge: parcel.price.total,
      deliveryAttempts: parcel.deliveryAttempts,
      receiverName: parcel.deliveryConfirmation?.receiverName ?? null,
    },
  };
};

export const ParcelTrackingService = { getPublicTracking, getOwnerTracking };
