# ParcelPro — Backend Architecture Specification

| Item | Value |
| --- | --- |
| Document | Backend system architecture, modules, authorization, business logic and unresolved decisions |
| Project | ParcelPro — simple branch-based courier management |
| Stack | Node.js, Express.js (v5), TypeScript, MongoDB, Mongoose, Better Auth (in Next.js), SSLCommerz |
| Status | **Proposed for approval — planning phase only (no application code created)** |
| Companion documents | `docs/api-design.md`, `docs/api-endpoints.md`, `docs/database-design.md`, `docs/erd.md`, `docs/business-rules.md`, `docs/requirements.md`, `docs/project-scope.md`, `docs/open-questions.md` |

> This document defines the backend module architecture, security and authorization model, core business workflows, review of the existing `api/` codebase, conflicts identified, and unresolved decisions requiring approval before implementation. It does **not** authorize creating controllers, models, routes, or application code yet.

---

## 1. Review of Existing Backend Work

An inspection of `api/` and `web/` confirms that `api/` contains a working Express 5 + TypeScript + Mongoose starter scaffold with one prototype `branch` module, while `web/` is a fresh Next.js App Router starter with no domain code.

### 1.1 Inventory and Assessment

| Path | Current state | Assessment | Action in implementation |
| --- | --- | --- | --- |
| `api/package.json` | Express `^5.3.0`, Mongoose `^9.13.1`, `cors`, `dotenv`, TypeScript `^7.0.2`, `tsx`, `nodemon`. | Sound core runtime; missing security (`helmet`, `express-rate-limit`), logging, and test tooling (`vitest`/`supertest`). | **Preserve** core dependencies; add required security and test packages as phases progress. |
| `api/tsconfig.json` | Strict mode (`strict: true`, `noImplicitReturns: true`, `noFallthroughCasesInSwitch: true`, `Node16` module resolution). | Solid TypeScript configuration. | **Preserve** as-is. |
| `api/src/server.ts` | Calls `connectDB()` then `app.listen(env.PORT)`. | Correct startup sequence. Missing graceful shutdown (`SIGTERM`/`SIGINT`), process error handlers, and unpaid booking expiry scheduling. | **Preserve** structure; enhance lifecycle handling. |
| `api/src/config/db.ts` | `mongoose.connect(env.DATABASE_URL)` with basic error log/rethrow. | Correct starting point. Needs connection options and replica-set/transaction capability awareness. | **Preserve** and harden. |
| `api/src/config/env.ts` | Loads `dotenv` and reads `PORT`, `NODE_ENV`, `DATABASE_URL` with unsafe `as string` casts. | No startup validation; missing `CORS_ORIGINS`, `TRUST_PROXY`, SSLCommerz, and future config. | **Refactor** to fail-fast TypeScript environment validation. |
| `api/src/app.ts` | Mounts `cors()`, `express.json()`, `express.urlencoded({ extended: true })`, `/api/v1`, root health route, and `globalErrorHandler`. | Express 5 router mounting and urlencoded parsing (useful for SSLCommerz POST callbacks) are good. Unconfigured `cors()` allows any origin; missing `helmet`, `trust proxy`, `requestId`, rate limiting, and 404 handler. | **Preserve** `/api/v1` and urlencoded parser; add security middleware pipeline. |
| `api/src/routes/index.ts` | Uses a `moduleRoutes` registry (`{ path, route }`) mounted on an Express `Router`. | Clean modular registration pattern. | **Preserve** this exact pattern and register the new modules here. |
| `api/src/middlewares/globalErrorHander.ts` | Returns `{ success: false, message }` using `err.statusCode || 500`. | Filename has a typo (`Hander`); exposes raw error messages and does not handle Mongoose/MongoDB errors (`CastError`, `ValidationError`, `E11000`). | **Replace/rename** to `globalErrorHandler.ts` with centralized error normalization and stable error codes. |
| `api/src/modules/branch/branch.interface.ts` | Defines `IBranch` (`branchCode`, `name`, `address`, `district`, `area`, `phone`, `createdAt`, `updatedAt`). | Field names match `docs/database-design.md`. Missing `isActive`, `deactivatedAt`, `deactivatedByUserId`. | **Preserve** existing fields; add status/deactivation fields. |
| `api/src/modules/branch/branch.model.ts` | Mongoose schema on `branches` with unique `branchCode` and `timestamps: true`. | Good baseline matching `docs/database-design.md` §14.1. | **Preserve** schema and add `isActive`, deactivation fields, and compound indexes. |
| `api/src/modules/branch/branch.service.ts` | `getAllBranches`, `createBranch`, `getBranchById` using read-then-create duplicate checks and generic `Error`. | Prototype only: race-prone duplicate check, throws HTTP-unaware `Error`, lacks pagination/filtering/update/deactivation guards. | **Refactor** with typed `AppError`, `E11000` conflict mapping, pagination, and custody/operator deactivation guards. |
| `api/src/modules/branch/branch.controller.ts` | Returns `{ success: true, data: result }`; passes raw `req.body`; returns HTTP `200` on `POST`. | Response envelope (`success`, `data`) is a good convention to keep; raw `req.body` and `200` on create must be fixed. | **Preserve** envelope style; enforce TypeScript-validated input and `201` on creation. |
| `api/src/modules/branch/branch.route.ts` | Unauthenticated `GET /`, `POST /`, `GET /:id`. | Unsafe: anyone can create branches. | **Refactor** to add `authenticate`, `authorizeRoles('ADMIN')`, and `validateRequest`. |
| `api/src/modules/parcel/` | Empty directory. | Confirms the `src/modules/<module>/<module>.*` convention. | **Populate** during implementation after approval. |
| `api/.env` | Present without `api/.gitignore`; contains `DATABASE_URL` with credentials (flagged in `docs/project-scope.md` §8.1). | **Critical security blocker.** | **Rotate** database credentials immediately and add `.gitignore` before feature work. |

---

## 2. Proposed Backend Modules and Folder Structure

