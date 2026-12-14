import { ERROR_CODES } from '../../constants/errorCodes';
import { USER_ROLES, USER_STATUSES } from '../../constants/roles';
import { AppError } from '../../utils/AppError';
import { recordAudit } from '../audit/audit.service';
import { User } from '../user/user.model';
import { IBranch } from './branch.interface';
import { Branch } from './branch.model';
import { CreateBranchInput, ListAdminBranchesQuery, ListBranchesQuery } from './branch.validation';
import { buildPagination, searchRegex, skipFor } from '../../utils/pagination';

export interface BranchAuditContext {
  actorUserId: string;
  requestId?: string;
  ipAddress?: string;
  userAgent?: string;
}

const escapeRegex = (value: string): string => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

const getAllBranches = async (query: ListBranchesQuery = {}) => {
  const filter: Record<string, unknown> = { isActive: { $ne: false } };

  if (query.district) {
    filter.district = new RegExp(`^${escapeRegex(query.district)}$`, 'i');
  }

  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ name: regex }, { branchCode: regex }, { area: regex }];
  }

  const branches = await Branch.find(filter).sort({ name: 1 }).lean();

  return {
    data: branches,
  };
};

export interface AdminBranchResponse extends IBranch {
  operatorCount: number;
  isActive: boolean;
}

const withOperatorCounts = async <T extends { _id: unknown; isActive?: boolean }>(branches: T[]) => {
  const operatorCounts = await User.aggregate<{ _id: unknown; count: number }>([
    {
      $match: {
        role: USER_ROLES.OPERATOR,
        status: USER_STATUSES.ACTIVE,
        branchId: { $in: branches.map((branch) => branch._id) },
      },
    },
    { $group: { _id: '$branchId', count: { $sum: 1 } } },
  ]);

  const countMap = new Map(operatorCounts.map((row) => [String(row._id), row.count]));

  return branches.map((branch) => ({
    ...branch,
    isActive: branch.isActive !== false,
    operatorCount: countMap.get(String(branch._id)) ?? 0,
  }));
};

/** Every branch, for selection lists. */
const getAdminBranches = async (): Promise<AdminBranchResponse[]> =>
  withOperatorCounts(await Branch.find().sort({ name: 1 }).lean());

const listAdminBranches = async (query: ListAdminBranchesQuery) => {
  const regex = query.search ? searchRegex(query.search) : null;
  const filter = regex ? { $or: [{ name: regex }, { branchCode: regex }, { district: regex }, { area: regex }] } : {};

  const [branches, total, active] = await Promise.all([
    Branch.find(filter).sort({ name: 1, _id: 1 }).skip(skipFor(query)).limit(query.limit).lean(),
    Branch.countDocuments(filter),
    Branch.countDocuments({ isActive: { $ne: false } }),
  ]);

  return {
    data: await withOperatorCounts(branches),
    pagination: buildPagination(query, total),
    summary: { active },
  };
};

const createBranch = async (payload: CreateBranchInput, audit: BranchAuditContext): Promise<IBranch> => {
  const existingBranch = await Branch.findOne({ branchCode: payload.branchCode }).select('_id').lean();

  if (existingBranch) {
    throw new AppError(409, `Branch with code ${payload.branchCode} already exists`, ERROR_CODES.DUPLICATE_RESOURCE);
  }

  const branch = await Branch.create({
    ...payload,
    isActive: true,
    deactivatedAt: null,
    deactivatedByUserId: null,
  });

  await recordAudit({
    actorUserId: audit.actorUserId,
    actorRole: USER_ROLES.ADMIN,
    action: 'BRANCH_CREATED',
    targetType: 'BRANCH',
    targetId: branch._id.toString(),
    after: {
      branchCode: branch.branchCode,
      name: branch.name,
      district: branch.district,
    },
    requestId: audit.requestId,
    ipAddress: audit.ipAddress,
    userAgent: audit.userAgent,
  });

  return branch.toObject();
};

const getBranchById = async (id: string): Promise<IBranch> => {
  const branch = await Branch.findOne({ _id: id, isActive: { $ne: false } }).lean();

  if (!branch) {
    throw new AppError(404, 'Branch not found', ERROR_CODES.NOT_FOUND);
  }

  return branch;
};

export const BranchService = {
  getAllBranches,
  getAdminBranches,
  listAdminBranches,
  createBranch,
  getBranchById,
};
