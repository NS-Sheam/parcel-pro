import { Router } from 'express';
import { BranchRoutes } from '../modules/branch/branch.route';

const router = Router();
const moduleRoutes = [
  {
    path: '/branches',
    route: BranchRoutes,
  },
];

// router.use('/branches', BranchRoutes)
// router.use('/branches', BranchRoutes)
// router.use('/branches', BranchRoutes)
// router.use('/branches', BranchRoutes)
// router.use('/branches', BranchRoutes)
// router.use('/branches', BranchRoutes)
moduleRoutes.forEach((route) => {
  router.use(route.path, route.route);
});

export default router;
