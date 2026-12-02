# ParcelPro — REST API Design Standards

| Item | Value |
| --- | --- |
| Document | REST API conventions, response envelopes, validation, error handling and middleware standards |
| Project | ParcelPro — simple branch-based courier management |
| Base path | `/api/v1` |
| Stack | Node.js, Express.js (v5), TypeScript, MongoDB, Mongoose |
| Status | **Proposed for approval — planning phase only (no application code created)** |
| Companion documents | `docs/backend-architecture.md`, `docs/api-endpoints.md`, `docs/database-design.md`, `docs/business-rules.md` |

> This document establishes the cross-cutting HTTP, validation, pagination, error handling, and middleware contracts shared by every `/api/v1` endpoint.

---

## 1. Base Structure, Formats, and Units

| Concern | Standard | Notes |
| --- | --- | --- |
| **Base URL** | `/api/v1` | Preserves `app.use('/api/v1', router)` in `api/src/app.ts`. |
| **Request / Response Format** | `application/json; charset=utf-8` | Exception: SSLCommerz gateway browser callbacks & IPN arrive as `application/x-www-form-urlencoded` (supported by `express.urlencoded({ extended: true })`). |
| **Timestamps** | ISO-8601 UTC strings (`2026-12-03T18:30:00.000Z`) | Stored in UTC. Day/month dashboard filters use `Asia/Dhaka` (`UTC+06:00`) calendar boundaries converted to UTC ranges on the server. |
| **Money** | Integer **poisha** (`1 BDT = 100 poisha`) | Fields end in `Poisha` (`deliveryChargePoisha`, `codAmountPoisha`, `amountPoisha`). Never floats. |
| **Weight** | Integer **grams** | Fields end in `Grams` (`declaredWeightGrams`, `verifiedWeightGrams`, `chargeableWeightGrams`). Pricing converts grams to kg with `ceil`. |
| **Identifiers** | MongoDB `ObjectId` hex string (`24` hex chars) | Public tracking uses `trackingId` (12–16 uppercase alphanumeric chars, non-sequential). |
| **Enums** | `SCREAMING_SNAKE_CASE` | Matches `docs/database-design.md`. |

---

## 2. Consistent Response Envelopes

The existing `branch.controller.ts` uses `{ success: true, data: ... }`, and `globalErrorHander.ts` uses `{ success: false, message }`. The API standard preserves and extends this convention consistently across all endpoints.

### 2.1 Success Response Structure

**Single resource or action response:**

```json
{
  "success": true,
  "message": "Parcel booked successfully",
  "data": {
    "_id": "674f1c2e9b1a2c3d4e5f6789",
    "trackingId": "PX9K4M2T8Q7W"
  }
}
```

**Paginated list response:**

```json
{
  "success": true,
  "message": "Parcels retrieved successfully",
  "data": [
    { "...": "..." }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 84,
    "totalPages": 5,
    "hasNextPage": true,
    "hasPrevPage": false
  }
}
```

- `success` is always `true`.
- `message` is a concise human-readable English summary.
- `data` holds the payload object, array, or `null` when no payload is needed.
- `meta` is present on paginated endpoints (and optional on endpoints returning extra context like `idempotentReplay: true`).

### 2.2 Error Response Structure

```json
{
  "success": false,
  "message": "Validation failed",
  "error": {
    "code": "VALIDATION_ERROR",
    "requestId": "req_01JE6W8A9K2M3N4P5Q6R",
    "details": [
      {
        "field": "body.declaredWeightGrams",
        "message": "Declared weight must be a positive integer"
      }
    ]
  }
}
```

- `success` is always `false`.
- `message` is safe for client display; internal DB/system error messages are masked in production (`500` returns `"Internal server error"`).
- `error.code` is a stable machine-readable enum string for frontend error handling.
- `error.requestId` matches the `X-Request-Id` response header for log correlation without leaking stack traces.
- `error.details` is included for validation errors (`400`/`422`) and omitted otherwise; stack traces are **never** returned in production (`NODE_ENV === 'production'`).

---

## 3. HTTP Status Code Conventions

