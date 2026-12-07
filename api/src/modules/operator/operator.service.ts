import { Types } from 'mongoose';
import { ERROR_CODES } from '../../constants/errorCodes';
import { USER_ROLES, USER_STATUSES, UserStatus } from '../../constants/roles';
import { AppError } from '../../utils/AppError';
import { deleteAuthUserRecords, deleteUserSessions } from '../../utils/sessionCleanup';
import { Branch } from '../branch/branch.model';
import { User } from '../user/user.model';
import { recordAudit } from '../audit/audit.service';
import {
  OperatorListResult,
  OperatorPaginationMeta,
  OperatorResponse,
} from './operator.interface';
import {
  CreateOperatorInput,
  ListOperatorsQuery,
  UpdateOperatorInput,
  UpdateOperatorStatusInput,
} from './operator.validation';
import { createAuthUser } from '../../services/auth-internal.service';

interface LeanBranch {
  _id: Types.ObjectId;
  branchCode: string;
  name: string;
  district: string;
  area: string;
  isActive?: boolean;
}

interface LeanUser {
  _id: Types.ObjectId;
  name: string;
  email: string;
  phone?: string | null;
  image?: string | null;
  role: string;
  status: UserStatus;
  branchId?: Types.ObjectId | null;
  branchAssignedAt?: Date | null;
  lastLoginAt?: Date | null;
  suspendedAt?: Date | null;
  deactivatedAt?: Date | null;
  statusReason?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface AuditContext {
  actorUserId: string;
  requestId?: string;
  ipAddress?: string;
  userAgent?: string;
}

const escapeRegex = (value: string): string => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

const branchSummary = (branch?: LeanBranch | null): OperatorResponse['branch'] => {
  if (!branch) {
    return null;
  }
  return {
    _id: branch._id.toString(),
    branchCode: branch.branchCode,
    name: branch.name,
    district: branch.district,
    area: branch.area,
    isActive: branch.isActive !== false,
  };
};

const toOperatorResponse = (
  user: LeanUser,
  branch?: LeanBranch | null
): OperatorResponse => {
  return {
    _id: user._id.toString(),
    name: user.name,
    email: user.email,
    phone: user.phone ?? null,
    image: user.image ?? null,
    role: 'OPERATOR',
    status: user.status,
    branch: branchSummary(branch),
    branchAssignedAt: user.branchAssignedAt ?? null,
    lastLoginAt: user.lastLoginAt ?? null,
    suspendedAt: user.suspendedAt ?? null,
    deactivatedAt: user.deactivatedAt ?? null,
    statusReason: user.statusReason ?? null,
    createdAt: user.createdAt ?? null,
    updatedAt: user.updatedAt ?? null,
  };
};

const loadBranchesForUsers = async (users: LeanUser[]): Promise<Map<string, LeanBranch>> => {
  const branchIds = [
    ...new Set(
      users
        .map((user) => user.branchId?.toString())
        .filter((id): id is string => typeof id === 'string')
    ),
  ];

  if (branchIds.length === 0) {
    return new Map();
  }

  const branches = (await Branch.find({ _id: { $in: branchIds } }).lean()) as unknown as LeanBranch[];
  return new Map(branches.map((branch) => [branch._id.toString(), branch]));
};

const findOperatorOrThrow = async (operatorId: string): Promise<LeanUser> => {
  const operator = (await User.findOne({
    _id: operatorId,
    role: USER_ROLES.OPERATOR,
  }).lean()) as unknown as LeanUser | null;

  if (!operator) {
    throw new AppError(404, 'Operator not found', ERROR_CODES.NOT_FOUND);
  }

  return operator;
};

const findActiveBranchOrThrow = async (branchId: string): Promise<LeanBranch> => {
  const branch = (await Branch.findById(branchId).lean()) as unknown as LeanBranch | null;

  if (!branch) {
    throw new AppError(404, 'Branch not found', ERROR_CODES.NOT_FOUND);
  }

  if (branch.isActive === false) {
    throw new AppError(
      409,
      'The selected branch is inactive. Choose an active branch.',
      ERROR_CODES.BRANCH_INACTIVE
    );
  }

  return branch;
};

const buildPaginationMeta = (
  page: number,
  limit: number,
  total: number
): OperatorPaginationMeta => {
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1 && totalPages > 0,
  };
};

