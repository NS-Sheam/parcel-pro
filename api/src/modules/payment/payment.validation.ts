import { z } from 'zod';
import {
  PAYMENT_ATTEMPT_STATUSES,
  PAYMENT_RECONCILIATION_STATUSES,
} from './payment.model';

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

const objectIdSchema = z.string().trim().regex(OBJECT_ID_REGEX, 'Invalid ID format');

export const initiatePaymentSchema = z
  .object({
    parcelId: objectIdSchema,
    idempotencyKey: z
      .string()
      .trim()
      .min(8, 'idempotencyKey must be at least 8 characters')
      .max(128, 'idempotencyKey must be at most 128 characters')
      .optional(),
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

export const sslcommerzCallbackSchema = z
  .object({
    tran_id: z.string().trim().min(1).optional(),
    val_id: z.string().trim().optional(),
    status: z.string().trim().optional(),
    amount: z.union([z.string(), z.number()]).optional(),
    currency: z.string().trim().optional(),
    currency_type: z.string().trim().optional(),
    bank_tran_id: z.string().trim().optional(),
    error: z.string().trim().optional(),
    failedreason: z.string().trim().optional(),
  })
  .passthrough();

export type InitiatePaymentInput = z.infer<typeof initiatePaymentSchema>;
export type ListPaymentsQuery = z.infer<typeof listPaymentsQuerySchema>;
export type ReconcilePaymentInput = z.infer<typeof reconcilePaymentSchema>;
export type SslcommerzCallbackInput = z.infer<typeof sslcommerzCallbackSchema>;