| Status | Meaning | When Used |
| --- | --- | --- |
| `200 OK` | Success | `GET` reads, `PATCH` updates, `POST` calculations/transitions/actions, idempotent replay of an existing booking or payment initiation. |
| `201 Created` | Resource created | Creating a new branch, operator, pricing rule, parcel booking, payment attempt, manual refund/adjustment, or COD adjustment. *(Fixes existing `branch.controller.ts` returning `200` on `POST`.)* |
| `303 See Other` | Gateway redirect | SSLCommerz browser callback endpoints (`success`, `fail`, `cancel`) redirecting the user's browser back to an allow-listed Next.js result route. |
| `400 Bad Request` | Malformed input | Invalid JSON syntax, invalid MongoDB `ObjectId` parameter, or request validation failure. |
| `401 Unauthorized` | Unauthenticated | Missing, expired, or invalid session token, or inactive/deleted session. |
| `403 Forbidden` | Insufficient role or inactive account | Authenticated user lacks the required role (`CUSTOMER`/`OPERATOR`/`ADMIN`), account is `SUSPENDED` or `DEACTIVATED`, or operator attempts to pass a forbidden cross-branch filter. |
| `404 Not Found` | Missing or out-of-scope resource | Resource does not exist, route does not exist, or **non-enumerating** rejection when a customer/operator requests an out-of-scope parcel/payment/COD record. |
| `409 Conflict` | Business/state/uniqueness conflict | Duplicate `branchCode` / `email` / `version` (`E11000`), invalid parcel state transition, prepaid dispatch while unpaid, disabling the last active Admin, deactivating a branch with parcels in custody or active operators, parcel already paid. |
| `422 Unprocessable Entity` | Domain rule violation | COD collected amount mismatch at delivery, COD amount outside limits, weight outside configured min/max limits, refund amount exceeding paid balance, missing required failure/cancellation reason. |
| `429 Too Many Requests` | Rate limit exceeded | Excessive calls to auth, password reset, public tracking, fee calculator, or payment callbacks. |
| `500 Internal Server Error` | Unexpected failure | Unhandled server exception (masked in production). |
| `502 Bad Gateway` | Upstream gateway failure | SSLCommerz session initiation or validation API unreachable or returned an invalid upstream error. |

### 3.1 Standard Error Codes

| Code | HTTP Status | Trigger |
| --- | --- | --- |
| `AUTH_UNAUTHORIZED` | `401` | Missing or expired session. |
| `AUTH_ACCOUNT_INACTIVE` | `403` | User is `SUSPENDED` or `DEACTIVATED` (sessions purged immediately). |
| `FORBIDDEN` | `403` | Authenticated user's role is not permitted for this endpoint. |
| `NOT_FOUND` | `404` | Entity/route not found, or out-of-scope customer/operator access (non-enumerating). |
| `VALIDATION_ERROR` | `400` | Input validation failure, invalid `ObjectId`, Mongoose validation error, or invalid JSON body. |
| `DUPLICATE_RESOURCE` | `409` | Unique index conflict (`E11000`), e.g. `branchCode`, `email`, `version`. |
| `INVALID_TRANSITION` | `409` | Disallowed parcel state transition or parcel already in terminal state. |
| `BRANCH_DEACTIVATION_BLOCKED` | `409` | Branch has non-terminal parcels (`origin`/`destination`/`custody`) or active operators. |
| `BRANCH_INACTIVE` | `409` | Selected branch is inactive for booking or operator assignment. |
| `LAST_ACTIVE_ADMIN` | `409` | Attempted to suspend/deactivate the last `ACTIVE` Admin. |
| `PREPAID_PAYMENT_REQUIRED` | `409` | Prepaid parcel cannot dispatch until paid and all `ADDITIONAL_CHARGE` records are `COMPLETED`. |
| `PARCEL_ALREADY_PAID` | `409` | Attempted to initiate payment for an already `PAID` parcel. |
| `MAX_DELIVERY_ATTEMPTS_REACHED` | `409` | Fourth delivery attempt rejected; must process `RETURN_TO_SENDER`. |
| `BOOKING_EXPIRED` | `409` | Unpaid prepaid `BOOKED` parcel exceeded 24-hour expiry window. |
| `COD_AMOUNT_MISMATCH` | `422` | Recorded COD collection does not equal `expectedCollectionPoisha`. |
| `DOMAIN_RULE_VIOLATION` | `422` | Weight limits, COD limits, refund exceeding paid total, or business invariant failed. |
| `RATE_LIMITED` | `429` | Rate limit threshold exceeded. |
| `PAYMENT_GATEWAY_ERROR` | `502` | SSLCommerz API request/validation failed upstream. |
| `INTERNAL_ERROR` | `500` | Unexpected unhandled server error. |

---

## 4. Pagination, Search, Filtering, and Sorting

All list endpoints share a unified query parameter convention validated at the boundary:

### 4.1 Pagination

- Query parameters:
  - `page`: positive integer, default `1`.
  - `limit`: positive integer, default `20`, **hard maximum `100`** (strictly reject `> 100` with `400` so API callers notice invalid limits).
