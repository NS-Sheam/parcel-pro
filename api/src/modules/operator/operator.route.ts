import { Router } from 'express';
import { USER_ROLES } from '../../constants/roles';
import { authenticate } from '../../middlewares/authenticate';
import { authorizeRoles } from '../../middlewares/authorizeRoles';
import { validateRequest } from '../../middlewares/validateRequest';
import { zodValidator } from '../../middlewares/validateZod';
import { OperatorController } from './operator.controller';
import {
  createOperatorSchema,
  listOperatorsQuerySchema,
  operatorIdParamsSchema,
  updateOperatorSchema,
  updateOperatorStatusSchema,
} from './operator.validation';

const router = Router();

router.use(authenticate, authorizeRoles(USER_ROLES.ADMIN));

router.get(
  '/',
  validateRequest({ query: zodValidator(listOperatorsQuerySchema) }),
  OperatorController.listOperators
);

router.post(
  '/',
  validateRequest({ body: zodValidator(createOperatorSchema) }),
  OperatorController.createOperator
);

router.get(
  '/:id',
  validateRequest({ params: zodValidator(operatorIdParamsSchema) }),
  OperatorController.getOperator
);

router.patch(
  '/:id',
  validateRequest({
    params: zodValidator(operatorIdParamsSchema),
    body: zodValidator(updateOperatorSchema),
  }),
  OperatorController.updateOperator
);

router.patch(
  '/:id/status',
  validateRequest({
    params: zodValidator(operatorIdParamsSchema),
    body: zodValidator(updateOperatorStatusSchema),
  }),
  OperatorController.updateOperatorStatus
);

export const OperatorRoutes = router;
