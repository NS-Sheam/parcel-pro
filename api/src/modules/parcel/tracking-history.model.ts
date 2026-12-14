import { ClientSession, Schema, Types, model } from 'mongoose';
import { PARCEL_STATUSES, ParcelStatus } from './parcel.model';

/** Immutable parcel events (docs/database-design.md §4.8). Never updated or deleted. */
export interface ITrackingHistory {
  parcelId: Types.ObjectId;
  sequence: number;
  eventType: 'STATUS_CHANGE';
  fromStatus: ParcelStatus | null;
  toStatus: ParcelStatus;
  actorUserId: Types.ObjectId | null;
  actorRole: 'CUSTOMER' | 'OPERATOR' | 'ADMIN' | 'SYSTEM';
  actorBranchId: Types.ObjectId | null;
  /** Where the parcel was; null while between branches with no known location. */
  branchId: Types.ObjectId | null;
  occurredAt: Date;
  note: string | null;
  metadata: { attemptNumber?: number } | null;
}

const trackingHistorySchema = new Schema<ITrackingHistory>(
  {
    parcelId: { type: Schema.Types.ObjectId, ref: 'Parcel', required: true, immutable: true },
    sequence: { type: Number, required: true, min: 1, immutable: true },
    eventType: { type: String, enum: ['STATUS_CHANGE'], required: true, default: 'STATUS_CHANGE' },
    fromStatus: { type: String, enum: [...PARCEL_STATUSES, null], default: null },
    toStatus: { type: String, enum: PARCEL_STATUSES, required: true },
    actorUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    actorRole: { type: String, enum: ['CUSTOMER', 'OPERATOR', 'ADMIN', 'SYSTEM'], required: true },
    actorBranchId: { type: Schema.Types.ObjectId, ref: 'Branch', default: null },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', default: null },
    occurredAt: { type: Date, required: true, default: Date.now },
    note: { type: String, default: null, trim: true, maxlength: 500 },
    metadata: { type: Schema.Types.Mixed, default: null },
  },
  {
    collection: 'tracking_histories',
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

trackingHistorySchema.index({ parcelId: 1, sequence: 1 }, { unique: true });
trackingHistorySchema.index({ occurredAt: -1 });

export const TrackingHistory = model<ITrackingHistory>('TrackingHistory', trackingHistorySchema);

export type TrackingEventInput = Omit<ITrackingHistory, 'parcelId' | 'sequence' | 'eventType' | 'occurredAt'>;

/** Appends events in order. Must run inside the transaction that changes the parcel. */
export const appendTrackingHistory = async (
  parcelId: Types.ObjectId,
  events: TrackingEventInput[],
  session: ClientSession
): Promise<void> => {
  const last = await TrackingHistory.findOne({ parcelId }).sort({ sequence: -1 }).select('sequence').session(session);
  const first = (last?.sequence ?? 0) + 1;

  await TrackingHistory.create(
    events.map((event, index) => ({ ...event, parcelId, sequence: first + index })),
    { session, ordered: true }
  );
};
