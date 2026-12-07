import { Router } from 'express';
import { USER_ROLES } from '../../constants/roles';
import { authenticate } from '../../middlewares/authenticate';
import { authorizeRoles } from '../../middlewares/authorizeRoles';
import { DashboardController } from './dashboard.controller';

const router = Router();

router.use(authenticate);

router.get(
  '/admin',
  authorizeRoles(USER_ROLES.ADMIN),
  DashboardController.getAdminDashboard
);

router.get(
  '/operator',
  authorizeRoles(USER_ROLES.OPERATOR),
  DashboardController.getOperatorDashboard
);

export const DashboardRoutes = router;
