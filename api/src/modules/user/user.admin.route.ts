import { Router } from 'express';
import { USER_ROLES } from '../../constants/roles';
import { authenticate } from '../../middlewares/authenticate';
import { authorizeRoles } from '../../middlewares/authorizeRoles';
import { validateRequest } from '../../middlewares/validateRequest';
import { zodValidator } from '../../middlewares/validateZod';
import { catchAsync } from '../../utils/catchAsync';
import { sendPaginated } from '../../utils/pagination';
import { sendResponse } from '../../utils/sendResponse';
import { AdminUserService } from './user.admin.service';
import {
  ListUsersQuery,
  listUsersQuerySchema,
  UpdateUserStatusInput,
  updateUserStatusSchema,
  userIdParamSchema,
} from './user.admin.validation';

const router = Router();

router.use(authenticate, authorizeRoles(USER_ROLES.ADMIN));

router.get(
  '/',
  validateRequest({ query: zodValidator(listUsersQuerySchema) }),
  catchAsync(async (req, res) => {
    const result = await AdminUserService.listUsers(req.validated?.query as ListUsersQuery);
    sendPaginated(res, 'Users retrieved successfully', result);
  })
);

router.get(
  '/:id',
  validateRequest({ params: zodValidator(userIdParamSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await AdminUserService.getUser(id);
    sendResponse(res, { statusCode: 200, message: 'User retrieved successfully', data });
  })
);

router.patch(
  '/:id/status',
  validateRequest({
    params: zodValidator(userIdParamSchema),
    body: zodValidator(updateUserStatusSchema),
  }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await AdminUserService.updateStatus(id, req.validated?.body as UpdateUserStatusInput, {
      actorUserId: req.user!.id,
      requestId: req.requestId,
      ipAddress: req.ip,
      userAgent: req.header('user-agent') ?? undefined,
    });
    sendResponse(res, { statusCode: 200, message: 'Account status updated successfully', data });
  })
);

export const AdminUserRoutes = router;
