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
  parcels: {
    total: number;
    byStatus: Record<ParcelStatus, number>;
    recentParcels: OperatorParcelSummary[];
    recentActivity: Array<{
      _id: string;
      parcelId: string;
      trackingId: string;
      status: ParcelStatus;
      at: string;
    }>;
  };
}

export type ParcelStatus =
  | "BOOKED"
  | "RECEIVED_AT_ORIGIN"
  | "IN_TRANSIT"
  | "RECEIVED_AT_DESTINATION"
  | "OUT_FOR_DELIVERY"
  | "DELIVERY_FAILED"
  | "DELIVERED"
  | "RETURN_TO_SENDER"
  | "CANCELLED";

export type ParcelPaymentMethod = "PREPAID" | "COD";

export type ParcelPaymentStatus =
  | "PENDING"
  | "PAID"
  | "FAILED"
  | "REFUNDED"
  | "NOT_REQUIRED";

export interface ParcelBranchRef {
  _id: string;
  name: string;
  branchCode: string;
  district?: string;
}

export interface ParcelCustomerRef {
  _id: string;
  name: string;
  email: string;
  phone?: string;
}

export interface CustomerParcel {
  _id: string;
  trackingId: string;
  customer: ParcelCustomerRef | string;
  originBranch: ParcelBranchRef;
  destinationBranch: ParcelBranchRef;
  currentBranch?: ParcelBranchRef | null;
  recipient: {
    name: string;
    phone: string;
    address: string;
    district: string;
    area?: string;
  };
  description: string;
  weight: number;
  dimensions?: {
    length?: number;
    width?: number;
    height?: number;
  };
  paymentMethod: ParcelPaymentMethod;
  paymentStatus: ParcelPaymentStatus;
  codAmount: number;
  price: {
    deliveryCharge: number;
    codCharge: number;
    discount: number;
    total: number;
  };
  status: ParcelStatus;
  deliveryAttempts: number;
  lastDeliveryFailureReason?: string;
  deliveryConfirmation?: {
    receiverName?: string;
    confirmedAt?: string;
  };
  cancellation?: {
    cancelledBy?: string;
    reason?: string;
    cancelledAt?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface CustomerParcelsResponse {
  parcels: CustomerParcel[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export type PaymentAttemptStatus =
  | "INITIATED"
  | "PENDING"
  | "SUCCESS"
  | "FAILED"
  | "CANCELLED"
  | "EXPIRED";

export interface PaymentView {
  payment: {
    _id: string;
    status: PaymentAttemptStatus;
    provider: "STRIPE" | "SSLCOMMERZ";
    amountPoisha: number;
    currency: "BDT";
    transactionId: string | null;
    initiatedAt: string;
    completedAt: string | null;
    needsReview: boolean;
  };
  parcel: Pick<
    CustomerParcel,
    | "_id"
    | "trackingId"
    | "status"
    | "paymentStatus"
    | "paymentMethod"
    | "originBranch"
    | "destinationBranch"
    | "description"
    | "weight"
    | "price"
    | "createdAt"
  > & { recipient: { name: string; district: string } };
}

export interface TrackingBranch {
  name: string;
  district: string;
}

export interface TrackingEvent {
  status: ParcelStatus;
  at: string;
  location: TrackingBranch | null;
  note?: string;
}

export interface TrackingResult {
  trackingId: string;
  status: ParcelStatus;
  originBranch: TrackingBranch | null;
  destinationBranch: TrackingBranch | null;
  currentBranch: TrackingBranch | null;
  bookedAt: string;
  updatedAt: string;
  history: TrackingEvent[];
  /** Present only for the customer who booked the parcel. */
  private?: {
    parcelId: string;
    recipient: CustomerParcel["recipient"];
    description: string;
    weight: number;
    paymentMethod: ParcelPaymentMethod;
    paymentStatus: ParcelPaymentStatus;
    totalCharge: number;
    deliveryAttempts: number;
    receiverName: string | null;
  };
}

export interface OperatorParcelSummary {
  _id: string;
  trackingId: string;
  status: ParcelStatus;
  paymentMethod: ParcelPaymentMethod;
  paymentStatus: ParcelPaymentStatus;
  originBranch: ParcelBranchRef;
  destinationBranch: ParcelBranchRef;
  recipient: { name: string; district: string };
  createdAt: string;
  updatedAt: string;
}

export interface OperatorParcelsResponse {
  parcels: OperatorParcelSummary[];
  pagination: CustomerParcelsResponse["pagination"];
}

export interface OperatorParcelDetail {
  parcel: Omit<CustomerParcel, "price" | "customer"> & {
    customer: { _id: string; name: string; phone?: string } | null;
  };
  isOriginBranch: boolean;
  isDestinationBranch: boolean;
  /** Status changes this operator may make now, decided by the server. */
  actions: ParcelStatus[];
  blockedReason: string | null;
  history: TrackingEvent[];
}
