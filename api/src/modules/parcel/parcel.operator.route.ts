import { Request, Router } from 'express';
import { ERROR_CODES } from '../../constants/errorCodes';
import { USER_ROLES } from '../../constants/roles';
import { authenticate } from '../../middlewares/authenticate';
import { authorizeRoles } from '../../middlewares/authorizeRoles';
import { validateRequest } from '../../middlewares/validateRequest';
import { zodValidator } from '../../middlewares/validateZod';
import { AppError } from '../../utils/AppError';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { sendPaginated } from '../../utils/pagination';
import { OperatorParcelService } from './parcel.operator.service';
import {
  ListOperatorParcelsQuery,
  listOperatorParcelsSchema,
  OperatorStatusInput,
  operatorStatusSchema,
} from './parcel.operator.validation';
import { parcelIdParamSchema } from './parcel.validation';

const getBranchId = (req: Request): string => {
  if (!req.user?.branchId) {
    throw new AppError(403, 'Operator account has no assigned branch', ERROR_CODES.FORBIDDEN);
  }
  return req.user.branchId;
};

const router = Router();

router.use(authenticate, authorizeRoles(USER_ROLES.OPERATOR));

router.get(
  '/',
  validateRequest({ query: zodValidator(listOperatorParcelsSchema) }),
  catchAsync(async (req, res) => {
    const data = await OperatorParcelService.listParcels(
      getBranchId(req),
      req.validated?.query as ListOperatorParcelsQuery
    );
    sendPaginated(res, 'Branch parcels retrieved successfully', data);
  })
);

router.get(
  '/:id',
  validateRequest({ params: zodValidator(parcelIdParamSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await OperatorParcelService.getParcel(id, getBranchId(req));
    sendResponse(res, { statusCode: 200, message: 'Parcel retrieved successfully', data });
  })
);

router.patch(
  '/:id/status',
  validateRequest({
    params: zodValidator(parcelIdParamSchema),
    body: zodValidator(operatorStatusSchema),
  }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await OperatorParcelService.updateStatus(
      id,
      getBranchId(req),
      req.validated?.body as OperatorStatusInput,
      {
        actorUserId: req.user!.id,
        actorRole: req.user!.role,
        requestId: req.requestId,
        ipAddress: req.ip,
        userAgent: req.header('user-agent') ?? undefined,
      }
    );
    sendResponse(res, { statusCode: 200, message: 'Parcel status updated successfully', data });
  })
);

export const OperatorParcelRoutes = router;