### 2.1 Module Breakdown

To satisfy all 52 **Must** requirements (plus conditional `AUTH-02`, with optional `ADM-10` CSV export excluded) and every collection in `docs/database-design.md`, the backend is organized into **9 domain modules** aligned with the 8 requested functional areas plus the dedicated `pricing` rule engine required by `PUB-03`, `ADM-08`, and `pricing_rules`:

| # | Module (`src/modules/...`) | Scope & Responsibility | Collections Owned / Primary Access |
| --- | --- | --- | --- |
| 1 | **`auth`** | Better Auth session verification bridge, current user profile (`/me`), self-profile update (`AUTH-05`), password change/recovery coordination, immediate session revocation check. | `users`, `sessions`, `accounts`, `verifications` |
| 2 | **`user`** | Admin user search/filtering, operator provisioning with single active branch assignment, operator branch reassignment, user suspension/deactivation/reactivation, last-active-Admin protection. | `users`, `accounts`, `sessions`, `branches`, `audit_logs` |
| 3 | **`branch`** | *(Preserved & upgraded)* Public active branch listing & coverage lookup; Admin branch creation, update, guarded deactivation, and reactivation. | `branches`, `parcels` (guard), `users` (guard), `audit_logs` |
| 4 | **`pricing`** | Public fee calculator (`PUB-03`) using active `pricing_rules`; Admin versioned pricing rule creation and pricing history (`ADM-08`). | `pricing_rules`, `branches`, `audit_logs` |
| 5 | **`parcel`** | Customer single-parcel booking with idempotency & pricing snapshot, customer parcel list/cancel (`BOOKED`), operator branch-scoped queues and lifecycle transitions, Admin inspection, cancellation, physical-return completion, and compensating corrections. | `parcels`, `tracking_histories`, `cod_transactions`, `financial_adjustments`, `pricing_rules`, `branches`, `audit_logs` |
| 6 | **`tracking`** | Public privacy-projected tracking by `trackingId` (`PUB-04`, `TRK-04`); role-appropriate authenticated parcel timeline (`TRK-05`). | `parcels`, `tracking_histories`, `branches`, `users` |
| 7 | **`payment`** | Prepaid SSLCommerz initiation/retry (`payments`), server-to-server validation & replay-safe callbacks/IPN, customer payment history, Admin payment monitoring & late-payment reconciliation, manual refunds and prepaid pre-dispatch additional charges (`financial_adjustments`). | `payments`, `financial_adjustments`, `parcels`, `audit_logs` |
| 8 | **`cod`** | Branch-scoped operator COD list, Admin COD monitoring, remittance recording, reconciliation status updates, and audited COD adjustments. | `cod_transactions`, `parcels`, `audit_logs` |
| 9 | **`dashboard`** | Operator branch operational dashboard (`OPS-01`), Admin overview dashboard (`ADM-01`, `ADM-06`) with `Asia/Dhaka` date boundaries, and Admin audit log viewer (`ADM-09`). *(CSV export `ADM-10` excluded per client decision.)* | `parcels`, `payments`, `cod_transactions`, `financial_adjustments`, `audit_logs` |

> **Scope exclusion check:** No module or endpoint exists for pickup scheduling, receiver branch collection, rider management, GPS tracking, route optimization, barcode hardware, bulk booking, automated gateway refunds, invoicing, support tickets, or parcel-status SMS/email notifications.

### 2.2 Target `api/src/` Directory Layout

```text
api/
├── src/
│   ├── app.ts                          # Express app setup, security middlewares, /api/v1 mount, 404 & error handler
│   ├── server.ts                       # DB bootstrap, HTTP server listen, graceful shutdown, expiry job hook
│   ├── config/
│   │   ├── env.ts                      # Fail-fast TypeScript environment configuration
│   │   ├── db.ts                       # Mongoose connection + transaction/replica-set capability detection
│   │   ├── districts.ts                # Static reference list of Bangladesh's 64 districts
│   │   └── sslcommerz.ts               # SSLCommerz sandbox/live endpoint & credential adapter
│   ├── constants/
│   │   ├── roles.ts                    # CUSTOMER, OPERATOR, ADMIN, SYSTEM
│   │   ├── parcel.ts                   # Parcel statuses, transition matrix, failure reason codes
│   │   └── errorCodes.ts               # Stable machine-readable API error codes
│   ├── middlewares/
│   │   ├── requestId.ts                # Assigns X-Request-Id correlation ID
│   │   ├── rateLimiter.ts              # Route-group rate limiters (auth, tracking, callbacks, general)
│   │   ├── authenticate.ts             # Session verification + live DB user status check
│   │   ├── authorizeRoles.ts           # Deny-by-default role guard
│   │   ├── validateRequest.ts          # Typed params/query/body validation middleware
│   │   ├── branchScopeGuard.ts         # Central operator branch-isolation helper/middleware
│   │   ├── notFoundHandler.ts          # 404 handler for unmatched routes
│   │   └── globalErrorHandler.ts       # Centralized error formatter (replaces globalErrorHander.ts)
│   ├── utils/
│   │   ├── AppError.ts                 # Operational error class with HTTP status & error code
│   │   ├── sendResponse.ts             # Standard success response helper
│   │   ├── pagination.ts               # Safe page/limit/sort parser & meta builder
│   │   ├── dhakaTime.ts                # Asia/Dhaka day/month UTC boundary helpers
│   │   ├── money.ts                    # Integer poisha & gram-to-kg pricing math
│   │   ├── trackingId.ts               # Cryptographically random 12-16 char alphanumeric generator
│   │   ├── transaction.ts              # With-transaction wrapper + fallback guard if standalone MongoDB
│   │   └── auditLogger.ts              # Append-only audit_logs helper (PII-redacted)
│   ├── routes/
│   │   └── index.ts                    # Preserved moduleRoutes registry mounted at /api/v1
│   └── modules/
│       ├── auth/                       # auth.route.ts, controller, service, validation
│       ├── user/                       # user.route.ts, controller, service, model, interface, validation
│       ├── branch/                     # Existing branch.* upgraded + branch.validation.ts
│       ├── pricing/                    # pricing.route.ts, controller, service, model, interface, validation
│       ├── parcel/                     # parcel.route.ts, controller, service, model, interface, validation
│       ├── tracking/                   # tracking.route.ts, controller, service, model, interface, validation
│       ├── payment/                    # payment.route.ts, controller, service, payment.model, adjustment.model, validation
│       ├── cod/                        # cod.route.ts, controller, service, model, interface, validation
│       └── dashboard/                  # dashboard.route.ts, controller, service, audit.model, validation
└── tests/                              # Unit, integration, RBAC, branch-isolation, concurrency & payment tests
```

