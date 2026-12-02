import { Response } from 'express';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface ApiResponsePayload<T> {
  statusCode: number;
  message: string;
  data: T;
  meta?: PaginationMeta & Record<string, unknown>;
}

/**
 * Sends a standardized success response envelope matching docs/api-design.md.
 */
export const sendResponse = <T>(res: Response, payload: ApiResponsePayload<T>): void => {
  const { statusCode, message, data, meta } = payload;

  res.status(statusCode).json({
    success: true,
    message,
    data,
    ...(meta !== undefined ? { meta } : {}),
  });
};
