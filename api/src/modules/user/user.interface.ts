import { Types } from 'mongoose';
import { UserRole, UserStatus } from '../../constants/roles';

export interface IUser {
  _id: Types.ObjectId;
  name: string;
  email: string;
  emailVerified: boolean;
  image?: string | null;
  phone?: string | null;
  role: UserRole;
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
