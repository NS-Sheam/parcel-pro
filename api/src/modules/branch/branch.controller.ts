import { Request, Response } from 'express';
import { ERROR_CODES } from '../../constants/errorCodes';
import { AppError } from '../../utils/AppError';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { BranchService } from './branch.service';
import { CreateBranchInput, listAdminBranchesQuerySchema, ListBranchesQuery } from './branch.validation';
import { sendPaginated } from '../../utils/pagination';

const getAllBranches = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const query = (req.validated?.query ?? {}) as ListBranchesQuery;
  const result = await BranchService.getAllBranches(query);

  sendResponse(res, {
    statusCode: 200,
    message: 'Branches retrieved successfully',
    data: result,
  });
});

const getAdminBranches = catchAsync(async (req: Request, res: Response): Promise<void> => {
  // With no query string this returns every branch (used by dropdowns).
  if (Object.keys(req.query).length > 0) {
    const query = listAdminBranchesQuerySchema.safeParse(req.query);
    if (!query.success) {
      throw new AppError(400, 'Validation failed', ERROR_CODES.VALIDATION_ERROR);
    }
    sendPaginated(res, 'Branches retrieved successfully', await BranchService.listAdminBranches(query.data));
    return;
  }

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