---

## 3. Authentication and Authorization Strategy

### 3.1 Authentication Architecture (Better Auth in Next.js + Express Verification)

- **Identity Owner (`CONF-API-01` Approved):** Better Auth runs inside the **Next.js (`web/`)** application (`/api/auth/*`)—not on the Express backend. Better Auth owns customer signup, email/password login, password change/reset (`verifications`), optional Google OAuth (`AUTH-01`, `AUTH-02`, `PUB-05`), credential `accounts`, and `sessions`.
- **Canonical User Record:** `users` is the shared MongoDB collection extended with application fields (`role`, `status`, `branchId`, `phone`, `branchAssignedAt`, `suspendedAt`, `deactivatedAt`, `statusReason`).
- **Public Registration Lock (`AUTH-03`):** Better Auth signup hooks in Next.js **always** force `role: "CUSTOMER"`, `status: "ACTIVE"`, and `branchId: null`, rejecting or ignoring any client-supplied privilege fields. Staff (`OPERATOR`, `ADMIN`) cannot register publicly.
- **Staff Onboarding (`AUTH-04`, `ADM-03`):** `OPERATOR` accounts are created solely via the Admin Express endpoint `POST /api/v1/admin/operators`. Express authenticates and authorizes the Admin, validates the payload, then calls a secret-protected Next.js internal route that invokes Better Auth's `signUpEmail` so password hashing and credential creation stay inside Better Auth. Express then sets `role: "OPERATOR"`, `status`, and `branchId` on the user document and deletes the auto-created sign-up session. Sessions are also created only for `ACTIVE` users via a Better Auth database hook.
- **No Stale Session Cache:** Better Auth cookie caching in Next.js must remain disabled (or bypassed by Express) so suspension/deactivation takes effect immediately (`AUTH-07`).
- **JWT Issuance (`better-auth` `jwt` Plugin):** Better Auth in Next.js exposes `/api/auth/jwks` and issues short-lived asymmetric JWTs (`15m`, `/api/auth/token`) containing `sub`, `email`, and `role`.
- **Per-Request Live Verification in Express (`jose` JWKS + Live DB Check — `AUTH-07`, `NFR-SEC-04`):**
  1. `authenticate` extracts the JWT from the `Authorization: Bearer <token>` header.
  2. It verifies the JWT signature, expiration, issuer (`BETTER_AUTH_URL`), and audience using `jose` (`createRemoteJWKSet` against `BETTER_AUTH_JWKS_URL` + `jwtVerify`).
  3. Using `payload.sub`, it queries the **current** `users` document in MongoDB (never trusting JWT claims alone for `role`, `status`, or `branchId`).
  4. If the user does not exist or `user.status !== "ACTIVE"` (`SUSPENDED` or `DEACTIVATED`), access is immediately rejected (`401` / `403` with `AUTH_ACCOUNT_INACTIVE`) and remaining sessions are purged from `sessions`.
  5. If `user.role === "OPERATOR"`, it verifies `user.branchId` is non-null.
  6. Attaches `req.user = { id, role, status, branchId, email, name, phone, image }` to the request context.

### 3.2 Role-Based Access Control (RBAC)

Authorization is **deny-by-default** on every `/api/v1` route. Public endpoints must be explicitly marked public; all others require `authenticate` followed by `authorizeRoles(...)`:

| Role | Permitted Scope | Explicitly Forbidden |
| --- | --- | --- |
| **Visitor (Unauthenticated)** | Health check, active branch list/details, active pricing & fee calculator, public tracking by `trackingId`, customer signup/login/password recovery (Better Auth). | Any customer, operator, payment, COD, user, or admin data/action. |
| **`CUSTOMER`** | Self-profile (`GET/PATCH /auth/me`), book single parcel, view/search/filter own parcels, view customer-safe tracking timeline for own parcel, cancel own parcel while `BOOKED` and unpaid, initiate/retry/verify own prepaid payment, view own payment attempts and manual refunds. *(Signup, login, Google OAuth, password change/reset handled in Next.js Better Auth.)* | Seeing any other customer's parcels/payments, accessing operator or admin routes, modifying `role`/`status`/`branchId`, cancelling after payment or origin receipt, accessing internal operator notes or staff identities. |
| **`OPERATOR`** | Branch-scoped parcel queues (`booked_here`, `incoming`, `destined_here`, `at_branch`), parcel operational transitions restricted to their branch stage (`receive-origin`, `verify-weight`, `dispatch`, `receive-destination`, `out-for-delivery`, `deliver`, `fail-delivery`, `return-to-sender`), branch-scoped COD view, branch operational dashboard (`OPS-01`). | Accessing or mutating parcels unrelated to `req.user.branchId`, cancelling any parcel, viewing company-wide revenue/payments, managing users/branches/pricing, recording manual refunds, viewing audit logs, backdating events. |
| **`ADMIN`** | Full network visibility across users, branches, pricing, parcels, payments, financial adjustments, COD, dashboards, and audit logs; user/operator lifecycle management; branch create/update/deactivate/reactivate; pricing rule versioning; non-terminal parcel cancellation with reason; manual refunds/additional charges; COD remittance & reconciliation; compensating tracking corrections. | Disabling the last active Admin (`BR-ACC-13`), deleting operational/financial records (`BR-DATA-01`), silently mutating tracking events or payment/COD history, bypassing audit logging (`BR-ACC-14`). |

