import { Router } from 'express';
import { USER_ROLES } from '../../constants/roles';
import { authenticate } from '../../middlewares/authenticate';
import { authorizeRoles } from '../../middlewares/authorizeRoles';
import { validateRequest } from '../../middlewares/validateRequest';
import { zodValidator } from '../../middlewares/validateZod';
import { catchAsync } from '../../utils/catchAsync';
import { sendPaginated } from '../../utils/pagination';
import { sendResponse } from '../../utils/sendResponse';
import { PaymentQueryService } from './payment.query.service';
import { adminPaymentsQuerySchema, PaymentListQuery } from './payment.query.validation';
import { paymentIdParamSchema } from './payment.validation';

const router = Router();

router.use(authenticate, authorizeRoles(USER_ROLES.ADMIN));

router.get(
  '/',
  validateRequest({ query: zodValidator(adminPaymentsQuerySchema) }),
  catchAsync(async (req, res) => {
    const result = await PaymentQueryService.list(req.validated?.query as PaymentListQuery);
    sendPaginated(res, 'Payments retrieved successfully', result);
  })
);

router.get(
  '/:id',
  validateRequest({ params: zodValidator(paymentIdParamSchema) }),
  catchAsync(async (req, res) => {
    const { id } = req.validated?.params as { id: string };
    const data = await PaymentQueryService.getDetail(id);
    sendResponse(res, { statusCode: 200, message: 'Payment retrieved successfully', data });
  })
);

export const AdminPaymentRoutes = router;
