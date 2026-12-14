"use client";

import { getAuthJwtToken } from "./auth-client";

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api/v1").replace(
  /\/+$/,
  ""
);

export interface ApiErrorDetail {
  field: string;
  message: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T, S = undefined> {
  data: T[];
  pagination: Pagination;
  summary?: S;
}

interface ApiErrorBody {
  success?: false;
  message?: string;
  error?: {
    code?: string;
    details?: ApiErrorDetail[];
  };
}

interface ApiSuccessBody<T> {
  success: true;
  message: string;
  data: T;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: ApiErrorDetail[];

  constructor(status: number, message: string, code = "INTERNAL_ERROR", details: ApiErrorDetail[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const parseBody = async (response: Response): Promise<unknown> => {
  const text = await response.text();
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
};

const buildHeaders = (init?: RequestInit): Headers => {
  const headers = new Headers(init?.headers);
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  return headers;
};

const send = async <T>(path: string, headers: Headers, init?: RequestInit): Promise<ApiSuccessBody<T>> => {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
      cache: "no-store",
    });
  } catch {
    throw new ApiError(
      503,
      "The ParcelPro API could not be reached. Please try again.",
      "SERVICE_UNAVAILABLE"
    );
  }

  const body = (await parseBody(response)) as ApiSuccessBody<T> | ApiErrorBody | null;

  if (!response.ok || !body || body.success !== true) {
    const errorBody = (body ?? {}) as ApiErrorBody;
    throw new ApiError(
      response.status,
      errorBody.message ?? "The request could not be completed.",
      errorBody.error?.code ?? "INTERNAL_ERROR",
      errorBody.error?.details ?? []
    );
  }

  return body;
};

const request = async <T>(path: string, init?: RequestInit): Promise<ApiSuccessBody<T>> => {
  const token = await getAuthJwtToken();

  if (!token) {
    throw new ApiError(
      401,
      "Your session has expired. Please sign in again.",
      "AUTH_UNAUTHORIZED"
    );
  }

  const headers = buildHeaders(init);
  headers.set("Authorization", `Bearer ${token}`);

  return send<T>(path, headers, init);
};

/** For endpoints that are open to signed-out visitors. */
export const publicApiRequest = async <T>(path: string): Promise<T> => {
  const body = await send<T>(path, buildHeaders());
  return body.data;
};

export const apiRequest = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const body = await request<T>(path, init);
  return body.data;
};

/** For list endpoints, which return `pagination` (and sometimes `summary`) beside `data`. */
export const apiRequestPaginated = async <T, S = undefined>(path: string): Promise<Paginated<T, S>> => {
  const body = (await request<T[]>(path)) as ApiSuccessBody<T[]> & Paginated<T, S>;
  return { data: body.data, pagination: body.pagination, summary: body.summary };
};
