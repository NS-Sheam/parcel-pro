import type { Request, Response } from 'express';

import { PaymentService } from './payment.service';
import type { PrepareCheckoutInput, RegisterAttemptInput, SettleCheckoutInput } from './payment.validation';

import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';

const prepareCheckout = catchAsync(async (req: Request, res: Response) => {
  const data = await PaymentService.prepareCheckout(req.validated?.body as PrepareCheckoutInput);
  sendResponse(res, { statusCode: 200, message: 'Checkout can proceed', data });
});

const registerAttempt = catchAsync(async (req: Request, res: Response) => {
  const data = await PaymentService.registerAttempt(req.validated?.body as RegisterAttemptInput);
  sendResponse(res, { statusCode: 200, message: 'Payment attempt recorded', data });
});

const settleCheckout = catchAsync(async (req: Request, res: Response) => {
  const data = await PaymentService.settleCheckout(req.validated?.body as SettleCheckoutInput);
  sendResponse(res, { statusCode: 200, message: 'Payment status synchronised', data });
});

const getPaymentBySession = catchAsync(async (req: Request, res: Response) => {
  const { sessionId } = req.validated?.params as { sessionId: string };
  const data = await PaymentService.getPaymentBySession(sessionId, req.user!.id);
  sendResponse(res, { statusCode: 200, message: 'Payment retrieved successfully', data });
});

const getPaymentById = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.validated?.params as { id: string };
  const data = await PaymentService.getPaymentById(id, req.user!.id);
  sendResponse(res, { statusCode: 200, message: 'Payment retrieved successfully', data });
});

export const PaymentController = {
  prepareCheckout,
  registerAttempt,
  settleCheckout,
  getPaymentBySession,
  getPaymentById,
};