### 3.3 Branch-Level Data Isolation (`OPS-09`, `BR-ACC-19`, `SEC-02`)

Branch isolation is enforced centrally on the server in `branchScopeGuard` and service queries—never via client-passed `branchId` parameters:

1. **Derived Scope Only:** For `OPERATOR`, `branchId` is read strictly from `req.user.branchId` (loaded fresh from `users`). Any `branchId` query/body filter supplied by an operator that differs from `req.user.branchId` is ignored or rejected (`403`).
2. **Read Isolation (`parcels` & `cod_transactions`):**
   - Parcel reads inject the mandatory MongoDB filter:
     `{ $or: [{ originBranchId: operatorBranchId }, { destinationBranchId: operatorBranchId }, { currentCustodyBranchId: operatorBranchId }] }`.
   - Operator queue filters (`at_branch`, `incoming`, `booked_here`, `destined_here`) narrow within those three fields:
     - `at_branch`: `currentCustodyBranchId === operatorBranchId`
     - `incoming`: `destinationBranchId === operatorBranchId && status === 'IN_TRANSIT'`
     - `booked_here`: `originBranchId === operatorBranchId`
     - `destined_here`: `destinationBranchId === operatorBranchId`
   - COD reads inject `{ branchId: operatorBranchId }`.
3. **Action Isolation (State + Branch Matrix):** Every parcel transition service checks **both** the parcel's required prior state and the operator's required branch role:

| Operation | Allowed Prior State(s) | Required Branch Match (`req.user.branchId`) |
| --- | --- | --- |
| `receive-origin` | `BOOKED` | `parcel.originBranchId` |
| `verify-weight` | `RECEIVED_AT_ORIGIN` | `parcel.originBranchId` |
| `dispatch` | `RECEIVED_AT_ORIGIN` | `parcel.originBranchId` |
| `receive-destination` | `IN_TRANSIT` | `parcel.destinationBranchId` |
| `out-for-delivery` | `RECEIVED_AT_DESTINATION`, `DELIVERY_FAILED` | `parcel.currentCustodyBranchId` (which equals `destinationBranchId`, or `originBranchId` for same-branch at origin—see note) |
| `deliver` | `OUT_FOR_DELIVERY` | `parcel.currentCustodyBranchId` (equals `destinationBranchId`) |
| `fail-delivery` | `OUT_FOR_DELIVERY` | `parcel.currentCustodyBranchId` (equals `destinationBranchId`) |
| `return-to-sender` | `DELIVERY_FAILED` (`deliveryAttemptCount === 3`) | `parcel.currentCustodyBranchId` (equals `destinationBranchId`) |

4. **Non-Enumerating Errors (`BR-ACC-22`):** When an operator requests a parcel ID outside their branch scope, or a customer requests another customer's parcel/payment ID, the API returns `404 NOT_FOUND` ("Parcel not found or access denied") rather than `403` to prevent resource existence enumeration.

### 3.4 Customer Ownership & Last-Active-Admin Guards

- **Customer Ownership (`BR-ACC-20`):** Every customer parcel, payment, and refund query injects `{ customerId: req.user.id }`. Single-resource fetches verify `resource.customerId.equals(req.user.id)` and return `404` otherwise.
- **Last-Active-Admin Protection (`BR-ACC-13`):** Before changing an `ADMIN` user's status to `SUSPENDED` or `DEACTIVATED`, the service runs inside a transaction (or guarded atomic count check) verifying `countDocuments({ role: 'ADMIN', status: 'ACTIVE', _id: { $ne: targetUserId } }) >= 1`. If zero other active Admins remain, it rejects with `409 CONFLICT` (`LAST_ACTIVE_ADMIN`).

---

## 4. Core Business Logic Specifications

### 4.1 Parcel Booking & Pricing Snapshot (`CUS-01`, `BR-PRC-01`–`22`, `BR-DATA-04`)

1. **Idempotency First:** Client supplies `bookingIdempotencyKey` (UUID/opaque string). On `POST /api/v1/parcels`, check `{ customerId, bookingIdempotencyKey }`. If found, return the existing parcel (`200 OK` with `idempotentReplay: true` or matching payload) without creating duplicates.
2. **Branch & Weight Validation:**
   - Verify `originBranchId` and `destinationBranchId` both exist and have `isActive: true`.
   - Load the single active `pricing_rules` document (`isActive: true`).
   - Validate `declaredWeightGrams` is a positive integer within `[minWeightGrams, maxWeightGrams]` when configured (`Q-CONF-01`).
   - If `paymentMethod === 'PREPAID'`, force/require `codAmountPoisha === 0`. If `paymentMethod === 'COD'`, validate `codAmountPoisha >= 0` (and within `Q-CONF-03` limits once configured).
3. **Server-Side Fee Calculation (Integer Poisha & Grams):**
   - `isDhakaRoute = dhakaDistricts.includes(originBranch.district) && dhakaDistricts.includes(destinationBranch.district)`
   - `basePoisha = isDhakaRoute ? rule.dhakaBasePoisha : rule.outsideDhakaBasePoisha`
   - `extraKg = Math.max(0, Math.ceil((declaredWeightGrams - rule.includedWeightGrams) / 1000))`
   - `deliveryChargePoisha = basePoisha + (extraKg * rule.extraKgRatePoisha)`
   - Client-submitted prices are never accepted.
