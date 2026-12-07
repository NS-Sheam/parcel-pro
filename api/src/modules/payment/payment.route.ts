import { Router } from 'express';

import { PaymentController } from './payment.controller';
import { validateRequest } from '../../middlewares/validateRequest';
import { authenticate } from '../../middlewares/authenticate';

import { initiatePaymentSchema, paymentIdParamSchema } from './payment.validation';

import { zodAdapter } from '../../utils/zodAdapter';

const router = Router();

router.post(
  '/initiate',
  authenticate,
  validateRequest({
    body: zodAdapter(initiatePaymentSchema),
  }),
  PaymentController.initiatePayment
);

// SSLCommerz callbacks
router.post('/success', PaymentController.success);
router.post('/fail', PaymentController.fail);
router.post('/cancel', PaymentController.cancel);
router.post('/ipn', PaymentController.ipn);

// Get payment details
router.get(
  '/:id',
  authenticate,
  validateRequest({
    params: zodAdapter(paymentIdParamSchema),
  }),
  PaymentController.getPaymentById
);

export const PaymentRoutes = router;
