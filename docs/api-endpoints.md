# ParcelPro — REST API Endpoints Reference

| Item | Value |
| --- | --- |
| Document | Complete REST API endpoint contracts (`/api/v1`) |
| Project | ParcelPro — simple branch-based courier management |
| Base path | `/api/v1` |
| Status | **Design reference — RBAC and operator administration implemented; parcel/payment modules pending** |
| Companion documents | `docs/api-design.md`, `docs/backend-architecture.md`, `docs/database-design.md`, `docs/business-rules.md` |

> All endpoints use the standard success/error envelopes, status codes, pagination, and TypeScript boundary validation rules defined in `docs/api-design.md`. All money values use **integer poisha** (`1 BDT = 100 poisha`), weights use **integer grams**, and timestamps use **UTC ISO-8601**.

---

## Implementation status (RBAC milestone)

The role-based access control and operator-administration slice is implemented. These routes are live:

| Method | Endpoint | Allowed Roles | Status |
| --- | --- | --- | --- |
| `GET` | `/api/v1/health` | Public | Implemented |
| `GET` / `PATCH` | `/api/v1/auth/me` | `CUSTOMER`, `OPERATOR`, `ADMIN` | Implemented |
| `GET` | `/api/v1/dashboard/admin` | `ADMIN` | Implemented |
| `GET` | `/api/v1/dashboard/operator` | `OPERATOR` | Implemented |
| `GET` / `POST` | `/api/v1/admin/operators` | `ADMIN` | Implemented |
| `GET` / `PATCH` | `/api/v1/admin/operators/:id` | `ADMIN` | Implemented |
| `PATCH` | `/api/v1/admin/operators/:id/status` | `ADMIN` | Implemented |
| `GET` | `/api/v1/admin/branches` | `ADMIN` | Implemented |
| `GET` | `/api/v1/branches`, `/api/v1/branches/:id` | Public | Implemented (active branches only) |
| `POST` | `/api/v1/branches` | `ADMIN` | Implemented |

Notes:

- The implemented operator routes use `/admin/operators`, superseding the earlier `/users/operators` sketch in section 4.
- Operator credentials are created through Better Auth's `signUpEmail` via a secret-protected Next.js internal route; Express never hashes passwords or writes credential records directly.
- Public sign-up always creates a `CUSTOMER`; `role`, `status`, and `branchId` are not client-writable.
- Suspended or deactivated accounts cannot create sessions, and all existing sessions are revoked on status change.
- Parcel, payment, pricing, and tracking endpoints in this document remain design targets and are not implemented in this milestone.

---

## 1. Endpoint Index

| Module | Method | Endpoint | Auth | Allowed Roles | Purpose |
| --- | --- | --- | --- | --- | --- |
| **System** | `GET` | `/api/v1/health` | Public | Visitor, Any | API and database health check. |
| **Auth** | `GET` | `/api/v1/auth/me` | Required | `CUSTOMER`, `OPERATOR`, `ADMIN` | Get current active user profile and branch assignment. |
| **Auth** | `PATCH` | `/api/v1/auth/me` | Required | `CUSTOMER`, `OPERATOR`, `ADMIN` | Update own allowed profile fields (`name`, `phone`, ImgBB `image` URL). |
| **User** | `GET` | `/api/v1/users` | Required | `ADMIN` | Search, filter, and paginate users. |
| **User** | `GET` | `/api/v1/users/:id` | Required | `ADMIN` | Get full user details. |
| **User** | `POST` | `/api/v1/users/operators` | Required | `ADMIN` | Create an `OPERATOR` account assigned to an active branch. |
| **User** | `PATCH` | `/api/v1/users/:id/branch` | Required | `ADMIN` | Assign or change an operator's branch. |
| **User** | `PATCH` | `/api/v1/users/:id/status` | Required | `ADMIN` | Suspend, deactivate, or reactivate a user (revokes sessions). |
| **Branch** | `GET` | `/api/v1/branches` | Public / Optional | Visitor, Any | List branches (active-only for non-Admin; filterable by Admin). |
| **Branch** | `GET` | `/api/v1/branches/:id` | Public / Optional | Visitor, Any | View branch details (active-only for non-Admin). |
| **Branch** | `POST` | `/api/v1/branches` | Required | `ADMIN` | Create a new branch (`201 Created`). |
| **Branch** | `PATCH` | `/api/v1/branches/:id` | Required | `ADMIN` | Update branch details (`branchCode` immutable). |
| **Branch** | `PATCH` | `/api/v1/branches/:id/deactivate` | Required | `ADMIN` | Deactivate a branch (blocked if parcels/active operators exist). |
| **Branch** | `PATCH` | `/api/v1/branches/:id/reactivate` | Required | `ADMIN` | Reactivate a deactivated branch. |
| **Pricing** | `GET` | `/api/v1/pricing/active` | Public | Visitor, Any | Get current active delivery pricing rule & weight limits. |
| **Pricing** | `POST` | `/api/v1/pricing/calculate` | Public | Visitor, Any | Calculate delivery fee quote before booking. |
| **Pricing** | `GET` | `/api/v1/pricing/rules` | Required | `ADMIN` | View versioned pricing rule history. |
| **Pricing** | `POST` | `/api/v1/pricing/rules` | Required | `ADMIN` | Publish a new active pricing rule version. |
| **Parcel** | `POST` | `/api/v1/parcels` | Required | `CUSTOMER` | Book one parcel (Prepaid or COD) with idempotency. |
| **Parcel** | `GET` | `/api/v1/parcels` | Required | `CUSTOMER`, `OPERATOR`, `ADMIN` | List role- and branch-scoped parcels with search/filter/sort. |
| **Parcel** | `GET` | `/api/v1/parcels/:id` | Required | `CUSTOMER`, `OPERATOR`, `ADMIN` | View single parcel details (ownership/branch guarded). |
| **Parcel** | `POST` | `/api/v1/parcels/:id/cancel` | Required | `CUSTOMER`, `ADMIN` | Cancel parcel (`BOOKED` & unpaid only for customer; any non-terminal for Admin). |
| **Parcel** | `POST` | `/api/v1/parcels/:id/receive-origin` | Required | `OPERATOR` | Origin operator receives `BOOKED` parcel (`RECEIVED_AT_ORIGIN`). |
| **Parcel** | `POST` | `/api/v1/parcels/:id/verify-weight` | Required | `OPERATOR`, `ADMIN` | Record verified weight before dispatch (adjustments are `ADMIN`-only). |
| **Parcel** | `POST` | `/api/v1/parcels/:id/dispatch` | Required | `OPERATOR` | Dispatch from origin (`IN_TRANSIT`, or `OUT_FOR_DELIVERY` if same-branch). |
| **Parcel** | `POST` | `/api/v1/parcels/:id/receive-destination` | Required | `OPERATOR` | Destination operator receives `IN_TRANSIT` parcel (`RECEIVED_AT_DESTINATION`). |
| **Parcel** | `POST` | `/api/v1/parcels/:id/out-for-delivery` | Required | `OPERATOR` | Mark parcel `OUT_FOR_DELIVERY` (initial or retry `< 3`). |
| **Parcel** | `POST` | `/api/v1/parcels/:id/deliver` | Required | `OPERATOR` | Confirm `DELIVERED` with receiver name & full COD collection. |
| **Parcel** | `POST` | `/api/v1/parcels/:id/fail-delivery` | Required | `OPERATOR` | Record `DELIVERY_FAILED` with required reason (max 3 attempts). |
| **Parcel** | `POST` | `/api/v1/parcels/:id/return-to-sender` | Required | `OPERATOR` | Transition `DELIVERY_FAILED` after 3rd failure to `RETURN_TO_SENDER`. |
| **Parcel** | `POST` | `/api/v1/parcels/:id/complete-cancellation-return` | Required | `ADMIN` | Record physical return completion for a cancelled in-transit parcel. |
| **Parcel** | `POST` | `/api/v1/parcels/:id/corrections` | Required | `ADMIN` | Append a `CORRECTION` event to parcel tracking history with reason. |
| **Tracking** | `GET` | `/api/v1/tracking/:trackingId` | Public | Visitor, Any | Public privacy-projected tracking status & movement timeline. |
| **Tracking** | `GET` | `/api/v1/parcels/:id/tracking` | Required | `CUSTOMER`, `OPERATOR`, `ADMIN` | Role-scoped parcel movement history. |
| **Payment** | `POST` | `/api/v1/payments/initiate` | Required | `CUSTOMER` | Initiate or retry SSLCommerz prepaid payment session. |
| **Payment** | `POST` | `/api/v1/payments/sslcommerz/success` | Gateway | SSLCommerz Callback | Verify payment server-to-server and redirect browser to success UI. |
| **Payment** | `POST` | `/api/v1/payments/sslcommerz/fail` | Gateway | SSLCommerz Callback | Record failed attempt (if not `SUCCESS`) and redirect to failure UI. |
| **Payment** | `POST` | `/api/v1/payments/sslcommerz/cancel` | Gateway | SSLCommerz Callback | Record cancelled attempt (if not `SUCCESS`) and redirect to cancel UI. |
| **Payment** | `POST` | `/api/v1/payments/sslcommerz/ipn` | Gateway | SSLCommerz IPN | Idempotent server-to-server IPN webhook confirmation. |
| **Payment** | `POST` | `/api/v1/payments/:id/verify` | Required | `CUSTOMER`, `ADMIN` | Query SSLCommerz status for a pending attempt (`WF-04` recovery). |
| **Payment** | `GET` | `/api/v1/payments` | Required | `CUSTOMER`, `ADMIN` | List payment attempts (own for customer; all for Admin). |
| **Payment** | `GET` | `/api/v1/payments/:id` | Required | `CUSTOMER`, `ADMIN` | View payment attempt detail and linked adjustments. |
| **Payment** | `PATCH` | `/api/v1/payments/:id/reconciliation` | Required | `ADMIN` | Resolve a late/duplicate payment flagged `reconciliationStatus: REQUIRED`. |
| **Payment** | `GET` | `/api/v1/payments/adjustments` | Required | `CUSTOMER`, `ADMIN` | List manual adjustments (own `REFUND`s for customer; all for Admin). |
| **Payment** | `POST` | `/api/v1/payments/adjustments/refunds` | Required | `ADMIN` | Record manual prepaid `REFUND` against a `SUCCESS` payment. |
| **Payment** | `POST` | `/api/v1/payments/adjustments/additional-charges` | Required | `ADMIN` | Record manual pre-dispatch `ADDITIONAL_CHARGE` for prepaid parcel. |
| **Payment** | `PATCH` | `/api/v1/payments/adjustments/:id/complete` | Required | `ADMIN` | Mark a `RECORDED` refund or additional charge `COMPLETED`. |
| **Payment** | `PATCH` | `/api/v1/payments/adjustments/:id/cancel` | Required | `ADMIN` | Cancel a `RECORDED` financial adjustment with reason. |
| **COD** | `GET` | `/api/v1/cod` | Required | `OPERATOR`, `ADMIN` | List COD transactions (own branch only for Operator; all for Admin). |
| **COD** | `GET` | `/api/v1/cod/:id` | Required | `OPERATOR`, `ADMIN` | View COD transaction details & adjustments (branch-guarded for Operator). |
| **COD** | `POST` | `/api/v1/cod/:id/remit` | Required | `ADMIN` | Record branch COD cash remittance (`REMITTED`) and match status. |
| **COD** | `PATCH` | `/api/v1/cod/:id/reconcile` | Required | `ADMIN` | Update COD `reconciliationStatus` (`MATCHED`/`DISCREPANCY`/`RESOLVED`). |
| **COD** | `POST` | `/api/v1/cod/:id/adjustments` | Required | `ADMIN` | Record append-only audited COD adjustment. |
| **Dashboard** | `GET` | `/api/v1/dashboard/operator` | Required | `OPERATOR` | Branch-scoped operational counts & branch COD collection summary. |
| **Dashboard** | `GET` | `/api/v1/dashboard/admin` | Required | `ADMIN` | Network-wide parcel, prepaid, pending prepaid, and COD summary. |
| **Dashboard** | `GET` | `/api/v1/audit-logs` | Required | `ADMIN` | Paginated, filterable append-only audit log feed. |

