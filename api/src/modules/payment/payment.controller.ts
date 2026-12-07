import type { Request, Response } from 'express';

import { PaymentService } from './payment.service';
import { sslcommerzCallbackSchema } from './payment.validation';

import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { AppError } from '../../utils/AppError';

const getAuditContext = (req: Request) => {
  if (!req.user) {
    throw new AppError(401, 'Authentication required');
  }

  return {
    actorUserId: req.user.id,
    actorRole: req.user.role,
    requestId: req.requestId,
    ipAddress: req.ip,
    userAgent: req.get('user-agent'),
  };
};

const initiatePayment = catchAsync(async (req: Request, res: Response) => {
  const payload = req.validated?.body as any;
  const audit = getAuditContext(req);

  const result = await PaymentService.initiatePayment(payload, audit);

  sendResponse(res, {
    statusCode: 200,
    message: 'Payment session created successfully',
    data: {
      payment: result.payment,
      gatewayUrl: result.gatewayUrl,
    },
  });
});

const getPaymentById = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.validated?.params as { id: string };

  const payment = await PaymentService.getPaymentById(id, req.user!.id);

  sendResponse(res, {
    statusCode: 200,
    message: 'Payment retrieved successfully',
    data: payment,
  });
});

const success = catchAsync(async (req: Request, res: Response) => {
  const callback = await sslcommerzCallbackSchema.parseAsync(req.body);

  const payment = await PaymentService.handleSuccess(callback);

  res.status(200).json({
    success: true,
    message: 'Payment verified successfully',
    data: {
      paymentId: payment._id,
      tranId: payment.tranId,
      status: payment.status,
    },
  });
});

const fail = catchAsync(async (req: Request, res: Response) => {
  const callback = await sslcommerzCallbackSchema.parseAsync(req.body);

  const payment = await PaymentService.handleFailure(callback);

  res.status(200).json({
    success: true,
    message: 'Payment failed',
    data: {
      paymentId: payment?._id,
      status: payment?.status,
    },
  });
});

const cancel = catchAsync(async (req: Request, res: Response) => {
  const callback = await sslcommerzCallbackSchema.parseAsync(req.body);

  const payment = await PaymentService.handleCancellation(callback);

  res.status(200).json({
    success: true,
    message: 'Payment cancelled',
    data: {
      paymentId: payment?._id,
      status: payment?.status,
    },
  });
});

const ipn = catchAsync(async (req: Request, res: Response) => {
  const callback = await sslcommerzCallbackSchema.parseAsync(req.body);

  if (callback.status === 'VALID' || callback.val_id) {
    await PaymentService.handleSuccess(callback);
  } else if (callback.status === 'FAILED') {
    await PaymentService.handleFailure(callback);
  }

  // SSLCommerz should receive a successful HTTP response
  // after the notification has been processed.
  res.status(200).send('IPN received');
});

export const PaymentController = {
  initiatePayment,
  getPaymentById,
  success,
  fail,
  cancel,
  ipn,
};
