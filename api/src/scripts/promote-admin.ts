import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../config/db';
import { USER_ROLES, USER_STATUSES } from '../constants/roles';
import { User } from '../modules/user/user.model';

/**
 * Operational bootstrap helper: promotes an existing, registered user to ADMIN.
 *
 * This is intentionally a CLI script rather than an API route. Public and staff
 * account creation never accept the ADMIN role.
 */
const run = async (): Promise<void> => {
  const email = process.argv[2]?.trim().toLowerCase();

  if (!email) {
    console.error('Usage: npm run promote-admin -- <registered-email>');
    process.exit(1);
  }

  await connectDB();

  try {
    const user = await User.findOne({ email });

    if (!user) {
      console.error(`No registered user found for ${email}. Register the account first.`);
      process.exitCode = 1;
      return;
    }

    user.role = USER_ROLES.ADMIN;
    user.status = USER_STATUSES.ACTIVE;
    user.branchId = null;
    user.branchAssignedAt = null;
    user.suspendedAt = null;
    user.deactivatedAt = null;
    user.statusReason = null;
    await user.save();

    console.log(`Promoted ${email} to ADMIN.`);
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await disconnectDB();
    }
  }
};

void run().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unknown error';
  console.error('Failed to promote user:', message);
  process.exit(1);
});
