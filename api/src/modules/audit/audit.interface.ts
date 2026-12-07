import { Types } from 'mongoose';
import { UserRole } from '../../constants/roles';

export type AuditActorRole = UserRole | 'SYSTEM';

export type AuditTargetType =
  | 'USER'
  | 'BRANCH'
  | 'PRICING_RULE'
  | 'PARCEL'
  | 'PAYMENT'
  | 'COD_TRANSACTION'
  | 'FINANCIAL_ADJUSTMENT';

export interface IAuditLog {
  _id: Types.ObjectId;
  actorUserId?: Types.ObjectId | null;
  actorRole: AuditActorRole;
  action: string;
  targetType: AuditTargetType;
  targetId: Types.ObjectId;
  parcelId?: Types.ObjectId | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  reason?: string | null;
  requestId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  createdAt?: Date;
}

export interface RecordAuditInput {
  actorUserId?: string | null;
  actorRole: AuditActorRole;
  action: string;
  targetType: AuditTargetType;
  targetId: string;
  parcelId?: string | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  reason?: string | null;
  requestId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}
