import { Request, Response } from 'express';
import { ERROR_CODES } from '../../constants/errorCodes';
import { AppError } from '../../utils/AppError';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { BranchService } from './branch.service';
import { CreateBranchInput, ListBranchesQuery } from './branch.validation';

const getAllBranches = catchAsync(async (req: Request, res: Response): Promise<void> => {
  console.log('getAllBranches called with query:', req.query);

  const query = (req.validated?.query ?? {}) as ListBranchesQuery;
  const result = await BranchService.getAllBranches(query);

  sendResponse(res, {
    statusCode: 200,
    message: 'Branches retrieved successfully',
    data: result,
  });
});

const getAdminBranches = catchAsync(async (_req: Request, res: Response): Promise<void> => {
  const result = await BranchService.getAdminBranches();

  sendResponse(res, {
    statusCode: 200,
    message: 'Branches retrieved successfully',
    data: result,
  });
});

const createBranch = catchAsync(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', ERROR_CODES.AUTH_UNAUTHORIZED);
  }

  const payload = (req.validated?.body ?? {}) as CreateBranchInput;
  const result = await BranchService.createBranch(payload, {
    actorUserId: req.user.id,
    requestId: req.requestId,
    ipAddress: req.ip,
    userAgent: req.header('user-agent') ?? undefined,
  });

  sendResponse(res, {
    statusCode: 201,
    message: 'Branch created successfully',
    data: result,
  });
});

const getBranchById = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params as { id: string };
  const result = await BranchService.getBranchById(id);

  sendResponse(res, {
    statusCode: 200,
    message: 'Branch retrieved successfully',
    data: result,
  });
});

export const BranchController = {
  getAllBranches,
  getAdminBranches,
  createBranch,
  getBranchById,
};
