import { z } from 'zod';
import { PARCEL_STATUSES } from './parcel.model';

// BOOKED is set at booking and CANCELLED belongs to Admin, so neither is accepted here.
export const OPERATOR_TARGET_STATUSES = [
  'RECEIVED_AT_ORIGIN',
  'IN_TRANSIT',
  'RECEIVED_AT_DESTINATION',
  'OUT_FOR_DELIVERY',
  'DELIVERY_FAILED',
  'DELIVERED',
  'RETURN_TO_SENDER',
] as const;

export const listOperatorParcelsSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    search: z.string().trim().max(50, 'Search query is too long').optional(),
    status: z.enum(PARCEL_STATUSES).optional(),
  })
  .strict();

export const operatorStatusSchema = z
  .object({
    status: z.enum(OPERATOR_TARGET_STATUSES),
    reason: z
      .string()
      .trim()
      .min(3, 'Reason must be at least 3 characters')
      .max(500, 'Reason must be at most 500 characters')
      .optional(),
    receiverName: z
      .string()
      .trim()
      .min(2, 'Receiver name must be at least 2 characters')
      .max(120, 'Receiver name must be at most 120 characters')
      .optional(),
  })
  .strict()
  .refine((data) => data.status !== 'DELIVERY_FAILED' || Boolean(data.reason), {
    message: 'Delivery failure reason is required',
    path: ['reason'],
  })
  .refine((data) => data.status !== 'DELIVERED' || Boolean(data.receiverName), {
    message: 'Receiver name is required for delivery confirmation',
    path: ['receiverName'],
  });

export type ListOperatorParcelsQuery = z.infer<typeof listOperatorParcelsSchema>;
export type OperatorStatusInput = z.infer<typeof operatorStatusSchema>;
