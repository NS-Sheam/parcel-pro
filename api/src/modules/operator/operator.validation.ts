import { z } from 'zod';

const BD_PHONE_REGEX = /^(?:\+?88)?(01[3-9]\d{8})$/;
const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;

export const objectIdSchema = z
  .string()
  .trim()
  .regex(OBJECT_ID_REGEX, 'Must be a valid 24-character identifier');

export const bdPhoneSchema = z
  .string()
  .trim()
  .regex(BD_PHONE_REGEX, 'Must be a valid Bangladesh mobile number (e.g. 017XXXXXXXX)')
  .transform((value) => {
    const match = BD_PHONE_REGEX.exec(value);
    return `+88${match?.[1] ?? value}`;
  });

const nameSchema = z
  .string()
  .trim()
  .min(2, 'Name must be at least 2 characters')
  .max(100, 'Name must be at most 100 characters');

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Must be a valid email address')
  .max(254, 'Email must be at most 254 characters');

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters');

export const operatorStatusSchema = z.enum(['ACTIVE', 'SUSPENDED', 'DEACTIVATED']);

export const createOperatorSchema = z
  .object({
    name: nameSchema,
    email: emailSchema,
    password: passwordSchema,
    phone: bdPhoneSchema,
    branchId: objectIdSchema,
  })
  .strict();

export const updateOperatorSchema = z
  .object({
    name: nameSchema.optional(),
    phone: bdPhoneSchema.optional(),
    branchId: objectIdSchema.optional(),
    reason: z
      .string()
      .trim()
      .max(500, 'Reason must be at most 500 characters')
      .optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.name !== undefined ||
      value.phone !== undefined ||
      value.branchId !== undefined,
    {
      message: 'At least one of name, phone, or branchId must be provided',
      path: ['body'],
    }
  );

export const updateOperatorStatusSchema = z
  .object({
    status: operatorStatusSchema,
    reason: z
      .string()
      .trim()
      .max(500, 'Reason must be at most 500 characters')
      .optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.status !== 'ACTIVE') {
      const reason = value.reason?.trim() ?? '';
      if (reason.length < 3) {
        ctx.addIssue({
          code: 'custom',
          path: ['reason'],
          message: 'A reason of at least 3 characters is required for this status change',
        });
      }
    }
  });

export const operatorIdParamsSchema = z
  .object({
    id: objectIdSchema,
  })
  .strict();

export const operatorSortSchema = z.enum([
  'createdAt',
  '-createdAt',
  'name',
  '-name',
  'lastLoginAt',
  '-lastLoginAt',
]);

export const listOperatorsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().trim().max(100).optional(),
    branchId: objectIdSchema.optional(),
    status: operatorStatusSchema.optional(),
    sort: operatorSortSchema.default('-createdAt'),
  })
  .strict();

export type CreateOperatorInput = z.infer<typeof createOperatorSchema>;
export type UpdateOperatorInput = z.infer<typeof updateOperatorSchema>;
export type UpdateOperatorStatusInput = z.infer<typeof updateOperatorStatusSchema>;
export type ListOperatorsQuery = z.infer<typeof listOperatorsQuerySchema>;
export type OperatorIdParams = z.infer<typeof operatorIdParamsSchema>;
