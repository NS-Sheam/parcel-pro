import mongoose from 'mongoose';
import { User } from '../modules/user/user.model';

const buildUserIdFilter = (userId: string): Record<string, unknown> => {
  const ids: unknown[] = [userId];

  if (mongoose.isValidObjectId(userId)) {
    ids.push(new mongoose.Types.ObjectId(userId));
  }

  return { userId: { $in: ids } };
};

/**
 * Deletes every Better Auth session for a user so status changes take effect immediately.
 *
 * Better Auth may persist userId as either a string or an ObjectId depending on the
 * adapter path, so both representations are removed.
 */
export const deleteUserSessions = async (userId: string): Promise<void> => {
  const db = mongoose.connection.db;
  if (!db) {
    return;
  }

  await db.collection('sessions').deleteMany(buildUserIdFilter(userId));
};

/**
 * Best-effort cleanup used only when operator provisioning fails after Better Auth
 * has already created the user. Normal account creation always goes through Better Auth.
 */
export const deleteAuthUserRecords = async (userId: string): Promise<void> => {
  const db = mongoose.connection.db;
  if (!db) {
    return;
  }

  const userIdFilter = buildUserIdFilter(userId);

  await Promise.all([
    db.collection('sessions').deleteMany(userIdFilter),
    db.collection('accounts').deleteMany(userIdFilter),
    mongoose.isValidObjectId(userId)
      ? User.deleteOne({ _id: new mongoose.Types.ObjectId(userId) })
      : Promise.resolve(),
  ]);
};
