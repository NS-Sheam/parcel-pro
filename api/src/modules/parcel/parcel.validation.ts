import { z } from 'zod';
import { PARCEL_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES } from './parcel.model';

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
const PHONE_REGEX = /^[0-9+\-\s()]{6,20}$/;

const objectIdSchema = z.string().trim().regex(OBJECT_ID_REGEX, 'Invalid ID format');

const recipientSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Recipient name must be at least 2 characters')
      .max(120, 'Recipient name must be at most 120 characters'),

    phone: z.string().trim().regex(PHONE_REGEX, 'Invalid recipient phone number'),

    address: z
      .string()
      .trim()
      .min(5, 'Recipient address must be at least 5 characters')
      .max(250, 'Recipient address must be at most 250 characters'),

    district: z.string().trim().min(2, 'District is required').max(64, 'District must be at most 64 characters'),

    area: z
      .string()
      .trim()
      .min(2, 'Area must be at least 2 characters')
      .max(100, 'Area must be at most 100 characters')
      .optional(),
  })
  .strict();

const dimensionsSchema = z
  .object({
    length: z.number().positive('Length must be greater than 0').optional(),
    width: z.number().positive('Width must be greater than 0').optional(),
    height: z.number().positive('Height must be greater than 0').optional(),
  })
  .strict()
  .optional();

export const createParcelSchema = z
  .object({
    originBranch: objectIdSchema,

    destinationBranch: objectIdSchema,

    recipient: recipientSchema,

    description: z
      .string()
      .trim()
      .min(2, 'Parcel description must be at least 2 characters')
      .max(500, 'Parcel description must be at most 500 characters'),

    // Weight is in grams.
    weight: z.number().positive('Weight must be greater than 0').max(100000, 'Weight cannot exceed 100 kg'),

    dimensions: dimensionsSchema,

    paymentMethod: z.enum(PAYMENT_METHODS),

    // COD amount is in BDT poisha.
    codAmount: z
      .number()
      .int('COD amount must be an integer in poisha')
      .min(0, 'COD amount cannot be negative')
      .default(0),
  })
  .strict()
  .refine((data) => data.originBranch !== data.destinationBranch, {
    message: 'Origin and destination branches must be different',
    path: ['destinationBranch'],
  })
  .refine((data) => data.paymentMethod !== 'COD' || data.codAmount > 0, {
    message: 'COD amount must be greater than 0 for COD parcels',
    path: ['codAmount'],
  })
  .refine((data) => data.paymentMethod !== 'PREPAID' || data.codAmount === 0, {
    message: 'COD amount must be 0 for prepaid parcels',
    path: ['codAmount'],
  });

export const listParcelsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),

    limit: z.coerce.number().int().min(1).max(100).default(20),

    search: z.string().trim().max(100, 'Search query is too long').optional(),

    status: z.enum(PARCEL_STATUSES).optional(),

    paymentStatus: z.enum(PAYMENT_STATUSES).optional(),

    paymentMethod: z.enum(PAYMENT_METHODS).optional(),

    originBranch: objectIdSchema.optional(),

    destinationBranch: objectIdSchema.optional(),

    currentBranch: objectIdSchema.optional(),

    customer: objectIdSchema.optional(),

    from: z.iso.datetime({ offset: true }).optional(),

    to: z.iso.datetime({ offset: true }).optional(),
  })
  .strict()
  .refine((data) => !data.from || !data.to || new Date(data.from) <= new Date(data.to), {
    message: 'Start date must be before or equal to end date',
    path: ['to'],
  });

export const updateParcelStatusSchema = z
  .object({
    status: z.enum(PARCEL_STATUSES),

    reason: z
      .string()
      .trim()
      .min(3, 'Reason must be at least 3 characters')
      .max(500, 'Reason must be at most 500 characters')
      .optional(),

    currentBranch: objectIdSchema.optional(),

    receiverName: z
      .string()
      .trim()
      .min(2, 'Receiver name must be at least 2 characters')
      .max(120, 'Receiver name must be at most 120 characters')
      .optional(),
  })
  .strict()
  .refine((data) => data.status !== 'DELIVERY_FAILED' || Boolean(data.reason?.trim()), {
    message: 'Delivery failure reason is required',
    path: ['reason'],
  })
  .refine((data) => data.status !== 'CANCELLED' || Boolean(data.reason?.trim()), {
    message: 'Cancellation reason is required',
    path: ['reason'],
  })
  .refine((data) => data.status !== 'DELIVERED' || Boolean(data.receiverName?.trim()), {
    message: 'Receiver name is required for delivery confirmation',
    path: ['receiverName'],
  })
  .refine((data) => data.status !== 'RECEIVED_AT_DESTINATION' || Boolean(data.currentBranch), {
    message: 'Current branch is required when receiving at destination',
    path: ['currentBranch'],
  });

export const updateParcelPaymentStatusSchema = z
  .object({
    paymentStatus: z.enum(PAYMENT_STATUSES),
  })
  .strict();

export const trackingIdParamSchema = z
  .object({
    trackingId: z
      .string()
      .trim()
      .min(5, 'Tracking ID is required')
      .max(50, 'Invalid tracking ID')
      .transform((value) => value.toUpperCase()),
  })
  .strict();

export const parcelIdParamSchema = z
  .object({
    id: objectIdSchema,
  })
  .strict();

export type CreateParcelInput = z.infer<typeof createParcelSchema>;
export type ListParcelsQuery = z.infer<typeof listParcelsQuerySchema>;
export type UpdateParcelStatusInput = z.infer<typeof updateParcelStatusSchema>;
export type UpdateParcelPaymentStatusInput = z.infer<typeof updateParcelPaymentStatusSchema>;
export type TrackingIdParam = z.infer<typeof trackingIdParamSchema>;
export type ParcelIdParam = z.infer<typeof parcelIdParamSchema>;