4. **Atomic Creation:** Inside a MongoDB transaction (or compensating sequence if replica set is unavailable):
   - Generate a cryptographically random 12–16 character uppercase alphanumeric `trackingId` (retry on rare `E11000` collision).
   - Insert `parcels` with `status: 'BOOKED'`, `currentCustodyBranchId: null`, `chargeableWeightGrams: declaredWeightGrams`, `deliveryChargePoisha`, `pricingSnapshot`, `paymentStatus: paymentMethod === 'PREPAID' ? 'UNPAID' : 'NOT_APPLICABLE'`, `lastEventSequence: 1`.
   - Insert initial `tracking_histories` record (`sequence: 1`, `eventType: 'STATUS_CHANGE'`, `fromStatus: null`, `toStatus: 'BOOKED'`, `actorUserId: customerId`, `actorRole: 'CUSTOMER'`, `actorBranchId: null`, `occurredAt: now`).
   - If `paymentMethod === 'COD'`, insert `cod_transactions` with `branchId: destinationBranchId`, `expectedDeliveryChargePoisha: deliveryChargePoisha`, `expectedCodAmountPoisha: codAmountPoisha`, `expectedCollectionPoisha: deliveryChargePoisha + codAmountPoisha`, `status: 'PENDING'`, `reconciliationStatus: 'PENDING'`.

### 4.2 Parcel Status Transitions & Concurrency Control (`BR-LIFE-01`–`14`)

- Every transition executes atomically using a conditional `findOneAndUpdate` matching `{ _id: parcelId, status: expectedFromStatus }` (plus branch/ownership predicate) and incrementing `lastEventSequence` by 1, combined with inserting the `tracking_histories` event inside a MongoDB session/transaction.
- If the conditional update matches zero documents, re-read to distinguish `404 NOT_FOUND` vs `409 INVALID_TRANSITION` (e.g., concurrent operator action or terminal state `DELIVERED` / `RETURN_TO_SENDER` / `CANCELLED`).
- **Terminal States:** `DELIVERED`, `RETURN_TO_SENDER`, and `CANCELLED` permit zero outgoing `STATUS_CHANGE` transitions.

### 4.3 Tracking History Creation (`BR-TRK-01`–`11`)

- Every status transition inserts one immutable `tracking_histories` document (`sequence = parcel.lastEventSequence + 1`).
- Non-status events (`WEIGHT_VERIFIED`, `CANCELLATION_RETURN_COMPLETED`, `CORRECTION`) also increment `lastEventSequence` atomically and insert into `tracking_histories` without changing `parcels.status`.
- `occurredAt` is always set by the server in UTC; client timestamps are rejected.
- **Public Projection (`GET /api/v1/tracking/:trackingId`):** Uses an explicit allow-list returning only `trackingId`, `status`, `expectedDeliveryDate`, origin/destination broad location (`district`, `branchName`), and timeline entries `{ sequence, eventType, toStatus, occurredAt, location: { district, branchName } }`. Strictly strips `sender`, `receiver`, addresses, phones, emails, `codAmountPoisha`, `paymentStatus`, `actorUserId`, `actorRole`, and `note`.
- **Customer Projection (`GET /api/v1/parcels/:id/tracking` for `CUSTOMER`):** Shows customer's parcel timeline with event statuses, timestamps, branch names/districts, and safe failure/cancellation reasons, while stripping internal `actorUserId` staff identities and internal operator `note` fields (`BR-TRK-08`, `TRK-05`).
- **Internal Projection (`OPERATOR` scoped / `ADMIN`):** Shows full auditable timeline including `actorUserId`, `actorRole`, `actorBranchId`, `reasonCode`, `note`, and `metadata`.

### 4.4 Weight Verification & Branch-to-Branch Transfer (`OPS-03`–`05`, `BR-PRC-10`)

1. **Origin Receipt (`T-01`):** Origin operator receives physical parcel: `BOOKED → RECEIVED_AT_ORIGIN`, sets `currentCustodyBranchId = originBranchId`, `receivedAtOriginAt = now`.
2. **Pre-Dispatch Weight Verification (`RECEIVED_AT_ORIGIN`):**
   - Origin operator (or Admin) submits `verifiedWeightGrams`.
   - Server sets `verifiedWeightGrams` and `chargeableWeightGrams = verifiedWeightGrams` (never mutating `deliveryChargePoisha` or `pricingSnapshot`), appends `WEIGHT_VERIFIED` event, and computes the effective delivery charge using the parcel's `pricingSnapshot` rates.
   - **Admin-Only Financial Resolution (`CONF-API-02`):** Operators **cannot** create `financial_adjustments` or `cod_transactions.adjustments`. If the effective charge differs from the booking snapshot:
     - **If PREPAID and effective charge > net prepaid paid:** Parcel dispatch remains blocked until an **`ADMIN`** records and completes a manual `ADDITIONAL_CHARGE` (`POST /api/v1/payments/adjustments/additional-charges` + `PATCH .../complete`).
     - **If PREPAID and effective charge < net prepaid paid:** **`ADMIN`** records a manual `REFUND` (`POST /api/v1/payments/adjustments/refunds`); dispatch is not blocked.
     - **If COD and effective charge differs:** **`ADMIN`** records the revised expected collection via `POST /api/v1/cod/:id/adjustments` before dispatch.
3. **Dispatch (`T-03` / `T-04`):**
   - **Prepaid Dispatch Guard (`BR-PAY-03`, `WF-01`):** For `PREPAID`, verify `parcels.paymentStatus === 'PAID'`, net prepaid paid covers the effective delivery charge for `chargeableWeightGrams`, and zero `ADDITIONAL_CHARGE` adjustments remain in `RECORDED` status. Reject with `409 PREPAID_PAYMENT_REQUIRED` if unpaid or underpaid.
   - **Branch Routing:**
     - If `originBranchId !== destinationBranchId` (`T-03`): Transition `RECEIVED_AT_ORIGIN → IN_TRANSIT`, set `dispatchedAt = now`, keep `currentCustodyBranchId` null or in-transit state per `database-design.md` §6.1/§6.2 (`currentCustodyBranchId` becomes `null` during `IN_TRANSIT` until destination receipt—note: `BR-LIFE-12` states an `IN_TRANSIT` parcel is not in destination custody until receipt!).
     - If `originBranchId === destinationBranchId` (`T-04`, same-branch shortcut): Skip `IN_TRANSIT` and `RECEIVED_AT_DESTINATION`; transition `RECEIVED_AT_ORIGIN → OUT_FOR_DELIVERY`, set `outForDeliveryAt = now`, `outForDeliveryByUserId = req.user.id`, custody remains at the branch.