const buildSort = (sort: ListOperatorsQuery['sort']): Record<string, 1 | -1> => {
  if (sort.startsWith('-')) {
    return { [sort.slice(1)]: -1, _id: -1 };
  }
  return { [sort]: 1, _id: 1 };
};

const listOperators = async (query: ListOperatorsQuery): Promise<OperatorListResult> => {
  const filter: Record<string, unknown> = { role: USER_ROLES.OPERATOR };

  if (query.status) {
    filter.status = query.status;
  }

  if (query.branchId) {
    filter.branchId = new Types.ObjectId(query.branchId);
  }

  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ name: regex }, { email: regex }];
  }

  const skip = (query.page - 1) * query.limit;

  const [users, total] = await Promise.all([
    User.find(filter)
      .sort(buildSort(query.sort))
      .skip(skip)
      .limit(query.limit)
      .lean() as unknown as Promise<LeanUser[]>,
    User.countDocuments(filter),
  ]);

  const branchMap = await loadBranchesForUsers(users);
  const items = users.map((user) =>
    toOperatorResponse(
      user,
      user.branchId ? branchMap.get(user.branchId.toString()) : null
    )
  );

  return {
    items,
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
};

const getOperatorById = async (operatorId: string): Promise<OperatorResponse> => {
  const operator = await findOperatorOrThrow(operatorId);
  const branch = operator.branchId ? await Branch.findById(operator.branchId).lean() : null;
  return toOperatorResponse(operator, branch as unknown as LeanBranch | null);
};

const createOperator = async (
  input: CreateOperatorInput,
  audit: AuditContext
): Promise<OperatorResponse> => {
  const email = input.email.trim().toLowerCase();

  const existingUser = await User.findOne({ email }).select('_id').lean();
  if (existingUser) {
    throw new AppError(409, 'Email is already registered', ERROR_CODES.DUPLICATE_RESOURCE);
  }

  const branch = await findActiveBranchOrThrow(input.branchId);

  const authUser = await createAuthUser({
    name: input.name,
    email,
    password: input.password,
    phone: input.phone,
  });

  let operator: LeanUser | null = null;

  try {
    operator = (await User.findByIdAndUpdate(
      authUser.userId,
      {
        $set: {
          name: input.name,
          email,
          phone: input.phone,
          role: USER_ROLES.OPERATOR,
          status: USER_STATUSES.ACTIVE,
          branchId: branch._id,
          branchAssignedAt: new Date(),
          suspendedAt: null,
          deactivatedAt: null,
          statusReason: null,
        },
      },
      { new: true, runValidators: true }
    ).lean()) as unknown as LeanUser | null;

    if (!operator) {
      throw new AppError(
        500,
        'Operator account was created but the profile could not be loaded',
        ERROR_CODES.INTERNAL_ERROR
      );
    }
  } catch (error) {
    await deleteAuthUserRecords(authUser.userId);
    throw error;
  }

  // Better Auth may auto-create a session during sign-up. Operators must log in
  // with the credentials supplied by the Admin, so those sessions are removed.
  await deleteUserSessions(authUser.userId);

  await recordAudit({
    actorUserId: audit.actorUserId,
    actorRole: USER_ROLES.ADMIN,
    action: 'USER_OPERATOR_CREATED',
    targetType: 'USER',
    targetId: authUser.userId,
    after: {
      email,
      branchId: branch._id.toString(),
      status: USER_STATUSES.ACTIVE,
    },
    requestId: audit.requestId,
    ipAddress: audit.ipAddress,
    userAgent: audit.userAgent,
  });

  return toOperatorResponse(operator, branch);
};