- Response `meta`:
  - `{ page, limit, total, totalPages, hasNextPage, hasPrevPage }` where `totalPages = Math.ceil(total / limit)`.

### 4.2 Search

- Query parameter: `search` (trimmed string, max 100 chars).
- **ReDoS & NoSQL Injection Prevention (`SEC-07`):**
  - Always escape regex metacharacters (`escapeRegex(search)`) before building MongoDB `$regex` queries.
  - Prefer prefix-anchored regex (`^...`) on indexed fields like `trackingId`, `branchCode`, `receiver.phone`, `email`.
  - Never perform unindexed regex searches on sensitive free-text fields for public callers.
- **Role-Safe Search Fields:**
  - `GET /branches`: `branchCode`, `name`, `district`, `area`.
  - `GET /users` (Admin): `name`, `email`, `phone`.
  - `GET /parcels`:
    - Customer: `trackingId`, `receiver.name`, `receiver.phone`.
    - Operator (branch-scoped): `trackingId`, `receiver.phone`, `receiver.name`.
    - Admin: `trackingId`, `receiver.phone`, `sender.phone`, `receiver.name`.

### 4.3 Filtering

- Only **allow-listed** query fields are parsed by the boundary validator (unknown query fields are stripped or rejected).
- Boolean/enum filters accept explicit enum values only (e.g., `status`, `paymentMethod`, `paymentStatus`, `role`, `isActive`).
- Date range filters (`fromDate`, `toDate`, ISO date `YYYY-MM-DD` or ISO-8601 datetime) are interpreted in `Asia/Dhaka` when date-only (`YYYY-MM-DD`) is passed (`00:00:00.000+06:00` to `23:59:59.999+06:00`) and converted to UTC `Date` bounds for MongoDB range queries (`createdAt: { $gte, $lte }`).

### 4.4 Sorting

- Query parameters:
  - `sortBy`: strict allow-listed field enum per endpoint (e.g., `createdAt`, `updatedAt`, `name`, `occurredAt`), defaulting to `createdAt` (or `name` for branches).
  - `sortOrder`: `'asc' | 'desc'`, default `'desc'` (default `'asc'` for branch directory).
- Never pass raw `req.query.sort` strings directly into Mongoose `.sort()`.

---

## 5. Request Validation Strategy

Validation occurs at the HTTP boundary **before** controllers or services run, using typed TypeScript validators (no external schema dependency like Zod) paired with Mongoose schema validation:

1. **Unified `validateRequest` Middleware:**
   Accepts an optional validator object `{ params?: InputValidator, query?: InputValidator, body?: InputValidator }`:
   - Parses `req.params`, `req.query`, and `req.body` independently using typed validator functions returning `{ success: true, data } | { success: false, details }`.
   - On failure, forwards a structured `AppError` (`400`, `VALIDATION_ERROR`) containing `{ field, message }` issues to `globalErrorHandler`.
   - On success, assigns the **parsed, allow-listed** values onto `req.validated`.
2. **Express 5 Compatibility Note:**
   In Express 5 (`express@^5.3.0`, already installed in `api/package.json`), `req.query` is a getter on the prototype and cannot be reassigned directly (`req.query = ...` throws). Store parsed `params`, `query`, and `body` on `req.validated = { params, query, body }` and read exclusively from `req.validated` in controllers.
3. **Strict Mass-Assignment Prevention (`NFR-SEC-02`, `NFR-SEC-05`):**
   - Reject unexpected privileged fields (`role`, `status`, `branchId`, `deliveryChargePoisha`, `paymentStatus`, `paidAmountPoisha`, `customerId`, `occurredAt`) with `400 VALIDATION_ERROR` and allow-list every writable property explicitly.
   - Shared reusable TypeScript validation helpers:
     - `isValidObjectId`: `/^[0-9a-fA-F]{24}$/`
     - `normalizeBdPhone`: normalized Bangladesh mobile format (e.g. `+8801XXXXXXXXX` or `01XXXXXXXXX`)
     - `isPositiveInt` / `isNonNegativeInt`
     - `normalizeTrackingId`: `/^[A-Z0-9]{12,16}$/` (uppercased & trimmed)
     - `isValidDistrict`: validated against Bangladesh's 64 districts

---

## 6. Centralized Error Handling Strategy

Replaces `api/src/middlewares/globalErrorHander.ts` with `globalErrorHandler.ts` plus `notFoundHandler.ts`:

1. **Express 5 Async Forwarding:** Express 5 automatically forwards rejected promises from `async` route handlers to the error middleware; `catchAsync` wraps async handlers cleanly so no unhandled promise rejections escape.
2. **Normalized Error Translation:** `globalErrorHandler` maps known error types before formatting:
   - `AppError` (custom operational error): uses `err.statusCode`, `err.code`, `err.message`, `err.details`.
   - Mongoose `ValidationError`: maps to `400`, `VALIDATION_ERROR` with sanitized field messages.
   - Mongoose `CastError`: maps to `400`, `VALIDATION_ERROR` (`"Invalid identifier format"`).
   - MongoDB Duplicate Key (`err.code === 11000`): maps to `409`, `DUPLICATE_RESOURCE` with the conflicting key name (never raw collection/index internals).
   - Malformed JSON (`SyntaxError` with `status === 400` and `'body' in err`): maps to `400`, `VALIDATION_ERROR` (`"Invalid JSON payload"`).
   - Unknown/Unhandled `Error`: logs full error internally (redacted of PII/secrets, tagged with `requestId`), returns `500`, `INTERNAL_ERROR` (`"Internal server error"` in production).

---

## 7. Middleware Pipeline & Security Controls

### 7.1 Application Middleware Order (`api/src/app.ts`)

1. `app.set('trust proxy', 1)` (configurable by env so `req.ip` and rate limits work behind reverse proxy / Nginx / cloud load balancer).
2. `requestId`: generates/preserves `X-Request-Id` on every request and response.
3. `helmet()`: sets security HTTP headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, etc.).
4. `cors(corsOptions)`: strict `CORS_ORIGINS` allow-list from validated `env`, `credentials: true` for Better Auth cookies, explicit allowed methods/headers. Never `cors()` wildcard in production.
5. Structured HTTP logger (e.g. `pino-http` with explicit redaction of `authorization`, `cookie`, `password`, `token`, `store_passwd`, phones, addresses).
6. Body parsers with size caps: `express.json({ limit: '100kb' })` and `express.urlencoded({ extended: true, limit: '100kb' })`.
7. Route-specific rate limiters (`express-rate-limit`).
8. Route handlers mounted at `/api/v1` (Better Auth runs in Next.js `web/` and shares MongoDB `sessions` + `users`).
9. `notFoundHandler`: returns `404 NOT_FOUND` JSON for unmatched paths.
10. `globalErrorHandler`: centralized error formatter.

### 7.2 Route-Level Middleware Chain

Standard protected route order:

```text
rateLimiter (if applicable)
  → authenticate
  → authorizeRoles('ADMIN' | 'OPERATOR' | 'CUSTOMER')
  → enforceBranchScope (for operator branch-scoped endpoints, when applicable)
  → validateRequest({ params, query, body })
  → controller
```

### 7.3 Rate Limiting Policy (`NFR-SEC-08`)

| Endpoint Group | Suggested Baseline Policy | Purpose |
| --- | --- | --- |
| Auth (login, signup, password reset) | 10–20 requests / 15 min per IP | Prevent brute force & reset abuse. |
| Public tracking (`GET /tracking/:trackingId`) | 30 requests / 1 min per IP | Prevent Tracking ID enumeration (`SEC-09`). |
| Fee calculator (`POST /pricing/calculate`) | 60 requests / 1 min per IP | Protect compute/DB from scraping. |
| SSLCommerz callbacks & IPN | 60 requests / 1 min per IP (higher burst) | Prevent callback flooding DoS (`SEC-19`) without dropping legitimate gateway retries. |
| Authenticated general API | 120–200 requests / 1 min per user/IP | General abuse protection. |

### 7.4 Idempotency Conventions (`NFR-REL-01`, `NFR-REL-02`)

- **Parcel Booking (`POST /api/v1/parcels`):** Requires `bookingIdempotencyKey` (body string, 8–128 chars, or `Idempotency-Key` header mapped consistently). Enforced by unique compound index `{ customerId: 1, bookingIdempotencyKey: 1 }`. Replaying the same key returns `200 OK` with the existing parcel (`meta.idempotentReplay = true`)—or `409` if payload parameters differ for the same key (recommended safety check!).
- **Prepaid Payment Initiation (`POST /api/v1/payments/initiate`):** Requires `idempotencyKey` (8–128 chars). Enforced by unique index `{ idempotencyKey: 1 }`. Replaying returns the existing attempt (`200 OK`).
- **SSLCommerz Callbacks / IPN:** Naturally idempotent via `providerTransactionId` lookup + conditional state updates + partial unique index `{ parcelId: 1, status: 'SUCCESS' }`.

---

*End of REST API design standards.*