4. **Destination Receipt (`T-05`):** Destination operator receives incoming parcel: `IN_TRANSIT → RECEIVED_AT_DESTINATION`, sets `currentCustodyBranchId = destinationBranchId`, `receivedAtDestinationAt = now`.

### 4.5 Delivery Attempts, Failed Delivery & Return to Sender (`OPS-06`–`10`, `BR-FAIL-01`–`11`)

1. **Out for Delivery (`T-06`, `T-09`):** Destination operator moves `RECEIVED_AT_DESTINATION` (or `DELIVERY_FAILED` when `deliveryAttemptCount < 3`) → `OUT_FOR_DELIVERY`, recording `outForDeliveryByUserId` and `outForDeliveryAt`.
2. **Delivery Confirmation (`T-07`):**
   - Requires `receiverName` (`BR-LIFE-13`: no photo, signature, or OTP).
   - **COD Full-Collection Guard (`BR-COD-06`, `BR-COD-18`):** If `paymentMethod === 'COD'`, payload must include `collectedAmountPoisha`, and server enforces `collectedAmountPoisha === codTransaction.expectedCollectionPoisha`. Any shortfall or missing amount returns `422 COD_AMOUNT_MISMATCH`.
   - Atomically sets `parcels.status = 'DELIVERED'`, `deliveredAt = now`, `currentCustodyBranchId = null`, appends `STATUS_CHANGE` event (storing `receiverName` in `metadata`), and for COD sets `cod_transactions.status = 'COLLECTED'`, `collectedAmountPoisha`, `collectedByUserId`, `collectedAt`.
3. **Failed Delivery (`T-08`):**
   - Requires allow-listed `reasonCode` and optional `note`.
   - Enforces `deliveryAttemptCount < 3`. Increments `deliveryAttemptCount` (`1`, `2`, or `3`), transitions `OUT_FOR_DELIVERY → DELIVERY_FAILED`, retains `currentCustodyBranchId = destinationBranchId`, and appends `STATUS_CHANGE` event with `metadata: { attemptNumber }`.
4. **Return to Sender (`T-10`):**
   - Allowed **only** when `status === 'DELIVERY_FAILED'` and `deliveryAttemptCount === 3` (a 4th `out-for-delivery` attempt is rejected with `409 MAX_DELIVERY_ATTEMPTS_REACHED`).
   - Transitions `DELIVERY_FAILED → RETURN_TO_SENDER`, sets `returnedAt = now`, appends `STATUS_CHANGE` event, and if `paymentMethod === 'COD'` sets `cod_transactions.status = 'CANCELLED'`.

### 4.6 Prepaid Payment Verification & SSLCommerz Webhook/Callback Handling (`PAY-01`–`10`)

1. **Booking-First Initiation & Retry (`POST /api/v1/payments/initiate`):**
   - Verifies parcel belongs to `req.user.id`, `paymentMethod === 'PREPAID'`, `status` is non-terminal (and not expired past 24h while `BOOKED`), and `paymentStatus === 'UNPAID'`.
   - Checks `idempotencyKey`: if an attempt with that key already exists, returns it without creating a duplicate gateway session.
   - Rejects if any attempt for the parcel is already `SUCCESS` (`409 PARCEL_ALREADY_PAID`).
   - Before creating a new attempt, checks if any prior `INITIATED`/`PENDING` attempt exists and optionally verifies its status with SSLCommerz Transaction Query API to avoid double charging if a callback was delayed.
   - Creates `payments` document (`attemptNumber = max + 1`, `amountPoisha = parcel.deliveryChargePoisha`, `currency: 'BDT'`, `status: 'INITIATED'`, unique `providerTransactionId` / `tran_id` generated server-side), calls SSLCommerz Session API with fixed allow-listed backend callback URLs (`success`, `fail`, `cancel`, `ipn`), updates status to `PENDING`, and returns `gatewayUrl`.
2. **Server-to-Server Verification (`success` callback & `ipn` webhook):**
   - Neither browser redirect nor IPN body alone marks a payment as `SUCCESS`.
   - Extract `tran_id` and `val_id` from the gateway POST payload, look up the `payments` record by `providerTransactionId` (or attempt ID), and verify it exists.
   - Call SSLCommerz **Order Validation API** (`val_id`, `store_id`, `store_passwd`) server-to-server.
   - Strictly verify:
     1. Gateway validation status is `VALID` or `VALIDATED`.
     2. Gateway `tran_id` matches the stored attempt.
     3. Gateway `currency_type` (or `currency`) is `BDT`.
     4. Gateway `amount` (converted to integer poisha) equals `payment.amountPoisha` exactly (and `currency_amount` matches).
   - **Idempotent & Replay-Safe Update:**
     - If `payment.status === 'SUCCESS'`, treat as a no-op (`200` for IPN / redirect to success page for browser callback).
     - Otherwise, atomically update `payment.status = 'SUCCESS'`, `providerValidationId`, `validatedAt`, `completedAt`.
     - Enforce the partial unique index `{ parcelId: 1, status: 'SUCCESS' }`: if another attempt on the same parcel already won the race, flag the duplicate for Admin reconciliation (`reconciliationStatus: 'REQUIRED'`, `audit_logs`) rather than overwriting or silently ignoring (`PAY-05`).
     - **Late Payment After Cancellation/Terminal State (`PAY-10`, `BR-PAY-11`):** Check parcel `status`. If `BOOKED` / non-terminal, set `parcels.paymentStatus = 'PAID'` and `paidAmountPoisha = payment.amountPoisha` (never changing `parcels.status`!). If `parcel.status` is `CANCELLED`, `DELIVERED`, or `RETURN_TO_SENDER`, set `payment.reconciliationStatus = 'REQUIRED'` and log an audit warning without reopening the parcel.
   - Browser `success`/`fail`/`cancel` callbacks respond with `303 See Other` redirecting to fixed allow-listed `WEB_URL` payment result routes (never accepting a client-supplied redirect URL to prevent open redirects `SEC-18`).
   - Fail/cancel handlers update `INITIATED`/`PENDING` attempts to `FAILED`/`CANCELLED` **only** via conditional update `{ _id, status: { $in: ['INITIATED', 'PENDING'] } }`, guaranteeing a late fail/cancel notification can never downgrade a `SUCCESS` attempt (`BR-PAY-22`).
