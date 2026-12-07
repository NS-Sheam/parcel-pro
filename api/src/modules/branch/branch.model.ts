import mongoose, { Schema } from 'mongoose';
import { IBranch } from './branch.interface';

const branchSchema = new Schema<IBranch>(
  {
    branchCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      minlength: 2,
      maxlength: 20,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    address: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 250,
    },
    district: {
      type: String,
      required: true,
      trim: true,
    },
    area: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    isActive: {
      type: Boolean,
      required: true,
      default: true,
    },
    deactivatedAt: {
      type: Date,
      default: null,
    },
    deactivatedByUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    collection: 'branches',
    timestamps: true,
  }
);

branchSchema.index({ district: 1, isActive: 1 });
branchSchema.index({ isActive: 1, name: 1 });
branchSchema.index({ createdAt: -1 });

export const Branch = mongoose.model<IBranch>('Branch', branchSchema);
