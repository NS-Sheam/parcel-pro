import { z } from 'zod';
import { paginationShape } from '../../utils/pagination';

const BRANCH_PHONE_REGEX = /^[0-9+\-\s()]{6,20}$/;

export const createBranchSchema = z
  .object({
    branchCode: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9-]{2,20}$/, 'Branch code must be 2-20 uppercase letters, digits, or hyphens'),
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(120, 'Name must be at most 120 characters'),
    address: z
      .string()
      .trim()
      .min(5, 'Address must be at least 5 characters')
      .max(250, 'Address must be at most 250 characters'),
    district: z
      .string()
      .trim()
      .min(2, 'District is required')
      .max(64, 'District is too long'),
    area: z
      .string()
      .trim()
      .min(2, 'Area must be at least 2 characters')
      .max(100, 'Area must be at most 100 characters'),
    phone: z
      .string()
      .trim()
      .regex(BRANCH_PHONE_REGEX, 'Phone must be a valid branch contact number'),
  })
  .strict();

export const listBranchesQuerySchema = z
  .object({
    district: z.string().trim().max(64).optional(),
    search: z.string().trim().max(100).optional(),
  })
  .strict();

export const listAdminBranchesQuerySchema = z
  .object({
    ...paginationShape,
    search: z.string().trim().max(100).optional(),
  })
  .strict();

export type ListAdminBranchesQuery = z.infer<typeof listAdminBranchesQuerySchema>;
export type CreateBranchInput = z.infer<typeof createBranchSchema>;
export type ListBranchesQuery = z.infer<typeof listBranchesQuerySchema>;
