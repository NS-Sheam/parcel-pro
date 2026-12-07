import { Request, Response } from 'express';
import { ERROR_CODES } from '../../constants/errorCodes';
import { AppError } from '../../utils/AppError';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { DashboardService } from './dashboard.service';

const getAdminDashboard = catchAsync(async (_req: Request, res: Response): Promise<void> => {
  const result = await DashboardService.getAdminDashboard();

  sendResponse(res, {
    statusCode: 200,
    message: 'Admin dashboard retrieved successfully',
    data: result,
  });
});

const getOperatorDashboard = catchAsync(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', ERROR_CODES.AUTH_UNAUTHORIZED);
  }

  const result = await DashboardService.getOperatorDashboard(req.user.id);

  sendResponse(res, {
    statusCode: 200,
    message: 'Operator dashboard retrieved successfully',
    data: result,
  });
});

export const DashboardController = {
  getAdminDashboard,
  getOperatorDashboard,
};