> **Better Auth Endpoints (Hosted in Next.js `web/`):** Customer registration (`POST /api/auth/sign-up/email`), email/password login (`POST /api/auth/sign-in/email`), password change (`POST /api/auth/change-password`), Google OAuth (`GET /api/auth/sign-in/social`), password recovery (`POST /api/auth/forget-password`, `POST /api/auth/reset-password`), and logout (`POST /api/auth/sign-out`) are served by Better Auth in **Next.js** (with server hooks forcing `role: CUSTOMER`, `status: ACTIVE`, and blocking `SUSPENDED`/`DEACTIVATED` logins). Express validates Better Auth session tokens directly against MongoDB `sessions` and `users`.

---

## 2. System Module

### `GET /api/v1/health`

- **Purpose:** Verify API availability and database connectivity for monitoring (`NFR-HOST-03`).
- **Authentication:** Not required.
- **Allowed Roles:** Public (Visitor / Any).
- **Request Parameters:** None.
- **Request Body:** None.
- **Expected Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Service is healthy",
    "data": {
      "status": "UP",
      "database": "CONNECTED",
      "timestamp": "2026-12-03T12:00:00.000Z"
    }
  }
  ```
- **Possible Error Responses:**
  - `503 Service Unavailable` (`INTERNAL_ERROR`): Database disconnected.

---

## 3. Authentication Module (`/api/v1/auth`)

### `GET /api/v1/auth/me`

- **Purpose:** Return the authenticated user's live database profile, role, status, and assigned branch summary (`AUTH-06`, `AUTH-07`).
- **Authentication:** Required (valid Better Auth session + `status === 'ACTIVE'`).
- **Allowed Roles:** `CUSTOMER`, `OPERATOR`, `ADMIN`.
- **Request Parameters:** None.
- **Request Body:** None.
- **Expected Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Current user retrieved",
    "data": {
      "_id": "674f...",
      "name": "Rahim Uddin",
      "email": "rahim@example.com",
      "phone": "+8801711000000",
      "image": null,
      "role": "OPERATOR",
      "status": "ACTIVE",
      "branch": {
        "_id": "674e...",
        "branchCode": "DHK-01",
        "name": "Dhaka Dhanmondi Branch",
        "district": "Dhaka"
      },
      "lastLoginAt": "2026-12-03T10:00:00.000Z"
    }
  }
  ```
- **Possible Error Responses:**
  - `401 AUTH_UNAUTHORIZED`: Missing or expired session.
  - `403 AUTH_ACCOUNT_INACTIVE`: Account suspended or deactivated (active sessions purged).

### `PATCH /api/v1/auth/me`

- **Purpose:** Allow an authenticated user (primarily `CUSTOMER`, `AUTH-05`) to update own `name`, `phone`, and optional `image` (uploaded on the frontend via ImgBB API). Strictly forbids changing `role`, `status`, `branchId`, or `email`.
- **Authentication:** Required.
- **Allowed Roles:** `CUSTOMER`, `OPERATOR`, `ADMIN`.
- **Request Parameters:** None.
- **Request Body (`.strict()`):**
  ```json
  {
    "name": "Rahim Ahmed",
    "phone": "01711000001",
    "image": "https://i.ibb.co/example/rahim.jpg"
  }
  ```
  *(All fields optional, at least one required; `name` 2–100 chars, normalized BD phone, validated HTTPS ImgBB URL on `i.ibb.co` / `ibb.co`.)*
