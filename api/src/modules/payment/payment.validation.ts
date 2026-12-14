import { z } from 'zod';
import {
  PAYMENT_ATTEMPT_STATUSES,
  PAYMENT_RECONCILIATION_STATUSES,
} from './payment.model';

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

const objectIdSchema = z.string().trim().regex(OBJECT_ID_REGEX, 'Invalid ID format');
const checkoutSessionIdSchema = z.string().trim().max(255).regex(/^cs_[A-Za-z0-9_]+$/, 'Invalid session ID');
const amountPoishaSchema = z.number().int().positive();

export const prepareCheckoutSchema = z
  .object({
    parcelId: objectIdSchema,
    userId: objectIdSchema,
  })
  .strict();

export const registerAttemptSchema = z
  .object({
    parcelId: objectIdSchema,
    userId: objectIdSchema,
    sessionId: checkoutSessionIdSchema,
    gatewayUrl: z.url(),
    amountPoisha: amountPoishaSchema,
    attemptNumber: z.number().int().min(1),
  })
  .strict();

export const settleCheckoutSchema = z
  .object({
    sessionId: checkoutSessionIdSchema,
    outcome: z.enum(['PAID', 'FAILED', 'CANCELLED', 'EXPIRED']),
    parcelId: objectIdSchema,
    userId: objectIdSchema,
    amountPoisha: amountPoishaSchema,
    paymentIntentId: z.string().trim().min(1).max(255).optional(),
  })
  .strict()
  .refine((data) => data.outcome !== 'PAID' || Boolean(data.paymentIntentId), {
    message: 'paymentIntentId is required for a paid session',
    path: ['paymentIntentId'],
  });

export const sessionIdParamSchema = z
  .object({
    sessionId: checkoutSessionIdSchema,
  })
  .strict();

export const paymentIdParamSchema = z
  .object({
    id: objectIdSchema,
  })
  .strict();

export const listPaymentsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.enum(PAYMENT_ATTEMPT_STATUSES).optional(),
    reconciliationStatus: z.enum(PAYMENT_RECONCILIATION_STATUSES).optional(),
    parcelId: objectIdSchema.optional(),
    customerId: objectIdSchema.optional(),
    fromDate: z.coerce.date().optional(),
    toDate: z.coerce.date().optional(),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  })
  .strict();

export const reconcilePaymentSchema = z
  .object({
    reconciliationStatus: z.literal('RESOLVED'),
    reason: z
      .string()
      .trim()
      .min(5, 'Reason must be at least 5 characters')
      .max(300, 'Reason must be at most 300 characters'),
  })
  .strict();

export type PrepareCheckoutInput = z.infer<typeof prepareCheckoutSchema>;
export type RegisterAttemptInput = z.infer<typeof registerAttemptSchema>;
export type SettleCheckoutInput = z.infer<typeof settleCheckoutSchema>;
export type ListPaymentsQuery = z.infer<typeof listPaymentsQuerySchema>;
export type ReconcilePaymentInput = z.infer<typeof reconcilePaymentSchema>;