3. **24-Hour Unpaid Expiry (`PAY-08`, `T-12`):**
   - Applies **only** to `PREPAID` parcels where `status === 'BOOKED'`, `paymentStatus === 'UNPAID'`, and `createdAt <= now - 24h` (and no active `SUCCESS` payment).
   - Executed via a periodic background sweep (e.g., interval/cron inside worker/server) **and** guarded on-demand before `receive-origin` or `payments/initiate` so an expired `BOOKED` parcel is transitioned to `CANCELLED` (`actorRole: 'SYSTEM'`) with `tracking_histories` event before any stale action succeeds.

### 4.7 COD Collection, Remittance & Corrections (`BR-COD-01`–`18`)

- **Creation:** Created at booking (`status: 'PENDING'`, `reconciliationStatus: 'PENDING'`).
- **Collection (`DELIVERED`):** Recorded atomically when destination operator confirms delivery with exact full `expectedCollectionPoisha`.
- **Remittance & Reconciliation:** Admin records cash handover (`remittedAmountPoisha`, `remittedAt`, `remittedByUserId`), sets `status: 'REMITTED'`, and records `reconciliationStatus` (`MATCHED` when remitted equals collected, `DISCREPANCY` when different, or `RESOLVED` after an audited correction).
- **Corrections:** Admin appends entries to `cod_transactions.adjustments` with required `reason` and creates an `audit_logs` record; `collectedAmountPoisha` and historical `adjustments` are never overwritten.
- **Sender Payout:** Handled manually outside the application (`BR-COD-09`).

### 4.8 Parcel Cancellation (`BR-CAN-01`–`10`)

- **Customer Cancellation (`T-02` + Updated Approval):** Allowed **only** while `status === 'BOOKED'`, `customerId === req.user.id`, **and before payment** (`paymentStatus !== 'PAID'`, i.e., `UNPAID` for Prepaid or `NOT_APPLICABLE` for COD). Sets `status: 'CANCELLED'`, `cancelledAt`, `cancellation: { reason, byUserId, physicalReturnRequired: false }`, appends `STATUS_CHANGE` event, and sets `cod_transactions.status = 'CANCELLED'` if COD. Rejected with `409` if already `PAID` or received at origin.
- **Admin Cancellation (`T-11`):** Allowed for any non-terminal status (`BOOKED`, `RECEIVED_AT_ORIGIN`, `IN_TRANSIT`, `RECEIVED_AT_DESTINATION`, `OUT_FOR_DELIVERY`, `DELIVERY_FAILED`) with a required `reason` (3–500 chars) and `audit_logs` entry.
  - Sets `physicalReturnRequired: true` when cancelled from `IN_TRANSIT`, `RECEIVED_AT_DESTINATION`, `OUT_FOR_DELIVERY`, or `DELIVERY_FAILED`.
  - Sets `cod_transactions.status = 'CANCELLED'` if COD.
  - Physical return completion is later recorded by `ADMIN` via `POST /api/v1/parcels/:id/complete-cancellation-return`, which appends `CANCELLATION_RETURN_COMPLETED` and sets `cancellation.physicalReturnCompletedAt` without leaving the terminal `CANCELLED` status.
  - Prepaid refunds after cancellation are recorded manually by Admin via `POST /api/v1/payments/adjustments/refunds` (`Q-CONF-04`).

---

## 5. Identified Conflicts and Unresolved Decisions

### 5.1 Conflicts Between Requirements, Database Design, and Existing Code

