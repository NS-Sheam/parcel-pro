import mongoose from 'mongoose';
import { AuditLog } from './audit.model';
import { RecordAuditInput } from './audit.interface';

/**
 * Appends an audit record. Audit failures are logged but never take down the primary
 * admin action or leak sensitive request data into the logs.
 */
export const recordAudit = async (input: RecordAuditInput): Promise<void> => {
  try {
    await AuditLog.create({
      actorUserId:
        input.actorUserId && mongoose.isValidObjectId(input.actorUserId)
          ? new mongoose.Types.ObjectId(input.actorUserId)
          : null,
      actorRole: input.actorRole,
      action: input.action,
      targetType: input.targetType,
      targetId: new mongoose.Types.ObjectId(input.targetId),
      parcelId:
        input.parcelId && mongoose.isValidObjectId(input.parcelId)
          ? new mongoose.Types.ObjectId(input.parcelId)
          : null,
      before: input.before ?? null,
      after: input.after ?? null,
      reason: input.reason ?? null,
      requestId: input.requestId ?? null,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error(`Audit log write failed for action ${input.action}:`, message);
  }
};
