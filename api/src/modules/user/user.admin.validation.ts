import { z } from 'zod';
import { USER_ROLES, USER_STATUSES } from '../../constants/roles';
import { paginationShape } from '../../utils/pagination';

export const listUsersQuerySchema = z
  .object({
    ...paginationShape,
    search: z.string().trim().max(100).optional(),
    role: z.enum(USER_ROLES).optional(),
    status: z.enum(USER_STATUSES).optional(),
  })
  .strict();

export const userIdParamSchema = z
  .object({ id: z.string().trim().regex(/^[a-fA-F0-9]{24}$/, 'Invalid ID format') })
  .strict();

// Only the status can be changed here. `role` is rejected by strict().
export const updateUserStatusSchema = z
  .object({
    status: z.enum(USER_STATUSES),
    reason: z.string().trim().max(500, 'Reason must be at most 500 characters').optional(),
  })
  .strict()
  .refine((data) => data.status === 'ACTIVE' || (data.reason?.length ?? 0) >= 3, {
    message: 'A reason of at least 3 characters is required for this status change',
    path: ['reason'],
  });

export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema>;