const updateOperator = async (
  operatorId: string,
  input: UpdateOperatorInput,
  audit: AuditContext
): Promise<OperatorResponse> => {
  const operator = await findOperatorOrThrow(operatorId);
  const before = {
    name: operator.name,
    phone: operator.phone ?? null,
    branchId: operator.branchId?.toString() ?? null,
  };

  let branch: LeanBranch | null = null;
  let branchChanged = false;

  if (input.branchId !== undefined) {
    branch = await findActiveBranchOrThrow(input.branchId);
    const currentBranchId = operator.branchId?.toString() ?? null;
    branchChanged = currentBranchId !== input.branchId;

    if (branchChanged) {
      operator.branchId = branch._id;
      operator.branchAssignedAt = new Date();
    }
  }

  if (input.name !== undefined) {
    operator.name = input.name;
  }

  if (input.phone !== undefined) {
    operator.phone = input.phone;
  }

  const updated = (await User.findByIdAndUpdate(
    operatorId,
    {
      $set: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(branchChanged && branch
          ? { branchId: branch._id, branchAssignedAt: new Date() }
          : {}),
      },
    },
    { new: true, runValidators: true }
  ).lean()) as unknown as LeanUser | null;

  if (!updated) {
    throw new AppError(404, 'Operator not found', ERROR_CODES.NOT_FOUND);
  }

  const resolvedBranch =
    branch ??
    (updated.branchId
      ? ((await Branch.findById(updated.branchId).lean()) as unknown as LeanBranch | null)
      : null);

  await recordAudit({
    actorUserId: audit.actorUserId,
    actorRole: USER_ROLES.ADMIN,
    action: branchChanged ? 'USER_OPERATOR_BRANCH_CHANGED' : 'USER_OPERATOR_UPDATED',
    targetType: 'USER',
    targetId: operatorId,
    before,
    after: {
      name: updated.name,
      phone: updated.phone ?? null,
      branchId: updated.branchId?.toString() ?? null,
    },
    reason: input.reason ?? null,
    requestId: audit.requestId,
    ipAddress: audit.ipAddress,
    userAgent: audit.userAgent,
  });

  return toOperatorResponse(updated, resolvedBranch);
};

const updateOperatorStatus = async (
  operatorId: string,
  input: UpdateOperatorStatusInput,
  audit: AuditContext
): Promise<OperatorResponse> => {
  const operator = await findOperatorOrThrow(operatorId);
  const previousStatus = operator.status;

  if (input.status === USER_STATUSES.ACTIVE) {
    if (!operator.branchId) {
      throw new AppError(
        422,
        'Assign an active branch before reactivating this operator',
        ERROR_CODES.DOMAIN_RULE_VIOLATION
      );
    }
    await findActiveBranchOrThrow(operator.branchId.toString());
  }

  const now = new Date();
  const update: Record<string, unknown> = {
    status: input.status,
    statusReason: input.reason?.trim() || null,
    suspendedAt: input.status === USER_STATUSES.SUSPENDED ? now : null,
    deactivatedAt: input.status === USER_STATUSES.DEACTIVATED ? now : null,
  };

  const updated = (await User.findByIdAndUpdate(operatorId, { $set: update }, {
    new: true,
    runValidators: true,
  }).lean()) as unknown as LeanUser | null;

  if (!updated) {
    throw new AppError(404, 'Operator not found', ERROR_CODES.NOT_FOUND);
  }

  if (input.status !== USER_STATUSES.ACTIVE) {
    await deleteUserSessions(operatorId);
  }

  const action =
    input.status === USER_STATUSES.ACTIVE
      ? 'USER_OPERATOR_REACTIVATED'
      : input.status === USER_STATUSES.SUSPENDED
        ? 'USER_OPERATOR_SUSPENDED'
        : 'USER_OPERATOR_DEACTIVATED';

  await recordAudit({
    actorUserId: audit.actorUserId,
    actorRole: USER_ROLES.ADMIN,
    action,
    targetType: 'USER',
    targetId: operatorId,
    before: { status: previousStatus },
    after: { status: input.status },
    reason: input.reason ?? null,
    requestId: audit.requestId,
    ipAddress: audit.ipAddress,
    userAgent: audit.userAgent,
  });

  const branch = updated.branchId
    ? ((await Branch.findById(updated.branchId).lean()) as unknown as LeanBranch | null)
    : null;

  return toOperatorResponse(updated, branch);
};

const getOperatorStats = async (): Promise<{
  total: number;
  active: number;
  suspended: number;
  deactivated: number;
}> => {
  const grouped = await User.aggregate<{ _id: UserStatus; count: number }>([
    { $match: { role: USER_ROLES.OPERATOR } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);

  const counts = new Map(grouped.map((row) => [row._id, row.count]));
  const active = counts.get(USER_STATUSES.ACTIVE) ?? 0;
  const suspended = counts.get(USER_STATUSES.SUSPENDED) ?? 0;
  const deactivated = counts.get(USER_STATUSES.DEACTIVATED) ?? 0;

  return {
    total: active + suspended + deactivated,
    active,
    suspended,
    deactivated,
  };
};

export const OperatorService = {
  listOperators,
  getOperatorById,
  createOperator,
  updateOperator,
  updateOperatorStatus,
  getOperatorStats,
};
