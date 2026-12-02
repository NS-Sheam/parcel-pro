import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { validateRequest } from '../../middlewares/validateRequest';
import { AuthController } from './auth.controller';
import { validateUpdateMeBody } from './auth.validation';

const router = Router();

router.get('/me', authenticate, AuthController.getMe);
router.patch(
  '/me',
  authenticate,
  validateRequest({ body: validateUpdateMeBody }),
  AuthController.updateMe
);

export const AuthRoutes = router;
