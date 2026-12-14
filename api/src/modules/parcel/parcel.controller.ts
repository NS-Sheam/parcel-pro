import { Request, Response } from 'express';
import { ERROR_CODES } from '../../constants/errorCodes';
import { USER_ROLES } from '../../constants/roles';
import { AppError } from '../../utils/AppError';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { ParcelService, ParcelAuditContext } from './parcel.service';
import { ParcelTrackingService } from './parcel.tracking.service';
import {
  CreateParcelInput,
  ListParcelsQuery,
  UpdateParcelStatusInput,
  UpdateParcelPaymentStatusInput,
} from './parcel.validation';

const getAuditContext = (req: Request): ParcelAuditContext => {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', ERROR_CODES.AUTH_UNAUTHORIZED);
  }

  return {
    actorUserId: req.user.id,
    actorRole: req.user.role,
    requestId: req.requestId,
    ipAddress: req.ip,
    userAgent: req.header('user-agent') ?? undefined,
  };
};

const createParcel = catchAsync(async (req: Request, res: Response): Promise<void> => {
  //   console.log('Payload received in createParcel:', req.validated?.body);

  const audit = getAuditContext(req);
  const payload = (req.validated?.body ?? {}) as CreateParcelInput;

  const result = await ParcelService.createParcel(payload, audit, req.user?.id as string);

  sendResponse(res, {
    statusCode: 201,
    message: 'Parcel created successfully',
    data: result,
  });
});

const listParcels = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const query = (req.validated?.query ?? {}) as ListParcelsQuery;

  const result = await ParcelService.listParcels(query);

  sendResponse(res, {
    statusCode: 200,
    message: 'Parcels retrieved successfully',
    data: result,
  });
});

const getParcelById = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params as { id: string };
  const audit = getAuditContext(req);
  const customerId = audit.actorRole === USER_ROLES.CUSTOMER ? audit.actorUserId : undefined;

  const result = await ParcelService.getParcelById(id, customerId);

  sendResponse(res, {
    statusCode: 200,
    message: 'Parcel retrieved successfully',
    data: result,
  });
});

const getParcelByTrackingId = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const { trackingId } = req.validated?.params as { trackingId: string };

  const result = await ParcelTrackingService.getPublicTracking(trackingId);

  sendResponse(res, {
    statusCode: 200,
    message: 'Parcel tracking information retrieved successfully',
    data: result,
  });
});

const getMyParcelTracking = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const audit = getAuditContext(req);
  const { trackingId } = req.validated?.params as { trackingId: string };

  const result = await ParcelTrackingService.getOwnerTracking(trackingId, audit.actorUserId);

  sendResponse(res, {
    statusCode: 200,
    message: 'Parcel tracking information retrieved successfully',
    data: result,
  });
});

const getMyParcels = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const audit = getAuditContext(req);
  const query = (req.validated?.query ?? {}) as ListParcelsQuery;

  const result = await ParcelService.getCustomerParcels(audit.actorUserId, query);

  sendResponse(res, {
    statusCode: 200,
    message: 'Your parcels retrieved successfully',
    data: result,
  });
});

const getParcelsByBranch = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const { branchId } = req.params as { branchId: string };
  const query = (req.validated?.query ?? {}) as ListParcelsQuery;

  const result = await ParcelService.getParcelsByBranch(branchId, query);

  sendResponse(res, {
    statusCode: 200,
    message: 'Branch parcels retrieved successfully',
    data: result,
  });
});

const updateParcelStatus = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const audit = getAuditContext(req);
  const { id } = req.params as { id: string };

  const payload = (req.validated?.body ?? {}) as UpdateParcelStatusInput;

  const result = await ParcelService.updateParcelStatus(id, payload.status, audit, {
    reason: payload.reason,
    currentBranch: payload.currentBranch,
    receiverName: payload.receiverName,
  });

  sendResponse(res, {
    statusCode: 200,
    message: 'Parcel status updated successfully',
    data: result,
  });
});

const updatePaymentStatus = catchAsync(async (req: Request, res: Response): Promise<void> => {
  const audit = getAuditContext(req);
  const { id } = req.params as { id: string };

  const payload = (req.validated?.body ?? {}) as UpdateParcelPaymentStatusInput;

  const result = await ParcelService.updatePaymentStatus(id, payload.paymentStatus, audit);

  sendResponse(res, {
    statusCode: 200,
    message: 'Parcel payment status updated successfully',
    data: result,
  });
});

export const ParcelController = {
  createParcel,
  listParcels,
  getParcelById,
  getParcelByTrackingId,
  getMyParcels,
  getMyParcelTracking,
  getParcelsByBranch,
  updateParcelStatus,
  updatePaymentStatus,
};
