import { Router } from 'express';
import { USER_ROLES } from '../../constants/roles';
import { authenticate } from '../../middlewares/authenticate';
import { authorizeRoles } from '../../middlewares/authorizeRoles';
import { validateRequest } from '../../middlewares/validateRequest';
import { zodValidator } from '../../middlewares/validateZod';
import { BranchController } from './branch.controller';
import { createBranchSchema, listBranchesQuerySchema } from './branch.validation';

const router = Router();

router.get(
  '/',
  validateRequest({ query: zodValidator(listBranchesQuerySchema) }),
  BranchController.getAllBranches
);

router.post(
  '/',
  authenticate,
  authorizeRoles(USER_ROLES.ADMIN),
  validateRequest({ body: zodValidator(createBranchSchema) }),
  BranchController.createBranch
);

router.get('/:id', BranchController.getBranchById);

export const BranchRoutes = router;
