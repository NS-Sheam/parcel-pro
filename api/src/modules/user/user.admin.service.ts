import { ERROR_CODES } from '../../constants/errorCodes';
import { USER_ROLES, USER_STATUSES } from '../../constants/roles';
import { AppError } from '../../utils/AppError';
import { buildPagination, searchRegex, skipFor } from '../../utils/pagination';
import { deleteUserSessions } from '../../utils/sessionCleanup';
import { recordAudit } from '../audit/audit.service';
import '../branch/branch.model';
import { AuditContext, OperatorService } from '../operator/operator.service';
import { User } from './user.model';
import type { ListUsersQuery, UpdateUserStatusInput } from './user.admin.validation';

const SAFE_FIELDS =
  'name email phone role status branchId branchAssignedAt lastLoginAt suspendedAt deactivatedAt statusReason createdAt';

const findUsers = (filter: Record<string, unknown>) =>
  User.find(filter).select(SAFE_FIELDS).populate('branchId', 'name branchCode district');

const toView = (user: Awaited<ReturnType<typeof findUsers>>[number]) => {
  const { branchId, ...rest } = user.toObject();
  return { ...rest, branch: branchId ?? null };
};

const listUsers = async (query: ListUsersQuery) => {
  const filter: Record<string, unknown> = {};
  if (query.role) filter.role = query.role;
  if (query.status) filter.status = query.status;
  if (query.search) {
    const regex = searchRegex(query.search);
    filter.$or = [{ name: regex }, { email: regex }];
  }

  const [users, total] = await Promise.all([
    findUsers(filter).sort({ createdAt: -1, _id: -1 }).skip(skipFor(query)).limit(query.limit),
    User.countDocuments(filter),
  ]);

  return { data: users.map(toView), pagination: buildPagination(query, total) };
};

const getUser = async (userId: string) => {
  const [user] = await findUsers({ _id: userId });
  if (!user) {
    throw new AppError(404, 'User not found', ERROR_CODES.NOT_FOUND);
  }
  return toView(user);
};

const countActiveAdmins = () => User.countDocuments({ role: USER_ROLES.ADMIN, status: USER_STATUSES.ACTIVE });

const updateStatus = async (userId: string, input: UpdateUserStatusInput, audit: AuditContext) => {
  if (userId === audit.actorUserId) {
    throw new AppError(403, 'You cannot change the status of your own account', ERROR_CODES.FORBIDDEN);
  }

  const user = await User.findById(userId).select('role status');
  if (!user) {
    throw new AppError(404, 'User not found', ERROR_CODES.NOT_FOUND);
  }

  if (user.status === input.status) {
    throw new AppError(409, `This account is already ${input.status.toLowerCase()}`, ERROR_CODES.DOMAIN_RULE_VIOLATION);
  }

  // Operators keep their existing rules (an active branch is needed to reactivate).
  if (user.role === USER_ROLES.OPERATOR) {
    await OperatorService.updateOperatorStatus(userId, input, audit);
    return getUser(userId);
  }

  const now = new Date();
  const previousStatus = user.status;

  await User.updateOne(
    { _id: userId },
    {
      $set: {
        status: input.status,
        statusReason: input.reason || null,
        suspendedAt: input.status === USER_STATUSES.SUSPENDED ? now : null,
        deactivatedAt: input.status === USER_STATUSES.DEACTIVATED ? now : null,
      },
    }
  );

  // BR-ACC-13. Checked after writing, so two Admins disabling each other at once both fail safe.
  if (user.role === USER_ROLES.ADMIN && (await countActiveAdmins()) === 0) {
    await User.updateOne({ _id: userId }, { $set: { status: previousStatus, suspendedAt: null, deactivatedAt: null } });
    throw new AppError(409, 'The last active Admin cannot be disabled', ERROR_CODES.LAST_ACTIVE_ADMIN);
  }

  if (input.status !== USER_STATUSES.ACTIVE) {
    await deleteUserSessions(userId);
  }

  await recordAudit({
    actorUserId: audit.actorUserId,
    actorRole: USER_ROLES.ADMIN,
    action: `USER_STATUS_${input.status}`,
    targetType: 'USER',
    targetId: userId,
    before: { status: previousStatus },
    after: { status: input.status },
    reason: input.reason ?? null,
    requestId: audit.requestId,
    ipAddress: audit.ipAddress,
    userAgent: audit.userAgent,
  });

  return getUser(userId);
};

export const AdminUserService = { listUsers, getUser, updateStatus };
