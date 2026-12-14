import { Router } from 'express';
import { AuthRoutes } from '../modules/auth/auth.route';
import { AdminBranchRoutes } from '../modules/branch/branch.admin.route';
import { BranchRoutes } from '../modules/branch/branch.route';
import { DashboardRoutes } from '../modules/dashboard/dashboard.route';
import { HealthRoutes } from '../modules/health/health.route';
import { OperatorRoutes } from '../modules/operator/operator.route';
import { OperatorParcelRoutes } from '../modules/parcel/parcel.operator.route';
import { ParcelRoutes } from '../modules/parcel/parcel.route';
import { PaymentRoutes } from '../modules/payment/payment.route';

interface ModuleRoute {
  path: string;
  route: Router;
}

const router = Router();

const moduleRoutes: ModuleRoute[] = [
  {
    path: '/health',
    route: HealthRoutes,
  },
  {
    path: '/auth',
    route: AuthRoutes,
  },
  {
    path: '/branches',
    route: BranchRoutes,
  },
  {
    path: '/operator/parcels',
    route: OperatorParcelRoutes,
  },
  {
    path: '/admin/operators',
    route: OperatorRoutes,
  },
  {
    path: '/admin/branches',
    route: AdminBranchRoutes,
  },
  {
    path: '/dashboard',
    route: DashboardRoutes,
  },
  {
    path: '/parcels',
    route: ParcelRoutes,
  },
  {
    path: '/payments',
    route: PaymentRoutes,
  },
];

moduleRoutes.forEach(({ path, route }) => {
  router.use(path, route);
});

export default router;
