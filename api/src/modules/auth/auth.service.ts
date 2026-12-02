import { ERROR_CODES } from '../../constants/errorCodes';
import { AppError } from '../../utils/AppError';
import { Branch } from '../branch/branch.model';
import { User } from '../user/user.model';
import { UpdateMeInput } from './auth.validation';

export interface AuthMeResponse {
  _id: string;
  name: string;
  email: string;
  phone: string | null;
  image: string | null;
  role: string;
  status: string;
  branch: {
    _id: string;
    branchCode: string;
    name: string;
    district: string;
  } | null;
  lastLoginAt: Date | null;
}

const getMe = async (userId: string): Promise<AuthMeResponse> => {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError(404, 'User not found', ERROR_CODES.NOT_FOUND);
  }

  let branchSummary: AuthMeResponse['branch'] = null;
  if (user.branchId) {
    const branch = await Branch.findById(user.branchId).select(
      '_id branchCode name district'
    );
    if (branch) {
      branchSummary = {
        _id: branch._id.toString(),
        branchCode: branch.branchCode,
        name: branch.name,
        district: branch.district,
      };
    }
  }

  return {
    _id: user._id.toString(),
    name: user.name,
    email: user.email,
    phone: user.phone ?? null,
    image: user.image ?? null,
    role: user.role,
    status: user.status,
    branch: branchSummary,
    lastLoginAt: user.lastLoginAt ?? null,
  };
};

const updateMe = async (
  userId: string,
  payload: UpdateMeInput
): Promise<AuthMeResponse> => {
  const updated = await User.findByIdAndUpdate(
    userId,
    { $set: payload },
    { new: true, runValidators: true }
  );

  if (!updated) {
    throw new AppError(404, 'User not found', ERROR_CODES.NOT_FOUND);
  }

  return getMe(userId);
};

export const AuthService = {
  getMe,
  updateMe,
};
