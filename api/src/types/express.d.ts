export interface ValidatedRequestData {
  params?: unknown;
  query?: unknown;
  body?: unknown;
}

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      validated?: ValidatedRequestData;
    }
  }
}

export {};
