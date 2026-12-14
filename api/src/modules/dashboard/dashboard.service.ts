import { ERROR_CODES } from '../../constants/errorCodes';
import { USER_ROLES, USER_STATUSES } from '../../constants/roles';
import { AppError } from '../../utils/AppError';
import { Branch } from '../branch/branch.model';
import { OperatorService } from '../operator/operator.service';
import { OperatorParcelService } from '../parcel/parcel.operator.service';
import { User } from '../user/user.model';

export interface AdminDashboardSummary {
  operators: {
    total: number;
    active: number;
    suspended: number;
    deactivated: number;
  };
  customers: {
    total: number;
  };
  branches: {
    total: number;
    active: number;
    inactive: number;
  };
  recentOperators: Awaited<ReturnType<typeof OperatorService.listOperators>>['items'];
}

export interface OperatorDashboardSummary {
  operator: {
    _id: string;
    name: string;
    email: string;
    phone: string | null;
    lastLoginAt: Date | null;
  };
  branch: {
    _id: string;
    branchCode: string;
    name: string;
    district: string;
    area: string;
    address: string;
    phone: string;
    isActive: boolean;
  } | null;
  team: {
    activeOperators: number;
  };
  parcels: Awaited<ReturnType<typeof OperatorParcelService.getBranchSummary>>;
}

const getAdminDashboard = async (): Promise<AdminDashboardSummary> => {
  const [operatorStats, customerCount, branchTotal, branchActive, recentOperators] = await Promise.all([
    OperatorService.getOperatorStats(),
    User.countDocuments({ role: USER_ROLES.CUSTOMER }),
    Branch.countDocuments(),
    Branch.countDocuments({ isActive: { $ne: false } }),
    OperatorService.listOperators({
      page: 1,
      limit: 5,
      sort: '-createdAt',
    }),
  ]);

  return {
    operators: operatorStats,
    customers: {
      total: customerCount,
    },
    branches: {
      total: branchTotal,
      active: branchActive,
      inactive: Math.max(branchTotal - branchActive, 0),
    },
    recentOperators: recentOperators.items,
  };
};

const getOperatorDashboard = async (userId: string): Promise<OperatorDashboardSummary> => {
  const operator = await User.findOne({
    _id: userId,
    role: USER_ROLES.OPERATOR,
  }).lean();

  if (!operator) {
    throw new AppError(404, 'Operator not found', ERROR_CODES.NOT_FOUND);
  }

  const branch = operator.branchId ? await Branch.findById(operator.branchId).lean() : null;

  if (!branch) {
    throw new AppError(
      404,
      'Your assigned branch could not be found. Contact an administrator.',
      ERROR_CODES.NOT_FOUND
    );
  }

  const [activeOperators, parcels] = await Promise.all([
    User.countDocuments({
      role: USER_ROLES.OPERATOR,
      status: USER_STATUSES.ACTIVE,
      branchId: operator.branchId,
    }),
    OperatorParcelService.getBranchSummary(branch._id.toString()),
  ]);

  return {
    operator: {
      _id: operator._id.toString(),
      name: operator.name,
      email: operator.email,
      phone: operator.phone ?? null,
      lastLoginAt: operator.lastLoginAt ?? null,
    },
    branch: {
      _id: branch._id.toString(),
      branchCode: branch.branchCode,
      name: branch.name,
      district: branch.district,
      area: branch.area,
      address: branch.address,
      phone: branch.phone,
      isActive: branch.isActive !== false,
    },
    team: {
      activeOperators,
    },
    parcels,
  };
};

export const DashboardService = {
  getAdminDashboard,
  getOperatorDashboard,
};
