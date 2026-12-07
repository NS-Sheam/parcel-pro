import { UserStatus } from '../../constants/roles';

export interface OperatorBranchSummary {
  _id: string;
  branchCode: string;
  name: string;
  district: string;
  area: string;
  isActive: boolean;
}

export interface OperatorResponse {
  _id: string;
  name: string;
  email: string;
  phone: string | null;
  image: string | null;
  role: 'OPERATOR';
  status: UserStatus;
  branch: OperatorBranchSummary | null;
  branchAssignedAt: Date | null;
  lastLoginAt: Date | null;
  suspendedAt: Date | null;
  deactivatedAt: Date | null;
  statusReason: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export type OperatorPaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
} & Record<string, unknown>;

export interface OperatorListResult {
  items: OperatorResponse[];
  meta: OperatorPaginationMeta;
}
