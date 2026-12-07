import { Router } from 'express';
import { USER_ROLES } from '../../constants/roles';
import { authenticate } from '../../middlewares/authenticate';
import { authorizeRoles } from '../../middlewares/authorizeRoles';
import { BranchController } from './branch.controller';

const router = Router();

router.use(authenticate, authorizeRoles(USER_ROLES.ADMIN));
router.get('/', BranchController.getAdminBranches);

export const AdminBranchRoutes = router;