| ID | Conflict / Tension Found | Affected Docs / Code | Recommended Resolution (Requires Approval) |
| --- | --- | --- | --- |
| **CONF-API-01** | **Better Auth runtime host & Express session sharing:** `project-scope.md` §7.2 depicts Next.js holding Better Auth (`Better Auth session / token -> Express API`), whereas `database-design.md` requires Express to validate active sessions and enforce immediate suspension revocation (`AUTH-07`). | `docs/project-scope.md` §7.2, `docs/database-design.md` §15.3 | **RESOLVED (Approved):** Better Auth runs in **Next.js (`web/`)**, sharing the MongoDB cluster with cookie-cache disabled; Express validates `sessions` + live `users` directly in MongoDB on every request. *(Confirm `ObjectId` vs string ID behavior during Phase 1 spike.)* |
| **CONF-API-02** | **Who may resolve pre-dispatch weight differences (`OPERATOR` vs `ADMIN`):** `database-design.md` §7.1 gives `ADMIN` only, while `BR-PRC-10` and §9.5/§10.2 say *"Admin or authorised staff"*. | `docs/business-rules.md` §2.2, `docs/database-design.md` §7.1, §9.5, §10.2 | **RESOLVED (Approved):** Managed by **`ADMIN` only**. Origin `OPERATOR` may verify weight (`verify-weight`), while `financial_adjustments` and `cod_transactions.adjustments` are `ADMIN`-only. |
| **CONF-API-03** | **Who may record COD remittance (`ADMIN` vs `OPERATOR`):** `database-design.md` §10.4 says *"Admin or authorised staff"*, while `SEC-17` warns against operator self-certification. | `docs/database-design.md` §10.4, `docs/requirements.md` `SEC-17` | **RESOLVED (Approved):** **`ADMIN` only** for COD remittance (`remit`) and reconciliation (`reconcile`). |
| **CONF-API-04** | **Existing `branch` module conflicts with API standards:** `api/src/modules/branch/*` currently allows unauthenticated `POST /api/v1/branches`, returns HTTP `200` instead of `201`, passes raw `req.body`, uses a race-prone duplicate check, and lacks `isActive` filtering. | `api/src/modules/branch/*`, `docs/database-design.md` §14.1 | Refactor `branch` in Phase 1/2 to enforce `ADMIN` auth on writes, typed input validation, `201 Created`, `E11000` -> `409 Conflict`, pagination, and `isActive` filtering for non-Admins. |
| **CONF-API-05** | **Same-branch parcel `OUT_FOR_DELIVERY` permission (`T-04` vs §8.2):** For same-branch parcels (`originBranchId === destinationBranchId`), `T-04` transitions `RECEIVED_AT_ORIGIN → OUT_FOR_DELIVERY`. Since origin and destination are identical, `originBranchId === destinationBranchId === currentCustodyBranchId`, so branch scope works cleanly—but dispatch (`POST /parcels/:id/dispatch`) must return either `IN_TRANSIT` or `OUT_FOR_DELIVERY` depending on `originBranchId.equals(destinationBranchId)`. | `docs/business-rules.md` §10.4, `docs/database-design.md` §8.2 | Documented on `POST /api/v1/parcels/:id/dispatch`: branch operator calls `dispatch`, and the server deterministically selects `OUT_FOR_DELIVERY` when `originBranchId === destinationBranchId` (setting `outForDeliveryAt` and `outForDeliveryByUserId`) or `IN_TRANSIT` otherwise. |
| **CONF-API-06** | **Customer cancellation timing vs Admin cancellation / physical return:** Client approved *"cancel by customer only before payment."* This narrows `BR-CAN-01`/`CUS-04` (which allowed customer cancellation while `BOOKED` even if prepaid was `PAID`). Additionally, `complete-cancellation-return` (`database-design.md` §6.5) applies only if Admin in-transit cancellation (`ADM-05`/`T-11`) remains active. | `docs/business-rules.md` `BR-CAN-01`, `BR-CAN-03`, `docs/database-design.md` §6.5 | **Customer rule updated:** Customer may cancel only while `BOOKED` **and** `paymentStatus !== 'PAID'`. **Needs final confirmation:** Whether Admin retains `T-11` non-terminal/in-transit cancellation (and `ADMIN`-only `complete-cancellation-return`), or if cancellation is exclusively customer-before-payment. |
| **CONF-API-07** | **Profile picture upload mechanism (`AUTH-05`):** No storage provider was specified in the tech stack. | `docs/requirements.md` `AUTH-05`, `SEC-11`, `docs/open-questions.md` | **RESOLVED (Approved):** Frontend (`web/`) uploads profile pictures via ImgBB API key and sends the resulting HTTPS ImgBB URL in `PATCH /api/v1/auth/me` (validated against ImgBB HTTPS domains). |
| **CONF-API-08** | **Support contact info (`PUB-01`):** Landing page requires support contact info, with no CMS/settings collection in `docs/database-design.md`. | `docs/requirements.md` `PUB-01`, `docs/database-design.md` §3 | Serve support contact details from environment/static frontend config, avoiding an unapproved DB collection. |
| **ADM-10** | **Simple CSV export (`SHOULD` requirement):** `requirements.md` listed simple CSV export as optional. | `docs/requirements.md` `ADM-10`, `docs/project-scope.md` §5 | **RESOLVED (Excluded):** Not needed; removed from the API specification. |

### 5.2 Unresolved Client Business Decisions (`Q-CONF-01`–`Q-CONF-08`)

Per `docs/open-questions.md`, no business policy is invented in this API specification for the eight open client confirmations. Endpoints and validation schemas remain configurable for these items:

1. **`Q-CONF-01` — Dhaka Boundary & Weight Limits:** Exact districts in `pricing_rules.dhakaDistricts` (default seeded as `["Dhaka"]`), `minWeightGrams`, `maxWeightGrams`, and confirmation of ৳60/৳120/+৳20 rates.
2. **`Q-CONF-02` — VAT, SSLCommerz Fee, COD & Return Charges:** Whether prices include VAT, who bears the SSLCommerz fee, and whether COD handling or `RETURN_TO_SENDER`/redelivery charges apply.
3. **`Q-CONF-03` — COD Limits, Payout & Cash-Holding Rules:** Min/max `codAmountPoisha` at booking, manual sender payout schedule, and branch cash-holding thresholds.
4. **`Q-CONF-04` — Refund Policy & Cancellation Charges:** Refund percentages by cancellation stage, cancellation fees, gateway-fee retention, and whether `approvedByUserId` requires a second Admin approval.
5. **`Q-CONF-05` — Real Branch Data & Coverage:** Production branch codes, names, addresses, districts, areas, and phone numbers.
6. **`Q-CONF-06` — External Credentials & Hosting:** SSLCommerz store ID/password & callback URLs, optional Google OAuth credentials, transactional email provider/domain (for `PUB-05` password reset), hosting/domain, backup retention, and support contact info (`PUB-01`).
7. **`Q-CONF-07` — Budget & Dates:** Project timeline, demo, UAT, and launch dates.
8. **`Q-CONF-08` — Legal, Retention & Compliance:** Privacy policy, terms, refund policy, TTL/retention periods for PII, `audit_logs`, `tracking_histories`, and `sessions`, and data-residency rules.

### 5.3 Pending Technical Confirmations

- **MongoDB Replica Set Support:** Confirm whether development and production MongoDB instances run as replica sets (enabling multi-document transactions) or standalone (requiring the compensating atomic conditional update path).
- **24-Hour Expiry Mechanism (`PAY-08`):** Confirm whether the periodic unpaid booking expiry sweep runs inside the Express process (`node-cron` / interval) or via an external scheduler calling an internal job/script, paired with on-demand expiry checks.
- **Admin In-Transit Cancellation Clarification (`CONF-API-06`):** Confirm whether Admin retains `T-11` cancellation for paid/in-transit parcels (`ADM-05`, with `ADMIN`-only `complete-cancellation-return`), alongside the approved rule that customers cancel only while `BOOKED` and unpaid.

---

*End of backend architecture specification.*
