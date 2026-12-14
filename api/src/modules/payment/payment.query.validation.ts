import { z } from 'zod';
import { paginationShape } from '../../utils/pagination';
import { PAYMENT_PROVIDERS } from './payment.model';

/** REFUNDED is a successful payment whose parcel has since been refunded. */
export const PAYMENT_VIEW_STATUSES = ['SUCCESS', 'PENDING', 'FAILED', 'CANCELLED', 'EXPIRED', 'REFUNDED'] as const;
export type PaymentViewStatus = (typeof PAYMENT_VIEW_STATUSES)[number];

const baseShape = {
  ...paginationShape,
  search: z.string().trim().max(100).optional(),
  status: z.enum(PAYMENT_VIEW_STATUSES).optional(),
  provider: z.enum(PAYMENT_PROVIDERS).optional(),
};

// Strict: a customerId in the query is rejected, never honoured.
export const customerPaymentsQuerySchema = z.object(baseShape).strict();

export const adminPaymentsQuerySchema = z
  .object({ ...baseShape, fromDate: z.iso.date().optional(), toDate: z.iso.date().optional() })
  .strict()
  .refine((data) => !data.fromDate || !data.toDate || data.fromDate <= data.toDate, {
    message: 'Start date must be before or equal to end date',
    path: ['toDate'],
  });

export type PaymentListQuery = z.infer<typeof adminPaymentsQuerySchema>;
