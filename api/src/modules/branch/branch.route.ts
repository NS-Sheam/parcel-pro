import { BranchController } from './branch.controller';
import express from 'express';

const router = express.Router();

router.get('/', BranchController.getAllBranches);
router.post('/', BranchController.createBranch);
router.get('/:id', BranchController.getBranchById);

export const BranchRoutes = router;
