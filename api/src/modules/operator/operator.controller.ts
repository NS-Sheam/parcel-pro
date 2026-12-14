import { Request, Response } from 'express';
import { ERROR_CODES } from '../../constants/errorCodes';
import { AppError } from '../../utils/AppError';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { sendPaginated } from '../../utils/pagination';
import { OperatorService } from './operator.service';
import {
  CreateOperatorInput,
  ListOperatorsQuery,
  OperatorIdParams,
  UpdateOperatorInput,
  UpdateOperatorStatusInput,
} from './operator.validation';

const requireActor = (req: Request): NonNullable<Request['user']> => {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', ERROR_CODES.AUTH_UNAUTHORIZED);
  }
  return req.user;
};

const auditContext = (req: Request) => {
  const actor = requireActor(req);
  return {
    actorUserId: actor.id,
    requestId: req.requestId,
    ipAddress: req.ip,
    userAgent: req.header('user-agent') ?? undefined,
  };
};

const listOperators = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const query = (req.validated?.query ?? {}) as ListOperatorsQuery;
  const result = await OperatorService.listOperators(query);

  sendPaginated(res, 'Operators retrieved successfully', { data: result.items, pagination: result.pagination });
});

const getOperator = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const { id } = (req.validated?.params ?? req.params) as OperatorIdParams;
  const result = await OperatorService.getOperatorById(id);

  sendResponse(res, {
    statusCode: 200,
    message: 'Operator retrieved successfully',
    data: result,
  });
});

const createOperator = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const payload = (req.validated?.body ?? {}) as CreateOperatorInput;
  const result = await OperatorService.createOperator(payload, auditContext(req));

  sendResponse(res, {
    statusCode: 201,
    message: 'Operator created successfully',
    data: result,
  });
});

const updateOperator = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const { id } = (req.validated?.params ?? req.params) as OperatorIdParams;
  const payload = (req.validated?.body ?? {}) as UpdateOperatorInput;
  const result = await OperatorService.updateOperator(id, payload, auditContext(req));

  sendResponse(res, {
    statusCode: 200,
    message: 'Operator updated successfully',
    data: result,
  });
});

const updateOperatorStatus = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const { id } = (req.validated?.params ?? req.params) as OperatorIdParams;
    const payload = (req.validated?.body ?? {}) as UpdateOperatorStatusInput;
    const result = await OperatorService.updateOperatorStatus(id, payload, auditContext(req));

    sendResponse(res, {
      statusCode: 200,
      message: 'Operator status updated successfully',
      data: result,
    });
  }
);

export const OperatorController = {
  listOperators,
  getOperator,
  createOperator,
  updateOperator,
  updateOperatorStatus,
};