- **Expected Response (`200 OK`):** Updated user profile object (same shape as `GET /auth/me`).
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR`: Invalid phone/name/ImgBB URL or attempted mass assignment (`role`, `status`, `branchId`).
  - `401 AUTH_UNAUTHORIZED` / `403 AUTH_ACCOUNT_INACTIVE`.

*(Note: Password change is handled by Next.js Better Auth `change-password`.)*

---

## 4. User Management Module (`/api/v1/users`)

> **Implementation note:** The operator-administration endpoints are implemented at `/api/v1/admin/operators` and `/api/v1/admin/operators/:id` (see “Implementation status” above). The `/users/*` contracts below are retained as the original design reference.

### `GET /api/v1/users`

- **Purpose:** Search, filter, and paginate all users (`ADM-04`).
- **Authentication:** Required.
- **Allowed Roles:** `ADMIN`.
- **Request Parameters:**
  - Query: `page` (default `1`), `limit` (default `20`, max `100`), `search` (matches `name`, `email`, `phone`), `role` (`CUSTOMER` | `OPERATOR` | `ADMIN`), `status` (`ACTIVE` | `SUSPENDED` | `DEACTIVATED`), `branchId` (ObjectId), `sortBy` (`createdAt` | `name` | `lastLoginAt`), `sortOrder` (`asc` | `desc`).
- **Request Body:** None.
- **Expected Response (`200 OK`):** Paginated list of users (`_id`, `name`, `email`, `phone`, `role`, `status`, `branchId`, `branchAssignedAt`, `lastLoginAt`, `suspendedAt`, `deactivatedAt`, `createdAt`) with `meta`. Never returns `password` hashes.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN`.

### `GET /api/v1/users/:id`

- **Purpose:** View a specific user's account profile, status history fields, and branch assignment.
- **Authentication:** Required.
- **Allowed Roles:** `ADMIN`.
- **Request Parameters:**
  - Path: `id` (ObjectId).
- **Request Body:** None.
- **Expected Response (`200 OK`):** Single user object including populated `branch` summary and `statusReason`.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN` | `404 NOT_FOUND`.

### `POST /api/v1/users/operators`

- **Purpose:** Admin creates a new `OPERATOR` account with email/password and assigns them to one active branch (`AUTH-04`, `ADM-03`).
- **Authentication:** Required.
- **Allowed Roles:** `ADMIN`.
- **Request Parameters:** None.
- **Request Body (`.strict()`):**
  ```json
  {
    "name": "Karim Hasan",
    "email": "karim.dhk01@banglaexpress.com",
    "phone": "01812345678",
    "password": "TempOperatorPass#2026",
    "branchId": "674e1234567890abcdef1234"
  }
  ```
- **Expected Response (`201 Created`):** Created operator user object (`role: "OPERATOR"`, `status: "ACTIVE"`, `branchId`, `branchAssignedAt`) + `audit_logs` record written (`USER_OPERATOR_CREATED`).
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR`: Missing/invalid fields.
  - `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN`.
  - `404 NOT_FOUND`: `branchId` does not exist.
  - `409 DUPLICATE_RESOURCE`: Email already registered.
  - `409 BRANCH_INACTIVE`: Target branch is deactivated (`BR-BRN-07`).

### `PATCH /api/v1/users/:id/branch`

- **Purpose:** Assign or reassign an `OPERATOR` to a different active branch (`ADM-03`). Audited (`BR-ACC-14`); historical parcel events keep their snapshot branch.
- **Authentication:** Required.
- **Allowed Roles:** `ADMIN`.
- **Request Parameters:**
  - Path: `id` (ObjectId of target operator).
- **Request Body (`.strict()`):**
  ```json
  {
    "branchId": "674e9999567890abcdef5678",
    "reason": "Transferred to Chittagong Agrabad branch"
  }
  ```
- **Expected Response (`200 OK`):** Updated operator object with new `branchId` and `branchAssignedAt`.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN`.
  - `404 NOT_FOUND`: User or target branch not found.
  - `409 BRANCH_INACTIVE`: Target branch is not active.
  - `422 DOMAIN_RULE_VIOLATION`: Target user is not an `OPERATOR`.

### `PATCH /api/v1/users/:id/status`

- **Purpose:** Suspend, deactivate, or reactivate a user (`ADM-04`). Immediately deletes all active `sessions` for that user when moved to `SUSPENDED` or `DEACTIVATED` (`AUTH-07`), and enforces last-active-Admin protection (`BR-ACC-13`). Audited.
- **Authentication:** Required.
- **Allowed Roles:** `ADMIN`.
- **Request Parameters:**
  - Path: `id` (ObjectId).
- **Request Body (`.strict()`):**
  ```json
  {
    "status": "SUSPENDED",
    "reason": "Staff member on leave — temporary access freeze"
  }
  ```
  *(`status` enum: `ACTIVE` | `SUSPENDED` | `DEACTIVATED`; `reason` 3–500 chars required for `SUSPENDED` / `DEACTIVATED`, optional for `ACTIVE`.)*
- **Expected Response (`200 OK`):** Updated user record with `status`, `suspendedAt`/`deactivatedAt`, and `statusReason`.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN` | `404 NOT_FOUND`.
  - `409 LAST_ACTIVE_ADMIN`: Cannot suspend or deactivate the last active Admin.
  - `409 BRANCH_INACTIVE`: Reactivating an operator whose assigned branch is deactivated (must reassign to an active branch first).

---

## 5. Branch Management Module (`/api/v1/branches`)

*(Preserves and upgrades the existing `api/src/modules/branch/*` module.)*

### `GET /api/v1/branches`

- **Purpose:** List courier branches for public coverage/booking dropdowns (`PUB-01`, `CUS-01`) and Admin branch management (`ADM-02`).
- **Authentication:** Optional.
- **Allowed Roles:** Public (Visitor) & Authenticated (`CUSTOMER`, `OPERATOR`, `ADMIN`).
- **Request Parameters:**
  - Query: `page` (default `1`), `limit` (default `20`, max `100`), `search` (matches `branchCode`, `name`, `district`, `area`), `district` (valid BD district), `isActive` (`true` | `false` | `all` — **only `ADMIN` may pass `false` or `all`**; non-Admins always receive `isActive: true`), `sortBy` (`name` | `district` | `branchCode` | `createdAt`), `sortOrder` (`asc` | `desc`).
- **Request Body:** None.
- **Expected Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Branches retrieved successfully",
    "data": [
      {
        "_id": "674e...",
        "branchCode": "DHK-01",
        "name": "Dhaka Dhanmondi Branch",
        "address": "House 12, Road 5, Dhanmondi",
        "district": "Dhaka",
        "area": "Dhanmondi",
        "phone": "+8801700000001",
        "isActive": true
      }
    ],
    "meta": { "page": 1, "limit": 20, "total": 10, "totalPages": 1, "hasNextPage": false, "hasPrevPage": false }
  }
  ```
  *(Admin also receives `deactivatedAt`, `deactivatedByUserId`, `createdAt`, `updatedAt`.)*
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR`: Invalid query parameters.
  - `403 FORBIDDEN`: Non-Admin explicitly requesting `isActive=false` or `isActive=all`.

### `GET /api/v1/branches/:id`

- **Purpose:** Retrieve single branch details (`PUB-01`, `ADM-02`).
- **Authentication:** Optional.
- **Allowed Roles:** Public (active branches only) & `ADMIN` (any branch).
- **Request Parameters:**
  - Path: `id` (ObjectId).
- **Request Body:** None.
- **Expected Response (`200 OK`):** Single branch object.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `404 NOT_FOUND` (if missing, or inactive when requested by non-Admin).

### `POST /api/v1/branches`

- **Purpose:** Create a new branch (`ADM-02`). Replaces prototype `POST /api/v1/branches`. Audited.
- **Authentication:** Required.
- **Allowed Roles:** `ADMIN`.
- **Request Parameters:** None.
- **Request Body (`.strict()`):**
  ```json
  {
    "branchCode": "CTG-01",
    "name": "Chattogram Agrabad Branch",
    "address": "45 Agrabad C/A, Chattogram",
    "district": "Chattogram",
    "area": "Agrabad",
    "phone": "01811223344"
  }
  ```
  *(`branchCode`: uppercase alphanumeric + hyphen, 2–20 chars; `district`: valid Bangladesh district.)*
- **Expected Response (`201 Created`):** Created branch with `isActive: true`.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN`.
  - `409 DUPLICATE_RESOURCE`: `branchCode` already exists (`E11000`).

### `PATCH /api/v1/branches/:id`

- **Purpose:** Update branch name, address, district, area, or phone (`ADM-02`). `branchCode` is immutable in normal operation (`DB-ASM-08`). Audited.
- **Authentication:** Required.
- **Allowed Roles:** `ADMIN`.
- **Request Parameters:**
  - Path: `id` (ObjectId).
- **Request Body (`.strict()`):** Any subset of `{ name, address, district, area, phone }`. Rejects `branchCode`, `isActive`, `deactivatedAt`.
- **Expected Response (`200 OK`):** Updated branch object.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN` | `404 NOT_FOUND`.

### `PATCH /api/v1/branches/:id/deactivate`

- **Purpose:** Deactivate a branch without deleting it (`BR-BRN-05`, `BR-BRN-06`). Blocked if any non-terminal parcel has this branch as `originBranchId`, `destinationBranchId`, or `currentCustodyBranchId`, OR if any `ACTIVE` operator is assigned to it. Audited.
- **Authentication:** Required.
- **Allowed Roles:** `ADMIN`.
- **Request Parameters:**
  - Path: `id` (ObjectId).
- **Request Body (`.strict()`):**
  ```json
  {
    "reason": "Branch relocated and consolidated into DHK-02"
  }
  ```
- **Expected Response (`200 OK`):** Updated branch with `isActive: false`, `deactivatedAt`, `deactivatedByUserId`.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN` | `404 NOT_FOUND`.
  - `409 BRANCH_DEACTIVATION_BLOCKED`: Active parcels in custody/incoming/origin or active operators still assigned.
  - `409 INVALID_TRANSITION`: Branch already deactivated.

### `PATCH /api/v1/branches/:id/reactivate`

- **Purpose:** Reactivate a previously deactivated branch (`isActive: true`). Audited.
- **Authentication:** Required.
- **Allowed Roles:** `ADMIN`.
- **Request Parameters:**
  - Path: `id` (ObjectId).
- **Request Body (`.strict()`):** `{ "reason": "Reopened for operations" }` (optional).
- **Expected Response (`200 OK`):** Updated branch with `isActive: true`, `deactivatedAt: null`, `deactivatedByUserId: null`.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN` | `404 NOT_FOUND`.

---

## 6. Pricing & Fee Calculator Module (`/api/v1/pricing`)

### `GET /api/v1/pricing/active`

- **Purpose:** Return the currently active `pricing_rules` configuration so the frontend fee calculator and booking form can display rates and weight limits.
- **Authentication:** Not required.
- **Allowed Roles:** Public (Visitor / Any).
- **Request Parameters:** None.
- **Request Body:** None.
- **Expected Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Active pricing rule retrieved",
    "data": {
      "_id": "674d...",
      "version": 1,
      "currency": "BDT",
      "dhakaBasePoisha": 6000,
      "outsideDhakaBasePoisha": 12000,
      "includedWeightGrams": 1000,
      "extraKgRatePoisha": 2000,
      "dhakaDistricts": ["Dhaka"],
      "minWeightGrams": null,
      "maxWeightGrams": null,
      "effectiveFrom": "2026-12-01T00:00:00.000Z"
    }
  }
  ```
- **Possible Error Responses:**
  - `500 INTERNAL_ERROR`: No active pricing rule configured.

### `POST /api/v1/pricing/calculate`

- **Purpose:** Public fee calculator (`PUB-03`) using the exact same server calculation engine as parcel booking (`BR-PRC-14`).
- **Authentication:** Not required.
- **Allowed Roles:** Public (Visitor / Any).
- **Request Parameters:** None.
- **Request Body (`.strict()`):**
  ```json
  {
    "originBranchId": "674e1111...",
    "destinationBranchId": "674e2222...",
    "declaredWeightGrams": 2500
  }
  ```
- **Expected Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Delivery charge calculated",
    "data": {
      "pricingRuleId": "674d...",
      "version": 1,
      "currency": "BDT",
      "originDistrict": "Dhaka",
      "destinationDistrict": "Sylhet",
      "isDhakaRoute": false,
      "basePoisha": 12000,
      "includedWeightGrams": 1000,
      "declaredWeightGrams": 2500,
      "extraKg": 2,
      "extraKgRatePoisha": 2000,
      "totalDeliveryChargePoisha": 16000
    }
  }
  ```
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR`: Invalid ObjectIds or non-positive weight.
  - `404 NOT_FOUND`: Origin or destination branch not found.
  - `409 BRANCH_INACTIVE`: Origin or destination branch is inactive.
  - `422 DOMAIN_RULE_VIOLATION`: Weight outside configured `minWeightGrams` / `maxWeightGrams`.

### `GET /api/v1/pricing/rules`

- **Purpose:** View versioned pricing rule history (`ADM-08`).
- **Authentication:** Required.
- **Allowed Roles:** `ADMIN`.
- **Request Parameters:** Query `page` (default `1`), `limit` (default `20`, max `100`).
- **Request Body:** None.
- **Expected Response (`200 OK`):** Paginated list of `pricing_rules` sorted by `version` descending.
- **Possible Error Responses:**
  - `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN`.

### `POST /api/v1/pricing/rules`

- **Purpose:** Create a new active pricing rule version and deactivate the prior active rule atomically (`ADM-08`, `BR-PRC-20`). Historical parcel snapshots remain unchanged. Audited.
- **Authentication:** Required.
- **Allowed Roles:** `ADMIN`.
- **Request Parameters:** None.
- **Request Body (`.strict()`):**
  ```json
  {
    "dhakaBasePoisha": 6000,
    "outsideDhakaBasePoisha": 12000,
    "includedWeightGrams": 1000,
    "extraKgRatePoisha": 2000,
    "dhakaDistricts": ["Dhaka"],
    "minWeightGrams": 100,
    "maxWeightGrams": 30000,
    "reason": "Configured weight limits after client Q-CONF-01 sign-off"
  }
  ```
- **Expected Response (`201 Created`):** Newly created active `pricing_rules` document with incremented `version`.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR`: Non-integer or negative values, `minWeightGrams > maxWeightGrams`, invalid district name.
  - `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN`.

---

## 7. Parcel Management Module (`/api/v1/parcels`)

### `POST /api/v1/parcels`

- **Purpose:** Customer books one parcel (`CUS-01`), generating a random `trackingId`, freezing the `pricingSnapshot`, appending initial `BOOKED` event, and creating `cod_transactions` if `paymentMethod === 'COD'`. Idempotent via `bookingIdempotencyKey` (`BR-DATA-04`).
- **Authentication:** Required.
- **Allowed Roles:** `CUSTOMER`.
- **Request Parameters:** None.
- **Request Body (`.strict()`):**
  ```json
  {
    "bookingIdempotencyKey": "550e8400-e29b-41d4-a716-446655440000",
    "originBranchId": "674e1111...",
    "destinationBranchId": "674e2222...",
    "sender": {
      "name": "Rahim Uddin",
      "phone": "01711000000",
      "email": "rahim@example.com"
    },
    "receiver": {
      "name": "Karim Mia",
      "phone": "01811000000",
      "address": "House 20, Zindabazar",
      "district": "Sylhet",
      "area": "Zindabazar"
    },
    "description": "Books and documents",
    "declaredWeightGrams": 1500,
    "paymentMethod": "COD",
    "codAmountPoisha": 150000
  }
  ```
  *(`codAmountPoisha` must be `0` when `paymentMethod: "PREPAID"`, and `>= 0` when `"COD"`.)*
- **Expected Response (`201 Created` on new, `200 OK` with `meta.idempotentReplay: true` on duplicate `bookingIdempotencyKey`):** Created parcel document including `trackingId`, `deliveryChargePoisha`, `pricingSnapshot`, `status: "BOOKED"`, `paymentStatus`, `expectedDeliveryDate`, and COD expected collection summary if COD.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR`: Invalid fields, invalid district/phone, or privileged fields included.
  - `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN` | `403 AUTH_ACCOUNT_INACTIVE`.
  - `404 NOT_FOUND`: Origin or destination branch not found.
  - `409 BRANCH_INACTIVE`: Origin or destination branch is deactivated.
  - `422 DOMAIN_RULE_VIOLATION`: Weight outside limits, `codAmountPoisha > 0` on `PREPAID`, or COD outside `Q-CONF-03` limits.

### `GET /api/v1/parcels`

- **Purpose:** List parcels with role-appropriate scoping (`CUS-02`, `OPS-02`, `ADM-05`), pagination, search, filtering, and sorting.
- **Authentication:** Required.
- **Allowed Roles:** `CUSTOMER`, `OPERATOR`, `ADMIN`.
- **Request Parameters:**
  - Query:
    - `page` (default `1`), `limit` (default `20`, max `100`)
    - `search` (trimmed string; matches `trackingId`, `receiver.phone`, `receiver.name` — and `sender.phone` for Admin)
    - `status` (any valid parcel status enum)
    - `paymentMethod` (`PREPAID` | `COD`)
    - `paymentStatus` (`UNPAID` | `PAID` | `PARTIALLY_REFUNDED` | `REFUNDED` | `NOT_APPLICABLE`)
    - `queue` (**`OPERATOR` only**: `at_branch` | `incoming` | `booked_here` | `destined_here`)
    - `branchId`, `customerId` (**`ADMIN` only**; rejected with `403` if passed by Operator or Customer)
    - `fromDate`, `toDate` (`Asia/Dhaka` date bounds)
    - `sortBy` (`createdAt` | `updatedAt`), `sortOrder` (`asc` | `desc`, default `desc`)
- **Request Body:** None.
- **Expected Response (`200 OK`):** Paginated list of parcels scoped strictly to `customerId === req.user.id` (for `CUSTOMER`), `origin/destination/custody === req.user.branchId` (for `OPERATOR`), or global (for `ADMIN`).
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN` (e.g., Operator passing `branchId` or Customer passing `queue`).

### `GET /api/v1/parcels/:id`

- **Purpose:** Get full operational/commercial details of a single parcel (`CUS-02`, `OPS-02`, `ADM-05`).
- **Authentication:** Required.
- **Allowed Roles:** `CUSTOMER` (owner), `OPERATOR` (related branch), `ADMIN`.
- **Request Parameters:**
  - Path: `id` (ObjectId).
- **Request Body:** None.
- **Expected Response (`200 OK`):** Parcel details with populated origin/destination/custody branch summaries, COD summary (if COD), and prepaid adjustment summary (refunds visible to customer & Admin; additional charges internal to staff/Admin).
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED`.
  - `404 NOT_FOUND`: Parcel missing OR owned by another customer / unrelated to operator's branch (non-enumerating per `BR-ACC-22`).

### `POST /api/v1/parcels/:id/cancel`

- **Purpose:** Cancel a parcel (`T-02`, `T-11`). Customer may cancel own parcel **only** while `BOOKED` **and before payment** (`paymentStatus !== 'PAID'`). Admin may cancel any non-terminal parcel with a reason (setting `physicalReturnRequired: true` if in transit/at destination).
- **Authentication:** Required.
- **Allowed Roles:** `CUSTOMER` (owner, `BOOKED` & unpaid only), `ADMIN` (any non-terminal). Never `OPERATOR`.
- **Request Parameters:**
  - Path: `id` (ObjectId).
- **Request Body (`.strict()`):**
  ```json
  {
    "reason": "Sender decided not to ship today"
  }
  ```
  *(`reason` 3–500 chars required.)*
- **Expected Response (`200 OK`):** Updated parcel with `status: "CANCELLED"`, `cancelledAt`, `cancellation`.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN` (`OPERATOR`).
  - `404 NOT_FOUND` (missing or not owned by customer).
  - `409 INVALID_TRANSITION`: Already terminal, or customer attempted cancel after payment (`PAID`) or after `RECEIVED_AT_ORIGIN`.

### `POST /api/v1/parcels/:id/receive-origin`

- **Purpose:** Origin branch operator confirms physical drop-off (`T-01`: `BOOKED → RECEIVED_AT_ORIGIN`). Also enforces 24-hour unpaid expiry check on demand before accepting.
- **Authentication:** Required.
- **Allowed Roles:** `OPERATOR` (assigned to `parcel.originBranchId`).
- **Request Parameters:**
  - Path: `id` (ObjectId).
- **Request Body (`.strict()`):** `{ "note": "Package intact at counter" }` (optional internal note, max 500 chars).
- **Expected Response (`200 OK`):** Updated parcel with `status: "RECEIVED_AT_ORIGIN"`, `currentCustodyBranchId: originBranchId`, `receivedAtOriginAt`.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN`.
  - `404 NOT_FOUND`: Parcel missing or operator not assigned to `originBranchId`.
  - `409 BOOKING_EXPIRED` | `409 INVALID_TRANSITION`: Parcel is not `BOOKED`.

### `POST /api/v1/parcels/:id/verify-weight`

- **Purpose:** Record physically measured weight before dispatch (`OPS-03`, `BR-PRC-10`). Updates `verifiedWeightGrams` and `chargeableWeightGrams` and appends `WEIGHT_VERIFIED` event. Financial adjustments (`financial_adjustments` and `cod_transactions.adjustments`) are **`ADMIN`-only** (`CONF-API-02`); if the effective charge increases for a prepaid parcel, dispatch remains blocked until Admin records and completes the `ADDITIONAL_CHARGE`.
- **Authentication:** Required.
- **Allowed Roles:** `OPERATOR` (assigned to `originBranchId`), `ADMIN`.
- **Request Parameters:**
  - Path: `id` (ObjectId).
- **Request Body (`.strict()`):**
  ```json
  {
    "verifiedWeightGrams": 2200,
    "reason": "Scale measured 2.2 kg vs 1.0 kg declared",
    "note": "Rechecked on branch scale #2"
  }
  ```
- **Expected Response (`200 OK`):** Updated parcel (`verifiedWeightGrams`, `chargeableWeightGrams`) plus `effectiveDeliveryChargePoisha` and `adjustmentRequired` boolean (`true` if effective charge differs from snapshot).
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN` | `404 NOT_FOUND`.
  - `409 INVALID_TRANSITION`: Parcel is not in `RECEIVED_AT_ORIGIN`.
  - `422 DOMAIN_RULE_VIOLATION`: Verified weight outside configured min/max limits.

### `POST /api/v1/parcels/:id/dispatch`

- **Purpose:** Origin operator dispatches parcel (`T-03`, `T-04`). Transitions to `IN_TRANSIT` (inter-branch) or directly to `OUT_FOR_DELIVERY` (same-branch `originBranchId === destinationBranchId`). Enforces prepaid payment coverage and no pending `ADDITIONAL_CHARGE`.
- **Authentication:** Required.
- **Allowed Roles:** `OPERATOR` (assigned to `originBranchId`).
- **Request Parameters:**
  - Path: `id` (ObjectId).
- **Request Body (`.strict()`):** `{ "note": "Loaded onto evening Dhaka-Sylhet van" }` (optional internal note).
- **Expected Response (`200 OK`):** Updated parcel with `status: "IN_TRANSIT"` (and `dispatchedAt`, `currentCustodyBranchId: null`) OR `status: "OUT_FOR_DELIVERY"` (same-branch, with `outForDeliveryAt`, `outForDeliveryByUserId`).
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN` | `404 NOT_FOUND`.
  - `409 INVALID_TRANSITION`: Parcel is not `RECEIVED_AT_ORIGIN`.
  - `409 PREPAID_PAYMENT_REQUIRED`: Prepaid parcel is `UNPAID`/`REFUNDED`, net paid < effective charge, or an `ADDITIONAL_CHARGE` is still `RECORDED`.

### `POST /api/v1/parcels/:id/receive-destination`

- **Purpose:** Destination operator receives an incoming parcel (`T-05`: `IN_TRANSIT → RECEIVED_AT_DESTINATION`).
- **Authentication:** Required.
- **Allowed Roles:** `OPERATOR` (assigned to `destinationBranchId`).
- **Request Parameters:**
  - Path: `id` (ObjectId).
- **Request Body (`.strict()`):** `{ "note": "Arrived at Sylhet hub counter" }` (optional internal note).
- **Expected Response (`200 OK`):** Updated parcel with `status: "RECEIVED_AT_DESTINATION"`, `currentCustodyBranchId: destinationBranchId`, `receivedAtDestinationAt`.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN` | `404 NOT_FOUND`.
  - `409 INVALID_TRANSITION`: Parcel is not `IN_TRANSIT`.

### `POST /api/v1/parcels/:id/out-for-delivery`

- **Purpose:** Destination operator marks parcel out for delivery (`T-06`: from `RECEIVED_AT_DESTINATION`, or `T-09` retry from `DELIVERY_FAILED` when `deliveryAttemptCount < 3`).
- **Authentication:** Required.
- **Allowed Roles:** `OPERATOR` (assigned to `destinationBranchId` / `currentCustodyBranchId`).
- **Request Parameters:**
  - Path: `id` (ObjectId).
- **Request Body (`.strict()`):** `{ "note": "Out for afternoon delivery round" }` (optional internal note).
- **Expected Response (`200 OK`):** Updated parcel with `status: "OUT_FOR_DELIVERY"`, `outForDeliveryAt`, `outForDeliveryByUserId`.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN` | `404 NOT_FOUND`.
  - `409 MAX_DELIVERY_ATTEMPTS_REACHED`: `deliveryAttemptCount >= 3` (must process `return-to-sender`).
  - `409 INVALID_TRANSITION`: Parcel not in `RECEIVED_AT_DESTINATION` or `DELIVERY_FAILED`.

### `POST /api/v1/parcels/:id/deliver`

- **Purpose:** Confirm final delivery to receiver (`T-07`: `OUT_FOR_DELIVERY → DELIVERED`). Requires receiver name (`BR-LIFE-13`). For COD parcels, atomically requires exact full `collectedAmountPoisha === expectedCollectionPoisha` (`BR-COD-06`).
- **Authentication:** Required.
- **Allowed Roles:** `OPERATOR` (assigned to `destinationBranchId` / `currentCustodyBranchId`).
- **Request Parameters:**
  - Path: `id` (ObjectId).
- **Request Body (`.strict()`):**
  ```json
  {
    "receiverName": "Karim Mia",
    "collectedAmountPoisha": 166000,
    "note": "Handed to receiver at front gate"
  }
  ```
  *(`collectedAmountPoisha` required and positive/non-negative integer for `COD`; forbidden or omitted for `PREPAID`.)*
- **Expected Response (`200 OK`):** Updated parcel with `status: "DELIVERED"`, `deliveredAt`, `currentCustodyBranchId: null`, and COD `COLLECTED` record if COD.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN` | `404 NOT_FOUND`.
  - `409 INVALID_TRANSITION`: Parcel is not `OUT_FOR_DELIVERY`.
  - `422 COD_AMOUNT_MISMATCH`: `collectedAmountPoisha` missing or does not equal `cod_transactions.expectedCollectionPoisha`.

### `POST /api/v1/parcels/:id/fail-delivery`

- **Purpose:** Record failed delivery attempt (`T-08`: `OUT_FOR_DELIVERY → DELIVERY_FAILED`), requiring a failure reason and incrementing `deliveryAttemptCount` (max 3). Custody remains at destination branch.
- **Authentication:** Required.
- **Allowed Roles:** `OPERATOR` (assigned to `destinationBranchId` / `currentCustodyBranchId`).
- **Request Parameters:**
  - Path: `id` (ObjectId).
- **Request Body (`.strict()`):**
  ```json
  {
    "reasonCode": "RECEIVER_UNAVAILABLE",
    "note": "Receiver phone switched off at 3 PM"
  }
  ```
  *(`reasonCode` required; `note` optional.)*
- **Expected Response (`200 OK`):** Updated parcel with `status: "DELIVERY_FAILED"`, incremented `deliveryAttemptCount` (1, 2, or 3).
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN` | `404 NOT_FOUND`.
  - `409 INVALID_TRANSITION`: Parcel is not `OUT_FOR_DELIVERY` or already at 3 attempts.

### `POST /api/v1/parcels/:id/return-to-sender`

- **Purpose:** Process final return after the 3rd failed delivery attempt (`T-10`: `DELIVERY_FAILED → RETURN_TO_SENDER`). Terminal state; sets COD transaction to `CANCELLED` if COD.
- **Authentication:** Required.
- **Allowed Roles:** `OPERATOR` (assigned to `destinationBranchId` / `currentCustodyBranchId`).
- **Request Parameters:**
  - Path: `id` (ObjectId).
- **Request Body (`.strict()`):** `{ "note": "3 failed attempts completed; returning to sender" }` (optional internal note).
- **Expected Response (`200 OK`):** Updated parcel with `status: "RETURN_TO_SENDER"`, `returnedAt`.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN` | `404 NOT_FOUND`.
  - `409 INVALID_TRANSITION`: Parcel is not `DELIVERY_FAILED` or `deliveryAttemptCount < 3`.

### `POST /api/v1/parcels/:id/complete-cancellation-return`

- **Purpose:** Record completion of physical return for an Admin-cancelled parcel where `cancellation.physicalReturnRequired === true` (`BR-CAN-07`, `database-design.md` §6.5). Appends `CANCELLATION_RETURN_COMPLETED` event and sets `physicalReturnCompletedAt` without altering `CANCELLED` status. Audited.
- **Authentication:** Required.
- **Allowed Roles:** `ADMIN`.
- **Request Parameters:**
  - Path: `id` (ObjectId).
- **Request Body (`.strict()`):** `{ "note": "Parcel physically returned to origin/sender" }` (optional).
- **Expected Response (`200 OK`):** Updated parcel with `cancellation.physicalReturnCompletedAt`.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN` | `404 NOT_FOUND`.
  - `409 INVALID_TRANSITION`: Parcel not `CANCELLED`, `physicalReturnRequired` is `false`, or return already completed.

### `POST /api/v1/parcels/:id/corrections`

- **Purpose:** Append a compensating `CORRECTION` event to `tracking_histories` without mutating historical events (`BR-TRK-06`). Audited.
- **Authentication:** Required.
- **Allowed Roles:** `ADMIN`.
- **Request Parameters:**
  - Path: `id` (ObjectId).
- **Request Body (`.strict()`):**
  ```json
  {
    "reason": "Clarifying destination receipt note after mis-scan",
    "note": "Verified physical arrival at Sylhet counter at 14:10 BST"
  }
  ```
- **Expected Response (`201 Created`):** Newly created `CORRECTION` tracking event.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN` | `404 NOT_FOUND`.

---

## 8. Parcel Tracking Module (`/api/v1/tracking` & `/api/v1/parcels/:id/tracking`)

### `GET /api/v1/tracking/:trackingId`

- **Purpose:** Public parcel tracking lookup (`PUB-04`, `TRK-01`, `TRK-04`). Uses a **strict allow-list projection** with zero PII, zero payment/COD amounts, zero staff identities, and zero internal notes. Rate-limited.
- **Authentication:** Not required.
- **Allowed Roles:** Public (Visitor / Any).
- **Request Parameters:**
  - Path: `trackingId` (12–16 uppercase alphanumeric chars).
- **Request Body:** None.
- **Expected Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Tracking information retrieved",
    "data": {
      "trackingId": "PX9K4M2T8Q7W",
      "status": "IN_TRANSIT",
      "expectedDeliveryDate": "2026-12-05T17:59:59.000Z",
      "origin": { "district": "Dhaka", "branchName": "Dhaka Dhanmondi Branch" },
      "destination": { "district": "Sylhet", "branchName": "Sylhet Zindabazar Branch" },
      "timeline": [
        {
          "sequence": 1,
          "eventType": "STATUS_CHANGE",
          "toStatus": "BOOKED",
          "occurredAt": "2026-12-03T08:00:00.000Z",
          "location": { "district": "Dhaka", "branchName": null }
        },
        {
          "sequence": 2,
          "eventType": "STATUS_CHANGE",
          "toStatus": "RECEIVED_AT_ORIGIN",
          "occurredAt": "2026-12-03T10:15:00.000Z",
          "location": { "district": "Dhaka", "branchName": "Dhaka Dhanmondi Branch" }
        },
        {
          "sequence": 3,
          "eventType": "STATUS_CHANGE",
          "toStatus": "IN_TRANSIT",
          "occurredAt": "2026-12-03T13:00:00.000Z",
          "location": { "district": "Dhaka", "branchName": "Dhaka Dhanmondi Branch" }
        }
      ]
    }
  }
  ```
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR`: Invalid `trackingId` format.
  - `404 NOT_FOUND`: Tracking ID does not exist.
  - `429 RATE_LIMITED`: Public tracking rate limit exceeded.

### `GET /api/v1/parcels/:id/tracking`

- **Purpose:** Authenticated role-appropriate tracking history (`CUS-02`, `TRK-05`).
  - `CUSTOMER` (owner): Sees status transitions, timestamps, branch locations, and public/customer-safe failure/cancellation reasons; **internal `note` and staff `actorUserId` are stripped**.
  - `OPERATOR` (branch-scoped) & `ADMIN`: See full auditable timeline including `actorUserId`, `actorRole`, `actorBranchId`, `reasonCode`, `note`, and `metadata`.
- **Authentication:** Required.
- **Allowed Roles:** `CUSTOMER` (owner), `OPERATOR` (related branch), `ADMIN`.
- **Request Parameters:**
  - Path: `id` (ObjectId).
- **Request Body:** None.
- **Expected Response (`200 OK`):** Ordered array of tracking events (`sequence` ascending).
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `404 NOT_FOUND` (missing or out-of-scope).

---

## 9. Payment Management Module (`/api/v1/payments`)

### `POST /api/v1/payments/initiate`

- **Purpose:** Customer initiates or retries SSLCommerz prepaid payment for an existing `UNPAID` parcel (`CUS-03`, `PAY-01`, `PAY-02`). Idempotent via `idempotencyKey`.
- **Authentication:** Required.
- **Allowed Roles:** `CUSTOMER` (parcel owner).
- **Request Parameters:** None.
- **Request Body (`.strict()`):**
  ```json
  {
    "parcelId": "674f...",
    "idempotencyKey": "pay_550e8400e29b41d4a716446655440001"
  }
  ```
- **Expected Response (`201 Created` on new attempt, `200 OK` on `idempotencyKey` replay):**
  ```json
  {
    "success": true,
    "message": "Payment session initiated",
    "data": {
      "paymentId": "6750...",
      "parcelId": "674f...",
      "attemptNumber": 1,
      "amountPoisha": 16000,
      "currency": "BDT",
      "status": "PENDING",
      "gatewayUrl": "https://sandbox.sslcommerz.com/gwprocess/v4/..."
    }
  }
  ```
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN`.
  - `404 NOT_FOUND`: Parcel missing or not owned by customer.
  - `409 PARCEL_ALREADY_PAID`: Parcel already `PAID` or has an existing `SUCCESS` payment (`PAY-05`).
  - `409 BOOKING_EXPIRED`: Unpaid `BOOKED` parcel exceeded 24 hours.
  - `409 INVALID_TRANSITION`: Parcel is `CANCELLED`/terminal or `paymentMethod === 'COD'`.
  - `502 PAYMENT_GATEWAY_ERROR`: SSLCommerz session initiation failed.

### `POST /api/v1/payments/sslcommerz/success`

- **Purpose:** Handle SSLCommerz browser POST redirect on payment success. Validates `val_id` **server-to-server** against SSLCommerz Validation API, verifies `tran_id`, `amount`, and `currency === 'BDT'`, idempotently marks `SUCCESS`, updates parcel `paymentStatus: 'PAID'` (or flags `reconciliationStatus: 'REQUIRED'` if parcel is already cancelled/terminal/paid), and redirects browser (`303`) to allow-listed frontend URL.
- **Authentication:** Unauthenticated gateway callback (verified via SSLCommerz Validation API).
- **Allowed Roles:** SSLCommerz Gateway Callback.
- **Request Parameters:** None.
- **Request Body:** `application/x-www-form-urlencoded` payload from SSLCommerz (`tran_id`, `val_id`, `amount`, `currency`, `status`, etc.).
- **Expected Response (`303 See Other`):** Redirects to `${WEB_URL}/payments/result?status=success&parcelId=...` (never a client-supplied redirect URL).
- **Possible Error Responses:**
  - Redirects (`303`) to `${WEB_URL}/payments/result?status=failed&reason=...` if validation fails, amount/currency mismatches, or `tran_id` is unknown (logs anomaly internally).
  - `429 RATE_LIMITED`.

### `POST /api/v1/payments/sslcommerz/fail`

- **Purpose:** Handle SSLCommerz browser POST redirect on failure. Conditionally marks `INITIATED`/`PENDING` attempt as `FAILED` (**never downgrades `SUCCESS`**) and redirects browser to failure UI.
- **Authentication:** Unauthenticated gateway callback.
- **Allowed Roles:** SSLCommerz Gateway Callback.
- **Request Parameters:** None.
- **Request Body:** `application/x-www-form-urlencoded` payload (`tran_id`, `error`, etc.).
- **Expected Response (`303 See Other`):** Redirects to `${WEB_URL}/payments/result?status=failed&parcelId=...`.
- **Possible Error Responses:** `429 RATE_LIMITED`.

### `POST /api/v1/payments/sslcommerz/cancel`

- **Purpose:** Handle SSLCommerz browser POST redirect when customer cancels on gateway. Conditionally marks `INITIATED`/`PENDING` attempt as `CANCELLED` (**never downgrades `SUCCESS`**) and redirects browser to cancel UI.
- **Authentication:** Unauthenticated gateway callback.
- **Allowed Roles:** SSLCommerz Gateway Callback.
- **Request Parameters:** None.
- **Request Body:** `application/x-www-form-urlencoded` payload (`tran_id`).
- **Expected Response (`303 See Other`):** Redirects to `${WEB_URL}/payments/result?status=cancelled&parcelId=...`.
- **Possible Error Responses:** `429 RATE_LIMITED`.

### `POST /api/v1/payments/sslcommerz/ipn`

- **Purpose:** Asynchronous SSLCommerz Instant Payment Notification webhook (`PAY-03`, `PAY-04`). Performs the same strict server-to-server validation, amount/currency/tran_id checks, idempotent no-op if already `SUCCESS`, non-downgrade guard, and late/duplicate reconciliation flagging.
- **Authentication:** Unauthenticated gateway webhook (verified via SSLCommerz Validation API).
- **Allowed Roles:** SSLCommerz IPN.
- **Request Parameters:** None.
- **Request Body:** `application/x-www-form-urlencoded` IPN payload (`tran_id`, `val_id`, `status`, `amount`, `currency`, etc.).
- **Expected Response (`200 OK`):** `{ "success": true, "message": "IPN processed", "data": { "status": "SUCCESS" } }`.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR`: Missing `tran_id` or malformed payload.
  - `404 NOT_FOUND`: Unknown `tran_id`.
  - `422 DOMAIN_RULE_VIOLATION`: Amount or currency mismatch on validation.
  - `429 RATE_LIMITED` | `502 PAYMENT_GATEWAY_ERROR`.

### `POST /api/v1/payments/:id/verify`

- **Purpose:** Manually trigger server-to-server SSLCommerz Transaction Query reconciliation for a `PENDING`/`INITIATED` attempt if the browser callback or IPN was lost (`WF-04`).
- **Authentication:** Required.
- **Allowed Roles:** `CUSTOMER` (attempt owner), `ADMIN`.
- **Request Parameters:** Path `id` (ObjectId of payment attempt).
- **Request Body:** None.
- **Expected Response (`200 OK`):** Current payment attempt state after gateway query.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `404 NOT_FOUND` (missing or not owned by customer) | `502 PAYMENT_GATEWAY_ERROR`.

### `GET /api/v1/payments`

- **Purpose:** View payment attempts (`CUS-05`, `ADM-06`, `PAY-06`). Customer sees only own attempts; Admin sees all attempts across the network.
- **Authentication:** Required.
- **Allowed Roles:** `CUSTOMER`, `ADMIN`.
- **Request Parameters:**
  - Query: `page`, `limit`, `status` (`INITIATED` | `PENDING` | `SUCCESS` | `FAILED` | `CANCELLED` | `EXPIRED`), `reconciliationStatus` (`NONE` | `REQUIRED` | `RESOLVED` — Admin only), `parcelId`, `customerId` (Admin only), `fromDate`, `toDate`, `sortOrder`.
- **Request Body:** None.
- **Expected Response (`200 OK`):** Paginated list of payment attempts (`attemptNumber`, `amountPoisha`, `currency`, `status`, `providerTransactionId`, `reconciliationStatus`, `initiatedAt`, `validatedAt`, `completedAt`, `failureReason`, parcel summary).
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN`.

### `GET /api/v1/payments/:id`

- **Purpose:** View single payment attempt details and associated manual refunds.
- **Authentication:** Required.
- **Allowed Roles:** `CUSTOMER` (owner), `ADMIN`.
- **Request Parameters:** Path `id` (ObjectId).
- **Request Body:** None.
- **Expected Response (`200 OK`):** Payment attempt object + linked `financial_adjustments` refunds.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `404 NOT_FOUND`.

### `PATCH /api/v1/payments/:id/reconciliation`

- **Purpose:** Admin resolves a late or duplicate payment attempt flagged `reconciliationStatus: "REQUIRED"` (`PAY-05`, `PAY-10`). Audited.
- **Authentication:** Required.
- **Allowed Roles:** `ADMIN`.
- **Request Parameters:** Path `id` (ObjectId).
- **Request Body (`.strict()`):**
  ```json
  {
    "reconciliationStatus": "RESOLVED",
    "reason": "Verified late payment on cancelled parcel; manual refund recorded"
  }
  ```
- **Expected Response (`200 OK`):** Updated payment record.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN` | `404 NOT_FOUND`.
  - `409 INVALID_TRANSITION`: Payment `reconciliationStatus` is `NONE`.

### `GET /api/v1/payments/adjustments`

- **Purpose:** List manual financial adjustments (`PAY-09`, `ADM-07`). Customers see only their own `REFUND` records; Admins see all `REFUND` and `ADDITIONAL_CHARGE` records.
- **Authentication:** Required.
- **Allowed Roles:** `CUSTOMER`, `ADMIN`.
- **Request Parameters:**
  - Query: `page`, `limit`, `type` (`REFUND` | `ADDITIONAL_CHARGE` — Customer restricted to `REFUND`), `status` (`RECORDED` | `COMPLETED` | `CANCELLED`), `parcelId`, `customerId` (Admin only), `fromDate`, `toDate`.
- **Request Body:** None.
- **Expected Response (`200 OK`):** Paginated list of `financial_adjustments`.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN`.

### `POST /api/v1/payments/adjustments/refunds`

- **Purpose:** Admin records a manual prepaid refund (`PAY-09`, `ADM-07`, `BR-PAY-15`–`18`). Validates sum of non-cancelled refunds does not exceed `payment.amountPoisha`; updates `parcels.paymentStatus` (`PARTIALLY_REFUNDED` or `REFUNDED`). Audited.
- **Authentication:** Required.
- **Allowed Roles:** `ADMIN`.
- **Request Parameters:** None.
- **Request Body (`.strict()`):**
  ```json
  {
    "parcelId": "674f...",
    "paymentId": "6750...",
    "amountPoisha": 6000,
    "reason": "Cancelled before origin receipt per client refund policy",
    "reference": "BKASH-REF-20261203-01",
    "status": "COMPLETED"
  }
  ```
  *(`status` optional, defaults to `RECORDED` or `COMPLETED` when `reference` supplied.)*
- **Expected Response (`201 Created`):** Created `financial_adjustments` (`type: "REFUND"`) document.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN` | `404 NOT_FOUND`.
  - `422 DOMAIN_RULE_VIOLATION`: Payment is not `SUCCESS`, mismatched parcel/customer, or refund total exceeds `payment.amountPoisha`.

### `POST /api/v1/payments/adjustments/additional-charges`

- **Purpose:** Admin records a manual pre-dispatch additional charge for a prepaid parcel whose verified weight exceeded declared weight (`database-design.md` §9.5, `CONF-API-02`). Starts as `RECORDED` (or `COMPLETED` with `reference`); blocks dispatch while `RECORDED`. Audited.
- **Authentication:** Required.
- **Allowed Roles:** `ADMIN`.
- **Request Parameters:** None.
- **Request Body (`.strict()`):**
  ```json
  {
    "parcelId": "674f...",
    "amountPoisha": 4000,
    "verifiedWeightGrams": 2500,
    "reason": "Verified weight 2.5 kg exceeded declared 1.0 kg",
    "reference": null
  }
  ```
- **Expected Response (`201 Created`):** Created `financial_adjustments` (`type: "ADDITIONAL_CHARGE"`) document.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN` | `404 NOT_FOUND`.
  - `409 INVALID_TRANSITION`: Parcel is not `PREPAID` or already dispatched past `RECEIVED_AT_ORIGIN`.

### `PATCH /api/v1/payments/adjustments/:id/complete`

- **Purpose:** Mark a `RECORDED` manual refund or prepaid additional charge as `COMPLETED` with a receipt/settlement reference (unblocking prepaid dispatch if `ADDITIONAL_CHARGE`). Audited.
- **Authentication:** Required.
- **Allowed Roles:** `ADMIN`.
- **Request Parameters:** Path `id` (ObjectId).
- **Request Body (`.strict()`):**
  ```json
  {
    "reference": "CASH-DHK01-20261203-99",
    "reason": "Additional charge collected manually at origin counter"
  }
  ```
- **Expected Response (`200 OK`):** Updated adjustment with `status: "COMPLETED"`, `completedAt`.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN` | `404 NOT_FOUND` | `409 INVALID_TRANSITION`.

### `PATCH /api/v1/payments/adjustments/:id/cancel`

- **Purpose:** Cancel a `RECORDED` (unsettled) financial adjustment without hard deletion. Recomputes `parcels.paymentStatus` if cancelling a refund. Audited.
- **Authentication:** Required.
- **Allowed Roles:** `ADMIN`.
- **Request Parameters:** Path `id` (ObjectId).
- **Request Body (`.strict()`):** `{ "reason": "Entered duplicate adjustment record" }`.
- **Expected Response (`200 OK`):** Updated adjustment with `status: "CANCELLED"`.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN` | `404 NOT_FOUND` | `409 INVALID_TRANSITION`.

---

## 10. COD Management Module (`/api/v1/cod`)

### `GET /api/v1/cod`

- **Purpose:** List COD transaction records (`ADM-06`, `BR-COD-17`). `OPERATOR` sees records strictly scoped to their own `branchId`; `ADMIN` sees all records and branch/status filters.
- **Authentication:** Required.
- **Allowed Roles:** `OPERATOR` (own branch only), `ADMIN`.
- **Request Parameters:**
  - Query: `page`, `limit`, `branchId` (**`ADMIN` only**; rejected for Operator), `status` (`PENDING` | `COLLECTED` | `REMITTED` | `RECONCILED` | `DISCREPANCY` | `CANCELLED`), `reconciliationStatus` (`PENDING` | `MATCHED` | `DISCREPANCY` | `RESOLVED`), `fromDate`, `toDate`, `sortBy` (`createdAt` | `collectedAt` | `remittedAt`), `sortOrder`.
- **Request Body:** None.
- **Expected Response (`200 OK`):** Paginated list of `cod_transactions` with parcel `trackingId`, `expectedDeliveryChargePoisha`, `expectedCodAmountPoisha`, `expectedCollectionPoisha`, `collectedAmountPoisha`, `remittedAmountPoisha`, `status`, `reconciliationStatus`, `collectedAt`, `remittedAt`.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN`.

### `GET /api/v1/cod/:id`

- **Purpose:** View a single COD transaction record and its append-only `adjustments` history (`ADM-06`, `BR-COD-14`).
- **Authentication:** Required.
- **Allowed Roles:** `OPERATOR` (if `cod.branchId === req.user.branchId`), `ADMIN`.
- **Request Parameters:** Path `id` (ObjectId).
- **Request Body:** None.
- **Expected Response (`200 OK`):** Full `cod_transactions` document with parcel & collector summary.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `404 NOT_FOUND` (missing or out-of-branch).

### `POST /api/v1/cod/:id/remit`

- **Purpose:** Admin records branch COD cash handover/remittance (`BR-COD-08`, `database-design.md` §10.4). Sets `remittedAmountPoisha`, `remittedAt`, `remittedByUserId`, `status: "REMITTED"`, and sets `reconciliationStatus` to `MATCHED` (if equal to `collectedAmountPoisha`) or `DISCREPANCY`. Audited.
- **Authentication:** Required.
- **Allowed Roles:** `ADMIN`.
- **Request Parameters:** Path `id` (ObjectId).
- **Request Body (`.strict()`):**
  ```json
  {
    "remittedAmountPoisha": 166000,
    "reason": "Daily cash handover verified against deposit slip #442"
  }
  ```
- **Expected Response (`200 OK`):** Updated `cod_transactions` document.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN` | `404 NOT_FOUND`.
  - `409 INVALID_TRANSITION`: COD record is not in `COLLECTED` status.

### `PATCH /api/v1/cod/:id/reconcile`

- **Purpose:** Admin updates `reconciliationStatus` (e.g., resolving a `DISCREPANCY` to `RESOLVED` or marking `RECONCILED`) with an audit reason (`BR-COD-16`).
- **Authentication:** Required.
- **Allowed Roles:** `ADMIN`.
- **Request Parameters:** Path `id` (ObjectId).
- **Request Body (`.strict()`):**
  ```json
  {
    "reconciliationStatus": "RESOLVED",
    "reason": "Branch manager settled short cash deposit of ৳50"
  }
  ```
- **Expected Response (`200 OK`):** Updated `cod_transactions` document.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN` | `404 NOT_FOUND` | `409 INVALID_TRANSITION`.

### `POST /api/v1/cod/:id/adjustments`

- **Purpose:** Append an audited correction entry to `cod_transactions.adjustments` without overwriting original `collectedAmountPoisha` (`BR-COD-10`, `BR-COD-16`).
- **Authentication:** Required.
- **Allowed Roles:** `ADMIN`.
- **Request Parameters:** Path `id` (ObjectId).
- **Request Body (`.strict()`):**
  ```json
  {
    "newExpectedCollectionPoisha": 168000,
    "verifiedWeightGrams": 2500,
    "reason": "Admin-approved pre-dispatch weight correction"
  }
  ```
- **Expected Response (`201 Created`):** Updated `cod_transactions` with appended adjustment entry.
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN` | `404 NOT_FOUND`.
  - `409 INVALID_TRANSITION`: Expected collection revision attempted after dispatch or on terminal/cancelled COD record (`BR-COD-11`, `database-design.md` §10.2).

---

## 11. Dashboard, Reports & Audit Module (`/api/v1/dashboard` & `/api/v1/audit-logs`)

### `GET /api/v1/dashboard/operator`

- **Purpose:** Branch-scoped operational summary (`OPS-01`) showing parcel counts by status, incoming count, at-branch custody count, and COD collected totals for the operator's assigned branch (using `Asia/Dhaka` today/month boundaries). Never returns company-wide revenue.
- **Authentication:** Required.
- **Allowed Roles:** `OPERATOR`.
- **Request Parameters:**
  - Query (optional): `fromDate`, `toDate` (`Asia/Dhaka` bounds; defaults to today in `Asia/Dhaka`).
- **Request Body:** None.
- **Expected Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Operator dashboard retrieved",
    "data": {
      "branch": { "_id": "674e...", "branchCode": "DHK-01", "name": "Dhaka Dhanmondi Branch" },
      "parcelCountsByStatus": {
        "BOOKED": 4,
        "RECEIVED_AT_ORIGIN": 6,
        "IN_TRANSIT": 3,
        "RECEIVED_AT_DESTINATION": 5,
        "OUT_FOR_DELIVERY": 7,
        "DELIVERED": 18,
        "DELIVERY_FAILED": 2,
        "RETURN_TO_SENDER": 1,
        "CANCELLED": 1
      },
      "queues": {
        "atBranchCount": 18,
        "incomingCount": 3
      },
      "codSummary": {
        "collectedTodayPoisha": 450000,
        "pendingRemittancePoisha": 120000
      }
    }
  }
  ```
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN`.

### `GET /api/v1/dashboard/admin`

- **Purpose:** Management overview (`ADM-01`, `ADM-06`) showing network-wide parcel counts by status, total bookings (today/month/all-time in `Asia/Dhaka`), prepaid net totals (successful payments minus non-cancelled refunds), pending prepaid counts/amounts, and COD expected/collected/remitted/discrepancy totals.
- **Authentication:** Required.
- **Allowed Roles:** `ADMIN`.
- **Request Parameters:**
  - Query (optional): `branchId` (optional branch drill-down), `fromDate`, `toDate` (`Asia/Dhaka` bounds).
- **Request Body:** None.
- **Expected Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Admin dashboard retrieved",
    "data": {
      "timezone": "Asia/Dhaka",
      "bookings": { "today": 42, "thisMonth": 620, "total": 1840 },
      "parcelCountsByStatus": { "...": "..." },
      "prepaid": {
        "grossPaidPoisha": 9200000,
        "refundedPoisha": 18000,
        "netPrepaidPoisha": 9182000,
        "pendingUnpaidCount": 9,
        "pendingUnpaidPoisha": 96000,
        "reconciliationRequiredCount": 1
      },
      "cod": {
        "expectedPendingPoisha": 3400000,
        "collectedPoisha": 12500000,
        "remittedPoisha": 11800000,
        "discrepancyCount": 1
      }
    }
  }
  ```
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN`.

### `GET /api/v1/audit-logs`

- **Purpose:** Read-only append-only audit trail (`ADM-09`) covering actions on users, branches, pricing, parcels, payments, adjustments, and COD.
- **Authentication:** Required.
- **Allowed Roles:** `ADMIN`.
- **Request Parameters:**
  - Query: `page` (default `1`), `limit` (default `20`, max `100`), `targetType` (`USER` | `BRANCH` | `PRICING_RULE` | `PARCEL` | `PAYMENT` | `COD_TRANSACTION` | `FINANCIAL_ADJUSTMENT`), `targetId` (ObjectId), `actorUserId` (ObjectId), `parcelId` (ObjectId), `action`, `fromDate`, `toDate`, `sortOrder` (`asc` | `desc`, default `desc`).
- **Request Body:** None.
- **Expected Response (`200 OK`):** Paginated list of `audit_logs` (`actorUserId`, `actorRole`, `action`, `targetType`, `targetId`, `parcelId`, `before`, `after`, `reason`, `requestId`, `createdAt`).
- **Possible Error Responses:**
  - `400 VALIDATION_ERROR` | `401 AUTH_UNAUTHORIZED` | `403 FORBIDDEN`.

---

*End of REST API endpoints reference.*
