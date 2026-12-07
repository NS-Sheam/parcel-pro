import type { AppRole, AppUserStatus } from "./roles";

export interface BranchSummary {
  _id: string;
  branchCode: string;
  name: string;
  district: string;
  area?: string;
  isActive: boolean;
}

export interface AdminBranch {
  _id: string;
  branchCode: string;
  name: string;
  address: string;
  district: string;
  area: string;
  phone: string;
  isActive: boolean;
  operatorCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Operator {
  _id: string;
  name: string;
  email: string;
  phone: string | null;
  image: string | null;
  role: "OPERATOR";
  status: AppUserStatus;
  branch: BranchSummary | null;
  branchAssignedAt: string | null;
  lastLoginAt: string | null;
  suspendedAt: string | null;
  deactivatedAt: string | null;
  statusReason: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface AuthMe {
  _id: string;
  name: string;
  email: string;
  phone: string | null;
  image: string | null;
  role: AppRole;
  status: AppUserStatus;
  branch: {
    _id: string;
    branchCode: string;
    name: string;
    district: string;
  } | null;
  lastLoginAt: string | null;
}

export interface AdminDashboard {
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
  recentOperators: Operator[];
}

export interface OperatorDashboard {
  operator: {
    _id: string;
    name: string;
    email: string;
    phone: string | null;
    lastLoginAt: string | null;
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
}
