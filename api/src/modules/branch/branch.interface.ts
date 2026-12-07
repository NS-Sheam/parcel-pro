import { Types } from 'mongoose';

export interface IBranch {
  _id?: Types.ObjectId;
  branchCode: string;
  name: string;
  address: string;
  district: string;
  area: string;
  phone: string;
  isActive?: boolean;
  deactivatedAt?: Date | null;
  deactivatedByUserId?: Types.ObjectId | null;
  createdAt?: Date;
  updatedAt?: Date;
}
