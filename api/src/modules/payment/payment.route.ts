import { Router } from 'express';

import { PaymentController } from './payment.controller';
import { validateRequest } from '../../middlewares/validateRequest';
import { authenticate } from '../../middlewares/authenticate';
import { requireInternalSecret } from '../../middlewares/requireInternalSecret';

import {
  paymentIdParamSchema,
  prepareCheckoutSchema,
  registerAttemptSchema,
  sessionIdParamSchema,
  settleCheckoutSchema,
} from './payment.validation';

import { zodAdapter } from '../../utils/zodAdapter';

const router = Router();

// Stripe Checkout bookkeeping, callable only by the Next.js server.
router.post(
  '/stripe/prepare',
  requireInternalSecret,
  validateRequest({ body: zodAdapter(prepareCheckoutSchema) }),
  PaymentController.prepareCheckout
);
router.post(
  '/stripe/attempts',
  requireInternalSecret,
  validateRequest({ body: zodAdapter(registerAttemptSchema) }),
  PaymentController.registerAttempt
);
router.post(
  '/stripe/settle',
  requireInternalSecret,
  validateRequest({ body: zodAdapter(settleCheckoutSchema) }),
  PaymentController.settleCheckout
);

// Customer's own payment records
router.get(
  '/session/:sessionId',
  authenticate,
  validateRequest({ params: zodAdapter(sessionIdParamSchema) }),
  PaymentController.getPaymentBySession
);
router.get(
  '/:id',
  authenticate,
  validateRequest({ params: zodAdapter(paymentIdParamSchema) }),
  PaymentController.getPaymentById
);

export const PaymentRoutes = router;
