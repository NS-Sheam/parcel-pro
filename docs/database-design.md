# ParcelPro — Database Design

| Item | Value |
| --- | --- |
| Document | MongoDB collection design, relationships and data rules |
| Project | ParcelPro — simple branch-based courier management |
| Source of truth | *ParcelPro Client Project Brief*, v1.0, plus the client’s **Simple Open Questions Answers** |
| Status | **Proposed for approval — no Mongoose models implemented yet** |
| Scope | Phase 1 database design only; no application code, routes or models |
| Companion documents | `docs/requirements.md`, `docs/business-rules.md`, `docs/project-scope.md`, `docs/open-questions.md`, `docs/erd.md` |

> This document turns the approved conceptual data requirements into a concrete MongoDB collection design. It does not authorise implementation. The design follows the simplified scope: one parcel per booking, sender drop-off, direct branch-to-branch movement, destination delivery, prepaid or COD payment, branch isolation and public tracking. Pickup, rider assignment, GPS, route optimisation, maps, barcode hardware, hubs, multi-piece shipments and notifications are excluded.

---

## 1. Purpose and boundaries

### 1.1 What this document covers

- The final proposed collection set and the reason each collection exists.
- Fields, data types, required/optional status, defaults, validation, unique constraints, indexes and relationships.
- The parcel status lifecycle and allowed transitions at the data level.
- Role-based permissions and branch-level access restrictions that the data model must support.
- The prepaid payment and COD transaction workflows.
- Assumptions and decisions that still require client confirmation or technical approval.

### 1.2 What this document does not cover

- Mongoose schema code, controllers, services, routes or migrations.
- API request/response contracts.
- UI screens.
- SSLCommerz account setup or credentials.
- Client legal, refund, COD-limit, pricing-boundary or retention policy.

### 1.3 Design principles

1. **Use MongoDB ObjectId references** for application relationships. The Better Auth collections follow Better Auth’s own identifier rules, verified in the Phase 1 spike.
2. **Store money as integer BDT poisha.** `৳1 = 100 poisha`. No floating-point money.
3. **Store weight as integer grams.** Pricing converts grams to kilograms and rounds partial kilograms up, as required by the delivery-charge rule.
4. **Store timestamps in UTC.** Display and reporting use `Asia/Dhaka`.
5. **Keep movement and audit history append-only.** There are no update/delete routes for `tracking_histories` or `audit_logs`.
6. **Keep the current parcel state as a queryable cache.** `tracking_histories` is the event history; `parcels.status`, custody and terminal timestamps are updated atomically with each event.
7. **Snapshot business facts.** A parcel stores the delivery-charge calculation and branch references used at booking so later price or branch changes do not rewrite history.
8. **Never store card data.** Only gateway references and outcomes are stored.
9. **No hard deletes for operational or financial records.** Deactivation and terminal states replace deletion.
10. **Keep the model small.** Add a collection only where a requirement or business rule cannot be represented safely in an existing one.

### 1.4 Naming and type conventions

| Convention | Rule |
| --- | --- |
| Collection names | `snake_case`, plural, for example `tracking_histories` |
| Field names | `camelCase` |
| Enum values | `SCREAMING_SNAKE_CASE` |
| References | `ObjectId` with a `*Id` field name |
| Money | Integer poisha, field suffix `Poisha` |
| Weight | Integer grams, field suffix `Grams` |
| Timestamps | `Date`, stored in UTC; Mongoose `timestamps: true` supplies `createdAt` and `updatedAt` |
| Soft state | `status`, `isActive`, or explicit lifecycle fields; never a hard delete |

---

## 2. Review of existing database work

### 2.1 What already exists

| Area | Existing state | Assessment |
| --- | --- | --- |
| `api/src/config/db.ts` | Mongoose connection using `DATABASE_URL`. | Correct starting point. Needs environment validation before production. |
| `api/src/modules/branch/branch.model.ts` | `branchCode`, `name`, `address`, `district`, `area`, `phone`, timestamps; unique `branchCode`. | Mostly matches the approved branch fields. Missing active status and deactivation metadata. |
| `api/src/modules/branch/branch.interface.ts` | TypeScript interface for the branch fields. | Matches the model; will need the new status fields. |
| `api/src/modules/branch/branch.service.ts` | List, read and create; read-then-create duplicate check. | Prototype. The unique index must be the real duplicate guard. |
| `api/src/modules/branch/branch.controller.ts` | Writes `req.body` directly and returns HTTP 200 on create. | Prototype. Needs validation, allow-listed fields and correct status codes in implementation. |
| `api/src/modules/parcel/` | Empty directory; no model or code. | No parcel schema exists yet. |
| `web/` | Default Next.js starter. | No database or domain code. |
| `parcelpro-client/` | Empty directory with an empty `.git/` marker only. | No source or documentation to preserve. |
| `api/.env` | Contains `DATABASE_URL` and apparent credential material; no `api/.gitignore`. | **Security issue.** Rotate the credential, add ignore rules and remove it from shared storage before implementation. |

### 2.2 What is already correct and should be kept

- The `branches` collection name and existing field names (`branchCode`, `name`, `address`, `district`, `area`, `phone`) are simple and match the approved scope.
- `branchCode` is already unique at the schema level.
- Timestamps are enabled on the branch schema.
- The conceptual data requirements in `docs/requirements.md` §8 already identify the right entities: user, auth, branch, parcel, parcel event, payment attempt, COD record, manual refund, pricing rule and audit log.
- The business rules already require separate expected/collected/remitted COD facts, immutable tracking history, one successful prepaid payment, no hard deletes and integer-safe money.
- The existing branch model does not need a destructive rewrite; it needs additive fields and proper service-layer validation.

### 2.3 Required additive change to the existing branch model

| Change | Reason |
| --- | --- |
| Add `isActive` boolean, default `true` | Required for branch selection and deactivation rules. |
| Add `deactivatedAt` and `deactivatedByUserId` | Supports audit and operational history without deleting the branch. |
| Add indexes for `district + isActive` and `isActive + name` | Supports public branch lists, booking selection and Admin search. |
| Keep `branchCode` unique | Existing correct behaviour; no rename needed. |
| Keep `address` as a string plus separate `district` and `area` | Avoids unnecessary refactoring and still supports structured search. |

No branch is deleted. Deactivation is a status change guarded by the parcel-custody rule.

---

## 3. Final collection structure

### 3.1 Collection catalog

| Collection | Purpose | Source requirement |
| --- | --- | --- |
| `users` | Canonical customer, operator and Admin identity; role, status and branch assignment. | AUTH-01–AUTH-08, ADM-03, ADM-04 |
| `accounts` | Better Auth credential and OAuth links. | Better Auth integration; AUTH-01, AUTH-02, AUTH-04 |
| `sessions` | Better Auth sessions and immediate revocation. | AUTH-07, NFR-SEC-04 |
| `verifications` | Better Auth password-reset and verification tokens. | PUB-05, AUTH-01 |
| `branches` | Physical drop-off and delivery locations; never deleted. | ADM-02, PUB-01, BR-BRN-01–BR-BRN-14 |
| `pricing_rules` | Versioned delivery-charge configuration. | ADM-08, PUB-03, BR-PRC-01–BR-PRC-22 |
| `parcels` | The parcel and its current commercial/operational state. | CUS-01–CUS-06, OPS-01–OPS-10, ADM-05 |
| `tracking_histories` | Immutable parcel events and status transitions. | TRK-01–TRK-05, BR-TRK-01–BR-TRK-11 |
| `payments` | Each online SSLCommerz payment attempt. | PAY-01–PAY-10 |
| `cod_transactions` | Expected, collected, remitted and reconciliation facts for COD. | PAY-07, OPS-07, ADM-06, BR-COD-01–BR-COD-18 |
| `financial_adjustments` | Manual prepaid refunds and manual prepaid additional charges, including a pre-dispatch weight difference. | PAY-09, ADM-07, BR-PRC-10, BR-PAY-15–BR-PAY-18 |
| `audit_logs` | Append-only administrative and financial audit trail. | ADM-09, NFR-SEC-07, BR-AUD-01–BR-AUD-04 |

### 3.2 Suggested versus final names

| Suggested collection | Final collection | Reason |
| --- | --- | --- |
| `users` | `users` | Kept. Extended as the canonical Better Auth user record. |
| `branches` | `branches` | Kept. Extended with active status. |
| `parcels` | `parcels` | Kept. |
| `tracking_histories` | `tracking_histories` | Kept. This is the parcel-event history. |
| `payments` | `payments` | Kept. Each document is one payment attempt, not a single mutable payment row. |
| `cod_transactions` | `cod_transactions` | Kept. One record per COD parcel. |
| — | `pricing_rules` | Required for versioned pricing and per-booking snapshots. |
| — | `financial_adjustments` | Required for manual prepaid refunds and any audited prepaid weight-difference charge. COD amount revisions stay on the COD record. |
| — | `audit_logs` | Required for audited Admin and financial actions. |
| — | `accounts`, `sessions`, `verifications` | Managed by Better Auth; not reimplemented by the application. |

### 3.3 Collections deliberately not created

| Not created | Why |
| --- | --- |
| `districts` | Bangladesh’s district list is static reference data. It can live in validated configuration until a real reference-data requirement appears. |
| `operators` | Operators are `users` with `role: OPERATOR` and one `branchId`. A separate collection would duplicate identity. |
| `refunds` | Manual prepaid refunds are a typed `financial_adjustments` record. A COD amount change is not a refund; it is an audited revision on `cod_transactions`. |
| `idempotency_keys` | Booking and payment idempotency keys are unique fields on `parcels` and `payments`. |
| `counters` | Parcel event sequence is maintained on the parcel and enforced by a unique compound index. |
| `notifications` | SMS and email status notifications are out of scope. |
| `delivery_attempts` | Attempts are immutable `tracking_histories` events; the parcel stores the current count. |
| `branch_assignment_history` | Current `branchId` plus audit logs and branch snapshots in events are sufficient for Phase 1. |

---

## 4. Collection specifications

### 4.1 `users`

**Purpose:** the canonical application identity for customers, operators and Admins. It is the Better Auth user collection extended with application-owned fields. Role, status and branch are server-owned and never accepted from public signup.

| Field | Type | Required | Default | Validation and notes |
| --- | --- | --- | --- | --- |
| `_id` | ObjectId | Yes | Generated | Primary key. Better Auth must be configured consistently. |
| `name` | String | Yes | — | Trimmed, 2–100 characters. |
| `email` | String | Yes | — | Lowercase, valid email, unique. Store canonical lowercase. |
| `emailVerified` | Boolean | Yes | `false` | Better Auth-managed. Email verification is not required at launch. |
| `image` | String | No | `null` | Optional profile picture URL; validate type and size at upload. |
| `phone` | String | No | `null` | Normalised Bangladeshi phone number; profile field. |
| `role` | String enum | Yes | `CUSTOMER` | `CUSTOMER`, `OPERATOR`, `ADMIN`. Public signup always creates `CUSTOMER`. |
| `status` | String enum | Yes | `ACTIVE` | `ACTIVE`, `SUSPENDED`, `DEACTIVATED`. Both non-active states block login. |
| `branchId` | ObjectId → `branches` | Conditional | `null` | Required for `OPERATOR`; must be `null` for `CUSTOMER` and `ADMIN`. Branch must be active when assigned. |
| `branchAssignedAt` | Date | No | `null` | When the current branch assignment began. Branch changes are audited. |
| `lastLoginAt` | Date | No | `null` | Updated on successful login. |
| `suspendedAt` | Date | No | `null` | Set when status becomes `SUSPENDED`. |
| `deactivatedAt` | Date | No | `null` | Set when status becomes `DEACTIVATED`. |
| `statusReason` | String | No | `null` | Optional internal reason for suspension or deactivation. Not public. |
| `createdAt` | Date | Yes | Now | UTC. |
| `updatedAt` | Date | Yes | Now | UTC. |

**Validation rules**

- `email` is unique and stored lowercase.
- `role` must be one of the three approved roles.
- `OPERATOR` must have exactly one active `branchId`.
- `CUSTOMER` and `ADMIN` must not have a `branchId`.
- A user cannot be both suspended and deactivated; `status` is the single source.
- The last active Admin cannot be suspended or deactivated. This is enforced in the service layer inside a transaction or guarded update.
- Public signup and profile update must never accept `role`, `status`, `branchId`, `emailVerified` or `lastLoginAt`.
- Suspension or deactivation must invalidate active sessions and be checked on every protected request.

**Unique constraints and indexes**

| Index | Type | Purpose |
| --- | --- | --- |
| `{ email: 1 }` | Unique | Login and identity uniqueness. |
| `{ role: 1, status: 1 }` | Compound | Admin user lists and role counts. |
| `{ branchId: 1, status: 1 }` | Compound, partial on `branchId` existing | Operator lists per branch. |
| `{ createdAt: -1 }` | Single | Recent-user views. |

**Relationships**

- One user has many `accounts` and `sessions`.
- One customer has many `parcels`, `payments` and `financial_adjustments`.
- One operator belongs to one `branch`.
- One user performs many `audit_logs` entries and many `tracking_histories` events.

---

### 4.2 `accounts` (Better Auth-managed)

**Purpose:** stores Better Auth credential and OAuth account links. This collection is owned by Better Auth; the application must not expose it or duplicate its credentials.

| Field | Type | Required | Default | Validation and notes |
| --- | --- | --- | --- | --- |
| `_id` | ObjectId | Yes | Generated | Better Auth record id. |
| `userId` | ObjectId → `users` | Yes | — | Owner. |
| `providerId` | String | Yes | — | `credential` or `google`. |
| `accountId` | String | Yes | — | Provider account identifier. |
| `password` | String | No | `null` | Password hash only; never returned or logged. Better Auth-managed. |
| `accessToken` | String | No | `null` | OAuth token; never exposed. |
| `refreshToken` | String | No | `null` | OAuth token; never exposed. |
| `idToken` | String | No | `null` | OAuth token; never exposed. |
| `accessTokenExpiresAt` | Date | No | `null` | OAuth expiry. |
| `refreshTokenExpiresAt` | Date | No | `null` | OAuth expiry. |
| `scope` | String | No | `null` | OAuth scope. |
| `createdAt` | Date | Yes | Now | UTC. |
| `updatedAt` | Date | Yes | Now | UTC. |

**Constraints and indexes**

- Unique `{ providerId: 1, accountId: 1 }`.
- Index `{ userId: 1 }`.
- Never store card data, raw passwords or plaintext tokens in application logs.

**Relationship:** many accounts belong to one user.

---

### 4.3 `sessions` (Better Auth-managed)

**Purpose:** active login sessions and immediate revocation.

| Field | Type | Required | Default | Validation and notes |
| --- | --- | --- | --- | --- |
| `_id` | ObjectId | Yes | Generated | Better Auth record id. |
| `userId` | ObjectId → `users` | Yes | — | Session owner. |
| `token` | String | Yes | — | Unique session token; treat as a secret. |
| `expiresAt` | Date | Yes | — | Expiry timestamp. |
| `ipAddress` | String | No | `null` | Optional request metadata. |
| `userAgent` | String | No | `null` | Optional request metadata. |
| `createdAt` | Date | Yes | Now | UTC. |
| `updatedAt` | Date | Yes | Now | UTC. |

**Constraints and indexes**

- Unique `{ token: 1 }`.
- Index `{ userId: 1 }`.
- TTL index on `{ expiresAt: 1 }` with `expireAfterSeconds: 0` is acceptable for expired sessions; sessions are not financial or operational records.
- Suspension or deactivation deletes the user’s sessions and is also checked per request.

**Relationship:** many sessions belong to one user.

---

### 4.4 `verifications` (Better Auth-managed)

**Purpose:** password-reset and verification tokens.

| Field | Type | Required | Default | Validation and notes |
| --- | --- | --- | --- | --- |
| `_id` | ObjectId | Yes | Generated | Better Auth record id. |
| `identifier` | String | Yes | — | Email or token subject. |
| `value` | String | Yes | — | Token value; treat as a secret. |
| `expiresAt` | Date | Yes | — | Expiry. |
| `createdAt` | Date | Yes | Now | UTC. |
| `updatedAt` | Date | Yes | Now | UTC. |

**Constraints and indexes**

- Unique `{ identifier: 1, value: 1 }`.
- TTL index on `{ expiresAt: 1 }` with `expireAfterSeconds: 0`.
- Never log the token value.

**Relationship:** verification records are associated with a user’s email or reset flow; no hard user reference is required by Better Auth.

---

### 4.5 `branches`

**Purpose:** physical branch records used for drop-off, destination, custody and public branch lists. Branches are never deleted.

| Field | Type | Required | Default | Validation and notes |
| --- | --- | --- | --- | --- |
| `_id` | ObjectId | Yes | Generated | Primary key. |
| `branchCode` | String | Yes | — | Unique. Uppercase alphanumeric with optional hyphen; 2–20 characters. Retain the existing field name. |
| `name` | String | Yes | — | 2–120 characters. |
| `address` | String | Yes | — | Street address; 5–250 characters. Publicly displayable at branch level, never as a parcel receiver address. |
| `district` | String | Yes | — | One of Bangladesh’s 64 districts. Used for pricing and search. |
| `area` | String | Yes | — | Local area or thana; 2–100 characters. |
| `phone` | String | Yes | — | Branch contact number; normalised. |
| `isActive` | Boolean | Yes | `true` | Only active branches can be selected for booking or assigned to operators. |
| `deactivatedAt` | Date | No | `null` | Set when deactivated. |
| `deactivatedByUserId` | ObjectId → `users` | No | `null` | Admin who deactivated the branch. |
| `createdAt` | Date | Yes | Now | UTC. |
| `updatedAt` | Date | Yes | Now | UTC. |

**Validation rules**

- `branchCode` is unique and immutable after creation unless an audited Admin correction is approved. Keeping it stable protects historical references.
- `district` must be a valid Bangladesh district.
- A branch cannot be deactivated while it is the `originBranchId`, `destinationBranchId` or `currentCustodyBranchId` of any non-terminal parcel. The service must check all three before setting `isActive: false`.
- A branch cannot be deactivated while an `ACTIVE` operator is assigned to it. Admin must reassign, suspend or deactivate those operators first.
- Deactivation never deletes the branch or rewrites parcel history.
- `deactivatedByUserId` is required when `isActive` is `false`.

**Unique constraints and indexes**

| Index | Type | Purpose |
| --- | --- | --- |
| `{ branchCode: 1 }` | Unique | Existing requirement; prevents duplicates. |
| `{ district: 1, isActive: 1 }` | Compound | Public coverage and booking selection. |
| `{ isActive: 1, name: 1 }` | Compound | Public branch list and Admin search. |
| `{ createdAt: -1 }` | Single | Admin recent-branch view. |

**Relationships**

- One branch employs many operators (`users.branchId`).
- One branch is the origin of many parcels.
- One branch is the destination of many parcels.
- One branch may currently hold many parcels.
- One branch is the location of many `tracking_histories` events.
- One branch holds many `cod_transactions`.

---

### 4.6 `pricing_rules`

**Purpose:** versioned delivery-charge configuration. The current active rule is used for new quotes and bookings; every parcel keeps a snapshot.

| Field | Type | Required | Default | Validation and notes |
| --- | --- | --- | --- | --- |
| `_id` | ObjectId | Yes | Generated | Primary key. |
| `version` | Number (integer) | Yes | — | Unique, positive, monotonic. |
| `currency` | String | Yes | `BDT` | Fixed to `BDT` in Phase 1. |
| `dhakaBasePoisha` | Number (integer) | Yes | `6000` | ৳60 for Dhaka-to-Dhaka up to the included weight. |
| `outsideDhakaBasePoisha` | Number (integer) | Yes | `12000` | ৳120 for any other route up to the included weight. |
| `includedWeightGrams` | Number (integer) | Yes | `1000` | 1 kg included in the base rate. |
| `extraKgRatePoisha` | Number (integer) | Yes | `2000` | ৳20 per extra kilogram or part-kilogram. |
| `dhakaDistricts` | Array of String | Yes | `["Dhaka"]` | The districts that qualify for the Dhaka-to-Dhaka rate. Exact boundary is `Q-CONF-01`; seed with `Dhaka` only until confirmed. |
| `minWeightGrams` | Number (integer) | No | `null` | Minimum accepted weight; pending `Q-CONF-01`. `null` means no configured minimum. |
| `maxWeightGrams` | Number (integer) | No | `null` | Maximum accepted weight; pending `Q-CONF-01`. `null` means no configured maximum. |
| `effectiveFrom` | Date | Yes | Now | When the rule becomes effective. |
| `effectiveTo` | Date | No | `null` | When the rule stops being effective; `null` while active. |
| `isActive` | Boolean | Yes | `true` | Exactly one active rule at a time. |
| `createdByUserId` | ObjectId → `users` | Yes | — | Admin who created the version. |
| `createdAt` | Date | Yes | Now | UTC. |
| `updatedAt` | Date | Yes | Now | UTC. |

**Validation rules**

- All poisha and gram values are non-negative integers; base rates and included weight must be positive.
- `minWeightGrams` must be less than or equal to `maxWeightGrams` when both are set.
- `dhakaDistricts` must contain at least one valid district.
- Only one rule may have `isActive: true`.
- Historical rules are never edited into a different price. A price change creates a new version and deactivates the previous one inside a transaction or guarded sequence.
- The fee calculator and booking engine must both read the same active rule.

**Unique constraints and indexes**

| Index | Type | Purpose |
| --- | --- | --- |
| `{ version: 1 }` | Unique | Version identity. |
| `{ isActive: 1 }` | Unique, partial `{ isActive: true }` | Exactly one active pricing rule. |
| `{ effectiveFrom: -1 }` | Single | Price history. |

**Relationship:** one pricing rule prices many parcels through a snapshot; parcels do not need a live foreign-key dependency after booking.

---

### 4.7 `parcels`

**Purpose:** the parcel, its immutable booking facts and its current operational state. This is the central operational collection.

| Field | Type | Required | Default | Validation and notes |
| --- | --- | --- | --- | --- |
| `_id` | ObjectId | Yes | Generated | Primary key. |
| `trackingId` | String | Yes | — | Random, unguessable public identifier. 12–16 uppercase alphanumeric characters; unique; never sequential. |
| `customerId` | ObjectId → `users` | Yes | — | Booking customer. Must have role `CUSTOMER`. |
| `bookingIdempotencyKey` | String | Yes | — | Client-generated key unique per customer; repeated booking returns the same parcel. |
| `sender` | Object | Yes | — | Embedded sender details. |
| `sender.name` | String | Yes | — | 2–100 characters. |
| `sender.phone` | String | Yes | — | Normalised phone. |
| `sender.email` | String | No | `null` | Optional; valid email if present. |
| `receiver` | Object | Yes | — | Embedded receiver details. |
| `receiver.name` | String | Yes | — | 2–100 characters. |
| `receiver.phone` | String | Yes | — | Normalised phone. |
| `receiver.address` | String | Yes | — | Street address; 5–250 characters. Internal-only. |
| `receiver.district` | String | Yes | — | Valid Bangladesh district. |
| `receiver.area` | String | Yes | — | Local area or thana; 2–100 characters. |
| `description` | String | Yes | — | 2–500 characters. Simple parcel description; no category workflow. |
| `originBranchId` | ObjectId → `branches` | Yes | — | Immutable after booking. Must be active at booking. |
| `destinationBranchId` | ObjectId → `branches` | Yes | — | Immutable after booking. Must be active at booking. May equal origin for same-branch parcels. |
| `currentCustodyBranchId` | ObjectId → `branches` | No | `null` | Changes only through a recorded transition. `null` while `BOOKED`; set on origin receipt; cleared on delivery; informational only for terminal cancellations. |
| `declaredWeightGrams` | Number (integer) | Yes | — | Customer-declared weight; positive. |
| `verifiedWeightGrams` | Number (integer) | No | `null` | Set by branch staff before dispatch; positive. |
| `chargeableWeightGrams` | Number (integer) | Yes | — | Current weight used for operational charge checks; starts as declared. A pre-dispatch correction is audited and does not rewrite the original pricing snapshot. |
| `paymentMethod` | String enum | Yes | — | `PREPAID` or `COD`. Immutable after booking. |
| `deliveryChargePoisha` | Number (integer) | Yes | — | Original booking charge snapshot; non-negative and immutable. A pre-dispatch weight difference never edits this field: prepaid differences use `financial_adjustments`; COD differences revise the COD expected collection. |
| `pricingSnapshot` | Object | Yes | — | Immutable calculation snapshot. |
| `pricingSnapshot.pricingRuleId` | ObjectId → `pricing_rules` | Yes | — | Rule used at booking. |
| `pricingSnapshot.version` | Number | Yes | — | Pricing rule version. |
| `pricingSnapshot.originDistrict` | String | Yes | — | Origin district at booking. |
| `pricingSnapshot.destinationDistrict` | String | Yes | — | Destination district at booking. |
| `pricingSnapshot.isDhakaRoute` | Boolean | Yes | — | Whether both districts qualified for the Dhaka rate. |
| `pricingSnapshot.basePoisha` | Number | Yes | — | Base charge used. |
| `pricingSnapshot.includedWeightGrams` | Number | Yes | — | Included weight at booking. |
| `pricingSnapshot.chargeableWeightGrams` | Number | Yes | — | Weight used for calculation. |
| `pricingSnapshot.extraKg` | Number | Yes | — | Extra kilograms charged. |
| `pricingSnapshot.extraKgRatePoisha` | Number | Yes | — | Extra-kilogram rate. |
| `pricingSnapshot.totalDeliveryChargePoisha` | Number | Yes | — | Must equal `deliveryChargePoisha`. |
| `pricingSnapshot.quotedAt` | Date | Yes | — | When the quote was calculated. |
| `codAmountPoisha` | Number (integer) | Yes | `0` | Customer-entered COD amount. Must be `0` for `PREPAID`; non-negative for `COD`. Limits pending `Q-CONF-03`. |
| `paymentStatus` | String enum | Yes | — | `UNPAID`, `PAID`, `PARTIALLY_REFUNDED`, `REFUNDED`, `NOT_APPLICABLE`. `NOT_APPLICABLE` for COD. |
| `paidAmountPoisha` | Number (integer) | Yes | `0` | Sum of successful prepaid payments minus nothing; refunds are tracked separately. |
| `status` | String enum | Yes | `BOOKED` | `BOOKED`, `RECEIVED_AT_ORIGIN`, `IN_TRANSIT`, `RECEIVED_AT_DESTINATION`, `OUT_FOR_DELIVERY`, `DELIVERED`, `DELIVERY_FAILED`, `RETURN_TO_SENDER`, `CANCELLED`. |
| `deliveryAttemptCount` | Number (integer) | Yes | `0` | 0–3. Incremented only by a failed-delivery event. |
| `outForDeliveryByUserId` | ObjectId → `users` | No | `null` | Current delivery operator, for operational visibility. |
| `expectedDeliveryDate` | Date | No | `null` | Simple configurable estimate; not route-based. |
| `receivedAtOriginAt` | Date | No | `null` | Terminal timestamp for the origin receipt. |
| `dispatchedAt` | Date | No | `null` | Set on dispatch. |
| `receivedAtDestinationAt` | Date | No | `null` | Set on destination receipt. |
| `outForDeliveryAt` | Date | No | `null` | Set when out for delivery. |
| `deliveredAt` | Date | No | `null` | Terminal timestamp. |
| `returnedAt` | Date | No | `null` | Terminal timestamp for `RETURN_TO_SENDER`. |
| `cancelledAt` | Date | No | `null` | Terminal timestamp for `CANCELLED`. |
| `cancellation` | Object | No | `null` | Present only when cancelled. |
| `cancellation.reason` | String | Conditional | — | Required when cancelled; 3–500 characters. |
| `cancellation.byUserId` | ObjectId → `users` | Conditional | — | Customer owner or Admin. |
| `cancellation.physicalReturnRequired` | Boolean | No | `false` | True when the parcel was in transit or at the destination at cancellation. |
| `cancellation.physicalReturnCompletedAt` | Date | No | `null` | Set by an audited follow-up event; not a new parcel status. |
| `lastEventSequence` | Number (integer) | Yes | `0` | Last tracking-history sequence; used for atomic event ordering. |
| `createdAt` | Date | Yes | Now | UTC. |
| `updatedAt` | Date | Yes | Now | UTC. |

**Validation rules**

- `trackingId` is unique and never derived from the ObjectId or a sequential counter.
- `originBranchId` and `destinationBranchId` are required, must exist and must be active at booking.
- `currentCustodyBranchId` may only be set to the origin, destination or a branch that has received the parcel through an allowed transition.
- `declaredWeightGrams` and `chargeableWeightGrams` must be positive; `verifiedWeightGrams` is optional but positive when present.
- `chargeableWeightGrams` starts equal to `declaredWeightGrams`. A pre-dispatch verification sets `verifiedWeightGrams` and updates `chargeableWeightGrams`; it never edits `deliveryChargePoisha` or `pricingSnapshot`. The resulting money difference is recorded on the prepaid or COD path described in §9.5 and §10.2.
- `paymentMethod` is immutable after booking.
- `deliveryChargePoisha` and `pricingSnapshot.totalDeliveryChargePoisha` must match and be non-negative integers.
- `paymentMethod: PREPAID` requires `codAmountPoisha: 0` and `paymentStatus` in `UNPAID`, `PAID`, `PARTIALLY_REFUNDED` or `REFUNDED`.
- `paymentMethod: COD` requires `codAmountPoisha >= 0` and `paymentStatus: NOT_APPLICABLE`.
- `status` must be one of the approved states. Terminal states are `DELIVERED`, `RETURN_TO_SENDER` and `CANCELLED`.
- A prepaid parcel cannot move from `RECEIVED_AT_ORIGIN` to `IN_TRANSIT` or `OUT_FOR_DELIVERY` unless net prepaid paid (successful payment plus completed additional charges minus non-cancelled refunds) covers the effective delivery charge and no `financial_adjustments` record for the parcel is an `ADDITIONAL_CHARGE` still in `RECORDED` status.
- A COD parcel cannot move to `DELIVERED` unless its `cod_transactions` record is `COLLECTED` with `collectedAmountPoisha` equal to `expectedCollectionPoisha`.
- `deliveryAttemptCount` cannot exceed 3.
- `cancellation.reason` and `cancellation.byUserId` are required when `status: CANCELLED`.
- `cancellation.physicalReturnRequired` is true when cancellation happens from `IN_TRANSIT`, `RECEIVED_AT_DESTINATION`, `OUT_FOR_DELIVERY` or `DELIVERY_FAILED`.
- No endpoint updates `sender`, `receiver`, origin or destination after booking in Phase 1.
- A cancelled parcel cannot be reopened, paid, dispatched, delivered or retried.
- No hard delete.

**Unique constraints and indexes**

| Index | Type | Purpose |
| --- | --- | --- |
| `{ trackingId: 1 }` | Unique | Public lookup and identity. |
| `{ customerId: 1, bookingIdempotencyKey: 1 }` | Unique | Safe booking retries per customer. |
| `{ customerId: 1, createdAt: -1 }` | Compound | “My parcels” list. |
| `{ originBranchId: 1, status: 1, createdAt: -1 }` | Compound | Origin branch queues. |
| `{ destinationBranchId: 1, status: 1, createdAt: -1 }` | Compound | Destination branch queues and incoming parcels. |
| `{ currentCustodyBranchId: 1, status: 1, updatedAt: -1 }` | Compound | “At branch now” queue. |
| `{ status: 1, createdAt: -1 }` | Compound | Admin dashboard and global filtering. |
| `{ paymentMethod: 1, paymentStatus: 1, createdAt: -1 }` | Compound | Pending-prepaid and COD monitoring. |
| `{ receiver.phone: 1 }` | Single | Staff lookup by receiver phone; DB access is restricted and the field is never public. |
| `{ createdAt: -1 }` | Single | Recent parcels and Admin list default. |

**Relationships**

- Many parcels belong to one customer.
- Many parcels originate at one branch.
- Many parcels are destined for one branch.
- Zero or one branch is the current custody branch.
- One parcel has many `tracking_histories`.
- One parcel has many `payments` (attempts).
- One COD parcel has one `cod_transactions` record.
- One parcel has many `financial_adjustments`.
- One parcel references one pricing rule snapshot.

---

### 4.8 `tracking_histories`

**Purpose:** immutable parcel events. This is the authoritative movement/status history and the source of the public timeline.

| Field | Type | Required | Default | Validation and notes |
| --- | --- | --- | --- | --- |
| `_id` | ObjectId | Yes | Generated | Primary key. |
| `parcelId` | ObjectId → `parcels` | Yes | — | Owner. |
| `sequence` | Number (integer) | Yes | — | Monotonic per parcel, starting at 1. Unique with `parcelId`. |
| `eventType` | String enum | Yes | — | `STATUS_CHANGE`, `WEIGHT_VERIFIED`, `CANCELLATION_RETURN_COMPLETED`, `CORRECTION`. A delivery attempt is a `STATUS_CHANGE` to `DELIVERY_FAILED`; the attempt number is kept in `metadata`. |
| `fromStatus` | String enum | No | `null` | Previous parcel status; `null` for non-status events. |
| `toStatus` | String enum | No | `null` | New parcel status; `null` for non-status events. |
| `actorUserId` | ObjectId → `users` | No | `null` | `null` only for a system expiry. |
| `actorRole` | String enum | No | `null` | `CUSTOMER`, `OPERATOR`, `ADMIN`, `SYSTEM`. |
| `actorBranchId` | ObjectId → `branches` | No | `null` | Branch of record at the time of the action. |
| `occurredAt` | Date | Yes | Now | Server timestamp; never client-supplied. |
| `note` | String | No | `null` | Internal note; maximum 500 characters; never public. |
| `reasonCode` | String | No | `null` | Failure reason or cancellation reason code. |
| `metadata` | Object | No | `null` | Small event-specific facts, such as attempt number or weight. No PII beyond what is necessary. |
| `createdAt` | Date | Yes | Now | UTC; immutable. |

**Validation rules**

- `sequence` is assigned atomically from `parcels.lastEventSequence` and cannot be reused.
- `STATUS_CHANGE` requires `fromStatus` and `toStatus` and must match an allowed transition.
- `actorUserId` is required unless `actorRole: SYSTEM`.
- `actorBranchId` is required for operator actions.
- `occurredAt` is server-generated UTC; operators cannot backdate.
- `note` is internal-only and must be excluded from public projections.
- No update or delete operations are exposed. Corrections are new `CORRECTION` events with a reason.
- The current parcel status must be reconcilable with the latest `STATUS_CHANGE` event.

**Unique constraints and indexes**

| Index | Type | Purpose |
| --- | --- | --- |
| `{ parcelId: 1, sequence: 1 }` | Unique | Deterministic ordering and duplicate prevention. |
| `{ parcelId: 1, occurredAt: 1 }` | Compound | Timeline reads. |
| `{ actorBranchId: 1, occurredAt: -1 }` | Compound | Branch activity review. |
| `{ occurredAt: -1 }` | Single | Admin recent-history view. |

**Relationships**

- Many events belong to one parcel.
- Many events occur at one branch.
- Many events are performed by one user (or system).
- Events are append-only and are never referenced as mutable child records.

---

### 4.9 `payments`

**Purpose:** each online SSLCommerz payment attempt for a prepaid delivery charge. One successful attempt is allowed per parcel.

| Field | Type | Required | Default | Validation and notes |
| --- | --- | --- | --- | --- |
| `_id` | ObjectId | Yes | Generated | Primary key. |
| `parcelId` | ObjectId → `parcels` | Yes | — | Parcel being paid for. |
| `customerId` | ObjectId → `users` | Yes | — | Paying customer; must own the parcel. |
| `attemptNumber` | Number (integer) | Yes | — | Starts at 1; unique per parcel. |
| `provider` | String | Yes | `SSLCOMMERZ` | Fixed in Phase 1. |
| `purpose` | String | Yes | `DELIVERY_CHARGE` | Fixed in Phase 1. A prepaid weight-difference charge is a manual `financial_adjustments` record, not a second online charge. |
| `amountPoisha` | Number (integer) | Yes | — | Must equal the parcel’s `deliveryChargePoisha` at initiation. Positive integer. |
| `currency` | String | Yes | `BDT` | Fixed in Phase 1. |
| `status` | String enum | Yes | `INITIATED` | `INITIATED`, `PENDING`, `SUCCESS`, `FAILED`, `CANCELLED`, `EXPIRED`. |
| `idempotencyKey` | String | Yes | — | Client/server-generated unique key for initiation and retries. |
| `providerTransactionId` | String | No | `null` | Gateway transaction reference; unique when present. |
| `providerValidationId` | String | No | `null` | Gateway validation reference, if supplied. |
| `gatewayReference` | String | No | `null` | Additional gateway reference; non-sensitive. |
| `initiatedAt` | Date | Yes | Now | UTC. |
| `validatedAt` | Date | No | `null` | When server-to-server validation succeeded. |
| `completedAt` | Date | No | `null` | When the attempt reached a final outcome. |
| `failureReason` | String | No | `null` | Safe, non-sensitive reason. |
| `reconciliationStatus` | String enum | Yes | `NONE` | `NONE`, `REQUIRED`, `RESOLVED`. Set `REQUIRED` for a success after cancellation or terminal state. |
| `createdAt` | Date | Yes | Now | UTC. |
| `updatedAt` | Date | Yes | Now | UTC. |

**Validation rules**

- `amountPoisha` must be a positive integer and must match the parcel’s delivery charge at initiation.
- `idempotencyKey` is unique. A repeated initiation with the same key returns the existing attempt.
- `providerTransactionId` is unique when present.
- At most one attempt per parcel may be `SUCCESS`. This is enforced by a partial unique index, not only by application code.
- A late failure or cancel notification must never downgrade a `SUCCESS` attempt.
- A success after cancellation or a terminal state sets `reconciliationStatus: REQUIRED`; it does not change the parcel status.
- A cancelled or terminal parcel cannot start a new payment.
- Card data, CVV, full gateway payloads and raw credentials are never stored.

**Unique constraints and indexes**

| Index | Type | Purpose |
| --- | --- | --- |
| `{ idempotencyKey: 1 }` | Unique | Safe payment initiation retries. |
| `{ providerTransactionId: 1 }` | Unique, partial on non-null | Gateway reference uniqueness. |
| `{ parcelId: 1, attemptNumber: 1 }` | Unique | Ordered attempts per parcel. |
| `{ parcelId: 1, status: 1 }` | Unique, partial `{ status: "SUCCESS" }` | At most one successful payment per parcel. |
| `{ customerId: 1, createdAt: -1 }` | Compound | Customer payment history. |
| `{ status: 1, createdAt: -1 }` | Compound | Admin payment monitoring. |

**Relationships**

- Many payment attempts belong to one parcel.
- Many payment attempts belong to one customer.
- One successful payment may have many `financial_adjustments` refunds. A prepaid additional charge is not linked to a payment.
- Payment success does not itself change parcel status.

---

### 4.10 `cod_transactions`

**Purpose:** one COD record per COD parcel, holding expected, collected, remitted and reconciliation facts. It is created at booking for COD parcels with status `PENDING`.

| Field | Type | Required | Default | Validation and notes |
| --- | --- | --- | --- | --- |
| `_id` | ObjectId | Yes | Generated | Primary key. |
| `parcelId` | ObjectId → `parcels` | Yes | — | Unique; one COD record per parcel. |
| `branchId` | ObjectId → `branches` | Yes | — | Destination branch responsible for collection and remittance. |
| `expectedDeliveryChargePoisha` | Number (integer) | Yes | — | Effective delivery charge expected at collection. Starts at the parcel’s immutable booking charge and may be revised only before dispatch through the audited weight-adjustment path. The original booking charge remains in `parcels.pricingSnapshot`. |
| `expectedCodAmountPoisha` | Number (integer) | Yes | — | Snapshot of the customer-entered COD amount; immutable. |
| `expectedCollectionPoisha` | Number (integer) | Yes | — | Must equal the current `expectedDeliveryChargePoisha` plus `expectedCodAmountPoisha`. |
| `collectedAmountPoisha` | Number (integer) | Yes | `0` | Recorded at delivery. Must equal the current expected collection for a successful COD delivery. |
| `collectedByUserId` | ObjectId → `users` | No | `null` | Destination operator who recorded collection. |
| `collectedAt` | Date | No | `null` | Server timestamp. |
| `status` | String enum | Yes | `PENDING` | `PENDING`, `COLLECTED`, `REMITTED`, `RECONCILED`, `DISCREPANCY`, `CANCELLED`. |
| `remittedAmountPoisha` | Number (integer) | Yes | `0` | Amount recorded as handed over/remitted. |
| `remittedAt` | Date | No | `null` | When remittance was recorded. |
| `remittedByUserId` | ObjectId → `users` | No | `null` | Admin or authorised staff who recorded remittance. |
| `reconciliationStatus` | String enum | Yes | `PENDING` | `PENDING`, `MATCHED`, `DISCREPANCY`, `RESOLVED`. |
| `adjustments` | Array of Object | Yes | `[]` | Append-only pre-dispatch revisions to the expected collection caused by a verified weight difference. |
| `adjustments.previousExpectedCollectionPoisha` | Number (integer) | Conditional | — | Expected collection before this revision. |
| `adjustments.newExpectedCollectionPoisha` | Number (integer) | Conditional | — | Expected collection after this revision. |
| `adjustments.differencePoisha` | Number (integer) | Conditional | — | Signed difference (`new` minus `previous`); never zero. |
| `adjustments.verifiedWeightGrams` | Number (integer) | Conditional | — | Verified weight that justified the revision. |
| `adjustments.reason` | String | Conditional | — | Required for every adjustment. |
| `adjustments.adjustedByUserId` | ObjectId → `users` | Conditional | — | Admin or authorised staff who made the correction. |
| `adjustments.adjustedAt` | Date | Conditional | — | UTC. |
| `createdAt` | Date | Yes | Now | UTC. |
| `updatedAt` | Date | Yes | Now | UTC. |

**Validation rules**

- Only COD parcels have a `cod_transactions` record.
- `expectedCollectionPoisha` must equal `expectedDeliveryChargePoisha + expectedCodAmountPoisha`.
- `expectedDeliveryChargePoisha` may change only before the parcel leaves origin custody (before `IN_TRANSIT` or `OUT_FOR_DELIVERY`) and only through the audited weight-adjustment path in §10.2. It is never negative.
- `expectedCodAmountPoisha` is immutable after booking.
- `collectedAmountPoisha` must be a non-negative integer. For a delivery to complete, it must equal the current `expectedCollectionPoisha`.
- A short or unrecorded collection blocks `DELIVERED` at the service layer.
- `collectedByUserId` is required when `status` moves to `COLLECTED`.
- `branchId` must be the destination branch or the branch that actually collected the cash.
- `status` and `reconciliationStatus` are separate: collection status describes the cash event; reconciliation describes the later handover check.
- `adjustments` are append-only and allowed only before dispatch. They never rewrite `collectedAmountPoisha`, `remittedAmountPoisha` or the original booking snapshot. Each entry records the previous and new expected collection, the verified weight, a reason and the actor.
- A cancelled or returned parcel’s COD record becomes `CANCELLED`; no collection is expected.
- Sender payout is not represented as a payment or transfer in the application. It is manual outside the app.

**Unique constraints and indexes**

| Index | Type | Purpose |
| --- | --- | --- |
| `{ parcelId: 1 }` | Unique | One COD record per parcel. |
| `{ branchId: 1, status: 1, collectedAt: -1 }` | Compound | Branch COD queues and daily totals. |
| `{ status: 1, createdAt: -1 }` | Compound | Admin COD monitoring. |
| `{ reconciliationStatus: 1, createdAt: -1 }` | Compound | Remittance/reconciliation review. |

**Relationships**

- One COD transaction belongs to one parcel.
- One COD transaction belongs to one branch.
- One COD transaction is collected by zero or one user.
- One COD transaction is remitted by zero or one user.

---

### 4.11 `financial_adjustments`

**Purpose:** manual prepaid money corrections. A refund is a `type: REFUND` record; a pre-dispatch weight-difference charge on a prepaid parcel is a `type: ADDITIONAL_CHARGE` record. COD expected-collection revisions are not recorded here; they stay on `cod_transactions` so there is only one source of truth for the cash the receiver must pay.

| Field | Type | Required | Default | Validation and notes |
| --- | --- | --- | --- | --- |
| `_id` | ObjectId | Yes | Generated | Primary key. |
| `parcelId` | ObjectId → `parcels` | Yes | — | Parcel affected. |
| `paymentId` | ObjectId → `payments` | Conditional | `null` | Required for a `REFUND`; must be `null` for an `ADDITIONAL_CHARGE`. |
| `customerId` | ObjectId → `users` | Yes | — | Customer affected. |
| `type` | String enum | Yes | — | `REFUND`, `ADDITIONAL_CHARGE`. |
| `amountPoisha` | Number (integer) | Yes | — | Positive integer. Direction is determined by `type`. |
| `currency` | String | Yes | `BDT` | Fixed in Phase 1. |
| `verifiedWeightGrams` | Number (integer) | No | `null` | Verified weight that justified an `ADDITIONAL_CHARGE`; null for a refund. |
| `reason` | String | Yes | — | 3–500 characters. Required for audit and customer visibility. |
| `status` | String enum | Yes | `RECORDED` | `RECORDED`, `COMPLETED`, `CANCELLED`. |
| `method` | String | Yes | `MANUAL` | No automated gateway refund in Phase 1. |
| `reference` | String | No | `null` | Bank/MFS/manual receipt reference. |
| `recordedByUserId` | ObjectId → `users` | Yes | — | Admin who recorded it. |
| `approvedByUserId` | ObjectId → `users` | No | `null` | Required if the client’s refund policy requires a second approver; pending `Q-CONF-04`. |
| `recordedAt` | Date | Yes | Now | UTC. |
| `completedAt` | Date | No | `null` | When the manual refund or additional charge was settled. |
| `createdAt` | Date | Yes | Now | UTC. |
| `updatedAt` | Date | Yes | Now | UTC. |

**Validation rules**

- `amountPoisha` must be a positive integer.
- A `REFUND` must reference a `SUCCESS` payment and belong to the same parcel/customer. `paymentId` is required.
- The sum of non-cancelled refunds for a payment cannot exceed that payment’s `amountPoisha`.
- An `ADDITIONAL_CHARGE` is allowed only for a prepaid parcel, only before dispatch, and only when a verified weight difference justifies it. `paymentId` must be null. It requires a reason, the verified weight and an audit log entry.
- An `ADDITIONAL_CHARGE` starts as `RECORDED` and becomes `COMPLETED` only when the additional amount has been manually collected and a reference recorded. A parcel cannot dispatch while an `ADDITIONAL_CHARGE` is still `RECORDED`.
- A prepaid refund caused by an over-declared weight is a `REFUND`. It does not block dispatch; the customer is owed the difference.
- Manual additional charges are recorded, not collected through SSLCommerz. A second online payment flow is not included unless the client approves it.
- COD weight differences revise `cod_transactions.expectedDeliveryChargePoisha` and `expectedCollectionPoisha`; they are never recorded as a `REFUND` or `ADDITIONAL_CHARGE` here.
- Refunds are visible to the customer and Admin; additional charges are internal financial records.
- No hard delete. Cancellation of an adjustment is a status change with an audit entry.

**Unique constraints and indexes**

| Index | Type | Purpose |
| --- | --- | --- |
| `{ parcelId: 1, createdAt: -1 }` | Compound | Parcel financial history. |
| `{ parcelId: 1, type: 1, status: 1 }` | Compound | Outstanding prepaid additional-charge dispatch guard. |
| `{ paymentId: 1 }` | Single-field, partial on non-null | Refunds against a payment. |
| `{ customerId: 1, createdAt: -1 }` | Compound | Customer payment/refund history. |
| `{ type: 1, status: 1, createdAt: -1 }` | Compound | Admin reconciliation and reporting. |

**Relationships**

- Many adjustments belong to one parcel.
- Many refunds may belong to one successful payment.
- Many adjustments belong to one customer.
- Adjustments are recorded and approved by users.

---

### 4.12 `audit_logs`

**Purpose:** append-only audit trail for sensitive administrative and financial actions that are not parcel movements.

| Field | Type | Required | Default | Validation and notes |
| --- | --- | --- | --- | --- |
| `_id` | ObjectId | Yes | Generated | Primary key. |
| `actorUserId` | ObjectId → `users` | No | `null` | `null` only for a system action. |
| `actorRole` | String enum | Yes | — | `CUSTOMER`, `OPERATOR`, `ADMIN`, `SYSTEM`. |
| `action` | String | Yes | — | Allow-listed action code, for example `BRANCH_DEACTIVATED`, `USER_SUSPENDED`, `PRICE_VERSION_CREATED`, `PARCEL_CANCELLED`, `REFUND_RECORDED`, `COD_CORRECTION_RECORDED`. |
| `targetType` | String enum | Yes | — | `USER`, `BRANCH`, `PRICING_RULE`, `PARCEL`, `PAYMENT`, `COD_TRANSACTION`, `FINANCIAL_ADJUSTMENT`. |
| `targetId` | ObjectId | Yes | — | Affected record. |
| `parcelId` | ObjectId → `parcels` | No | `null` | Convenience reference when the target is parcel-related. |
| `before` | Object | No | `null` | Relevant before-values; never secrets or card data. |
| `after` | Object | No | `null` | Relevant after-values; never secrets or card data. |
| `reason` | String | No | `null` | Required for cancellations, suspensions, corrections and refunds. |
| `requestId` | String | No | `null` | Request correlation id. |
| `ipAddress` | String | No | `null` | Optional actor IP. |
| `userAgent` | String | No | `null` | Optional actor user agent. |
| `createdAt` | Date | Yes | Now | UTC; immutable. |

**Validation rules**

- Records are append-only. There are no update or delete routes.
- `reason` is required for destructive or financial actions.
- `before` and `after` must never contain passwords, tokens, card data or gateway credentials.
- PII is minimised; prefer IDs and changed field names over copied personal data.
- Retention follows the client’s approved policy (`Q-CONF-08`). No TTL index is created before that decision.

**Indexes**

| Index | Type | Purpose |
| --- | --- | --- |
| `{ targetType: 1, targetId: 1, createdAt: -1 }` | Compound | Record history. |
| `{ actorUserId: 1, createdAt: -1 }` | Compound | Actor review. |
| `{ action: 1, createdAt: -1 }` | Compound | Action review. |
| `{ createdAt: -1 }` | Single | Recent audit feed. |

**Relationship:** many audit records are performed by zero or one user and may reference any supported target type.

---

## 5. Relationship summary

| Relationship | Cardinality | Rule |
| --- | --- | --- |
| User → Account | 1 : N | One user may have credential and Google accounts. |
| User → Session | 1 : N | Sessions are revocable immediately. |
| Branch → Operator | 1 : N | An operator has exactly one current branch. |
| Customer → Parcel | 1 : N | A customer may book many parcels; one parcel has one customer. |
| Branch → Parcel (origin) | 1 : N | Immutable after booking. |
| Branch → Parcel (destination) | 1 : N | Immutable after booking. |
| Branch → Parcel (custody) | 1 : N | Changes only through transitions. |
| Pricing rule → Parcel | 1 : N | The parcel keeps a snapshot; the rule may later be inactive. |
| Parcel → Tracking history | 1 : N | Append-only events. |
| Parcel → Payment | 1 : N | Each document is an attempt; at most one success. |
| Parcel → COD transaction | 1 : 0..1 | Only COD parcels; one record. |
| Parcel → Financial adjustment | 1 : N | Manual prepaid refunds and additional charges. |
| Payment → Financial adjustment | 1 : N | Refunds may reference the successful payment. |
| User → Audit log | 1 : N | Actor attribution; system actions have no user. |

The Mermaid ER diagram is in `docs/erd.md`.

---

## 6. Parcel status lifecycle

### 6.1 States

| State | Meaning | Custody | Terminal |
| --- | --- | --- | --- |
| `BOOKED` | Booking exists; parcel not yet received. | None / customer | No |
| `RECEIVED_AT_ORIGIN` | Origin branch has accepted the parcel. | Origin branch | No |
| `IN_TRANSIT` | Origin dispatched; destination has not received. | In transit | No |
| `RECEIVED_AT_DESTINATION` | Destination branch has received the parcel. | Destination branch | No |
| `OUT_FOR_DELIVERY` | Destination branch is delivering. | Destination branch | No |
| `DELIVERED` | Receiver has the parcel. | Receiver | Yes |
| `DELIVERY_FAILED` | An attempt failed; parcel remains at destination. | Destination branch | No |
| `RETURN_TO_SENDER` | Final failure; returned to sender. | Return path | Yes |
| `CANCELLED` | Booking cancelled before delivery. | None / physical return if applicable | Yes |

### 6.2 Allowed transitions

| ID | From → To | Actor | Data-level precondition | Required data change |
| --- | --- | --- | --- | --- |
| T-01 | `BOOKED` → `RECEIVED_AT_ORIGIN` | Origin operator | Operator’s branch = `originBranchId`; parcel exists and is not cancelled. | Set `currentCustodyBranchId` to origin; set `receivedAtOriginAt`; append event. |
| T-02 | `BOOKED` → `CANCELLED` | Customer owner or Admin | Parcel is still `BOOKED`; customer owns it or actor is Admin; reason supplied. | Set `cancelledAt`, `cancellation`; append event. |
| T-03 | `RECEIVED_AT_ORIGIN` → `IN_TRANSIT` | Origin operator | Operator’s branch = origin; origin ≠ destination; prepaid payment covers the effective charge with no `ADDITIONAL_CHARGE` still `RECORDED` where applicable. | Set `dispatchedAt`; append event. |
| T-04 | `RECEIVED_AT_ORIGIN` → `OUT_FOR_DELIVERY` | Origin operator | Origin = destination; prepaid payment covers the effective charge with no `ADDITIONAL_CHARGE` still `RECORDED` where applicable. | Set `outForDeliveryAt`, `outForDeliveryByUserId`; append event. |
| T-05 | `IN_TRANSIT` → `RECEIVED_AT_DESTINATION` | Destination operator | Operator’s branch = `destinationBranchId`. | Set `currentCustodyBranchId` to destination; set `receivedAtDestinationAt`; append event. |
| T-06 | `RECEIVED_AT_DESTINATION` → `OUT_FOR_DELIVERY` | Destination operator | Operator’s branch = destination or current custody. | Set `outForDeliveryAt`, `outForDeliveryByUserId`; append event. |
| T-07 | `OUT_FOR_DELIVERY` → `DELIVERED` | Destination operator | Receiver name supplied; for COD, full collection recorded. | Set `deliveredAt`; set custody to `null`; set COD `COLLECTED`; append event. |
| T-08 | `OUT_FOR_DELIVERY` → `DELIVERY_FAILED` | Destination operator | Reason supplied; attempt count will be ≤ 3. | Increment `deliveryAttemptCount`; keep custody; append event. |
| T-09 | `DELIVERY_FAILED` → `OUT_FOR_DELIVERY` | Destination operator | `deliveryAttemptCount < 3`. | Set `outForDeliveryAt`; append event. |
| T-10 | `DELIVERY_FAILED` → `RETURN_TO_SENDER` | Destination operator | `deliveryAttemptCount = 3`. | Set `returnedAt`; append event. |
| T-11 | Non-terminal → `CANCELLED` | Admin | Any non-terminal state before delivery; reason supplied. | Set `cancelledAt`, `cancellation`; set `physicalReturnRequired` where applicable; append event. |
| T-12 | `BOOKED` → `CANCELLED` | System | Unpaid prepaid booking older than 24 hours and not received. | Set `cancelledAt`, system cancellation marker; append event. |

### 6.3 Disallowed transitions

- Any transition out of `DELIVERED`, `RETURN_TO_SENDER` or `CANCELLED`.
- Any reverse transition.
- Skipping `RECEIVED_AT_ORIGIN`.
- Moving to `IN_TRANSIT` when origin equals destination.
- Dispatching a prepaid parcel without a successful payment that covers the effective charge.
- Delivering a COD parcel without a full `COLLECTED` record.
- A customer cancelling after origin receipt.
- An operator cancelling a parcel.
- An operator acting outside their branch scope.
- A failure without a reason.
- A fourth delivery attempt.
- Reopening a cancelled parcel.

### 6.4 Same-branch path

```text
BOOKED → RECEIVED_AT_ORIGIN → OUT_FOR_DELIVERY → DELIVERED
                                      └──────────→ DELIVERY_FAILED → RETURN_TO_SENDER (after 3)
```

`IN_TRANSIT` and `RECEIVED_AT_DESTINATION` are skipped.

### 6.5 Cancellation and physical return

`CANCELLED` is terminal and does not transition to a return status. When an in-transit or destination parcel is cancelled:

1. `parcels.status` becomes `CANCELLED`.
2. `cancellation.physicalReturnRequired` becomes `true`.
3. An audited `STATUS_CHANGE` event records the cancellation.
4. A later `CANCELLATION_RETURN_COMPLETED` event records the physical return, with actor, branch and time.
5. `cancellation.physicalReturnCompletedAt` is set by that event.

This preserves the simple state machine without pretending a cancelled parcel is “in transit” again.

---

## 7. Role-based permissions

### 7.1 Permission matrix

| Capability | Visitor | Customer | Operator | Admin |
| --- | --- | --- | --- | --- |
| View public branches, coverage and fee calculator | Yes | Yes | Yes | Yes |
| Track by Tracking ID (privacy projection) | Yes | Yes | Yes | Yes |
| Register / log in as customer | Yes | Yes | No | No |
| Staff login | No | No | Yes | Yes |
| Book one parcel | No | Yes | No | No |
| View own parcels, payments and refunds | No | Yes | No | No |
| Cancel own parcel while `BOOKED` | No | Yes | No | No |
| View branch-scoped parcels | No | No | Yes | Yes |
| Receive at origin | No | No | Yes, origin branch | No normal branch operation |
| Verify weight before dispatch | No | No | Yes, origin branch | Yes, audited |
| Dispatch to destination | No | No | Yes, origin branch | No normal branch operation |
| Receive at destination | No | No | Yes, destination branch | No normal branch operation |
| Mark out for delivery | No | No | Yes, destination branch | No normal branch operation |
| Deliver or record failure/retry | No | No | Yes, destination branch | No normal branch operation |
| Process return to sender | No | No | Yes, destination branch | No normal branch operation |
| Record COD collection | No | No | Yes, destination branch | Yes, audited correction only |
| Cancel any non-terminal parcel | No | No | No | Yes, with reason |
| Manage branches | No | No | No | Yes |
| Manage operators and users | No | No | No | Yes |
| Manage pricing | No | No | No | Yes |
| View all payments and COD totals | No | No | Branch operational counts only | Yes |
| Record manual refunds / additional charges | No | No | No | Yes |
| View audit history | No | No | No | Yes |

### 7.2 Enforcement rules

- Authorization is server-side and deny-by-default.
- Role is loaded from the current `users` record, not trusted from a token claim or client input.
- Customer queries always include `customerId` from the authenticated user.
- Operator queries always include a branch scope; an operator cannot supply a different branch as a query parameter.
- Admin queries may be unscoped but every sensitive action is audited.
- Public routes use an explicit projection and never return the full parcel document.

---

## 8. Branch-level access restrictions

### 8.1 Read scope

An operator may read a parcel only when at least one is true:

- `originBranchId` equals the operator’s `branchId`.
- `destinationBranchId` equals the operator’s `branchId`.
- `currentCustodyBranchId` equals the operator’s `branchId`.

This supports the approved views: booked here, destined here, incoming and at branch now. A request outside scope returns a non-enumerating “not found or not permitted” response.

### 8.2 Action scope

| Action | Required operator branch | Required parcel state |
| --- | --- | --- |
| Receive at origin | `originBranchId` | `BOOKED` |
| Verify weight | `originBranchId` | `RECEIVED_AT_ORIGIN` |
| Dispatch | `originBranchId` | `RECEIVED_AT_ORIGIN` |
| Receive at destination | `destinationBranchId` | `IN_TRANSIT` |
| Out for delivery | `destinationBranchId` or `currentCustodyBranchId` | `RECEIVED_AT_DESTINATION` or `DELIVERY_FAILED` |
| Deliver | `destinationBranchId` or `currentCustodyBranchId` | `OUT_FOR_DELIVERY` |
| Record failure | `destinationBranchId` or `currentCustodyBranchId` | `OUT_FOR_DELIVERY` |
| Return to sender | `destinationBranchId` or `currentCustodyBranchId` | `DELIVERY_FAILED` with three attempts |

### 8.3 Branch deactivation guard

A branch cannot be deactivated while it is the `originBranchId`, `destinationBranchId` or `currentCustodyBranchId` of any non-terminal parcel, or while an `ACTIVE` operator is assigned to it. Admin must resolve the parcels and reassign, suspend or deactivate the operators first. Deactivation is audited and never deletes the branch.

### 8.4 Customer and public scope

- Customers read only parcels where `customerId` matches their authenticated user id.
- Public tracking reads by `trackingId` and returns only status, event time, broad location and movement history.
- Public responses never include names, phone numbers, emails, addresses, COD amount, payment details, staff identities or internal notes.

---

## 9. Prepaid payment workflow

### 9.1 Booking and payment initiation

1. Customer submits a booking with `paymentMethod: PREPAID`.
2. The server validates the request, calculates the charge from the active `pricing_rules` document, and creates the parcel with `status: BOOKED`, `paymentStatus: UNPAID` and the pricing snapshot.
3. The server creates a `payments` attempt with `status: INITIATED`, a unique `idempotencyKey`, `attemptNumber: 1`, and the exact `deliveryChargePoisha`.
4. The server initiates SSLCommerz with the internal payment attempt id and the exact amount.
5. The customer completes, abandons or fails the gateway flow.

### 9.2 Confirmation

6. The gateway returns via success/fail/cancel and/or IPN.
7. The server validates the result **server-to-server**, including amount, currency, transaction reference and attempt identity.
8. On success, the server atomically:
   - sets `payments.status: SUCCESS`, `validatedAt`, `completedAt`, and the gateway reference;
   - sets `parcels.paymentStatus: PAID` and `paidAmountPoisha`;
   - does **not** change `parcels.status`;
   - appends an audit-safe payment outcome.
9. Repeated success notifications are idempotent no-ops.
10. A late failure or cancel notification cannot downgrade a successful payment.

### 9.3 Dispatch and expiry

11. Dispatch from `RECEIVED_AT_ORIGIN` requires net prepaid paid to cover the effective delivery charge, with no outstanding add-on charge.
12. An unpaid prepaid booking may expire after 24 hours only while it is still `BOOKED` and has not been received. Expiry sets `CANCELLED` and appends a system event.
13. Once the parcel is physically received, an unpaid booking must be resolved by Admin rather than silently expired.
14. A payment success after cancellation or a terminal state is recorded as `SUCCESS` with `reconciliationStatus: REQUIRED`; it does not change the parcel status.

### 9.4 Refunds

15. Refunds are manual. Admin records a `financial_adjustments` document with `type: REFUND`, the successful `paymentId`, amount, reason and reference.
16. The system updates `parcels.paymentStatus` to `PARTIALLY_REFUNDED` or `REFUNDED` based on the recorded refund total.
17. No automated gateway refund is implemented. Gateway settlement is reconciled manually.

### 9.5 Pre-dispatch weight difference (prepaid)

1. Origin staff record `verifiedWeightGrams` and set `chargeableWeightGrams` before dispatch. The booking charge and `pricingSnapshot` are never edited.
2. The server calculates the charge for the verified weight using the **same pricing rule version** recorded in the parcel snapshot.
3. If the charge is higher, Admin or authorised staff record a `financial_adjustments` document with `type: ADDITIONAL_CHARGE`, the difference, the verified weight and a reason.
4. Staff collect the difference manually and mark the adjustment `COMPLETED` with a reference. The parcel cannot dispatch while the adjustment is still `RECORDED`.
5. If the charge is lower, Admin records a `REFUND` for the difference. The refund is manual and does not block dispatch.
6. Every decision is audit-logged. The original online charge remains the `payments` record; there is no second SSLCommerz attempt.

### 9.6 Invariants

- At most one successful payment per parcel, enforced by a partial unique index.
- A prepaid parcel cannot be dispatched without a successful payment that covers the effective charge.
- A fully refunded prepaid parcel cannot dispatch.
- A prepaid parcel cannot dispatch with an `ADDITIONAL_CHARGE` still in `RECORDED`.
- A paid parcel is never charged again through a second online attempt.
- Card data is never stored.
- Payment success alone never changes parcel status.

---

## 10. COD transaction workflow

### 10.1 Booking

1. Customer submits a booking with `paymentMethod: COD` and a non-negative `codAmountPoisha`.
2. The server calculates the delivery charge and creates the parcel with `status: BOOKED`, `paymentStatus: NOT_APPLICABLE`.
3. The server creates one `cod_transactions` record with:
   - `expectedDeliveryChargePoisha` = parcel delivery charge;
   - `expectedCodAmountPoisha` = customer-entered COD amount;
   - `expectedCollectionPoisha` = the sum;
   - `status: PENDING`;
   - `reconciliationStatus: PENDING`.

### 10.2 Pre-dispatch weight difference (COD)

4. Origin staff record `verifiedWeightGrams` and set `chargeableWeightGrams` before dispatch. The booking charge and `pricingSnapshot` are never edited.
5. The server calculates the charge for the verified weight using the **same pricing rule version** recorded in the parcel snapshot.
6. If the charge differs, Admin or authorised staff append a `cod_transactions.adjustments` entry with the previous and new expected collection, the difference, the verified weight, a reason, the actor and the timestamp. They then update `expectedDeliveryChargePoisha` and `expectedCollectionPoisha` to the new values.
7. `expectedCodAmountPoisha` never changes. The revision is allowed only before the parcel leaves origin custody; after dispatch the expected collection is fixed. The customer-facing tracking view shows that the payable amount was updated, not the internal reason.
8. Every decision is audit-logged. There is no separate refund or additional-charge record for a COD weight difference.

### 10.3 Delivery

9. Destination operator marks the parcel `OUT_FOR_DELIVERY`.
10. At delivery, the operator records the cash collected.
11. The server requires `collectedAmountPoisha === expectedCollectionPoisha`. No partial COD.
12. On success, the server atomically:
   - sets `cod_transactions.status: COLLECTED`, `collectedAmountPoisha`, `collectedByUserId`, `collectedAt`;
   - sets `parcels.status: DELIVERED`, `deliveredAt`, `currentCustodyBranchId: null`;
   - appends the delivery event.
13. If the amount is short or missing, delivery is rejected. A discrepancy is an explicit Admin-controlled state, not a silent edit.

### 10.4 Remittance and reconciliation

14. Admin or authorised staff records `remittedAmountPoisha`, `remittedAt` and `remittedByUserId`.
15. `reconciliationStatus` moves to `MATCHED`, `DISCREPANCY` or `RESOLVED`.
16. Corrections are append-only `adjustments` with a reason, actor and timestamp; the original collected amount is never overwritten.
17. Sender payout is manual outside the application and is not modelled as a transfer.

### 10.5 Cancellation and return

18. If a COD parcel is cancelled or returned before delivery, `cod_transactions.status` becomes `CANCELLED`; no collection is expected.
19. A returned parcel is terminal and cannot later be delivered.

### 10.6 Invariants

- Exactly one `cod_transactions` record per COD parcel.
- No `cod_transactions` record for a prepaid parcel.
- The expected collection is fixed once the parcel leaves origin custody.
- Delivery is blocked unless the full expected amount is recorded.
- COD expected, collected and remitted values are separate fields.
- Admin corrections are audited and append-only.
- No card data is involved.

---

## 11. Index and constraint summary

### 11.1 Unique constraints

| Collection | Unique key | Purpose |
| --- | --- | --- |
| `users` | `email` | Identity. |
| `accounts` | `providerId + accountId` | One provider identity. |
| `sessions` | `token` | Session identity. |
| `verifications` | `identifier + value` | Token identity. |
| `branches` | `branchCode` | Branch identity. |
| `pricing_rules` | `version` | Price version identity. |
| `pricing_rules` | `isActive: true` (partial) | One active rule. |
| `parcels` | `trackingId` | Public identity. |
| `parcels` | `customerId + bookingIdempotencyKey` | Safe booking retry. |
| `tracking_histories` | `parcelId + sequence` | Ordered immutable events. |
| `payments` | `idempotencyKey` | Safe payment retry. |
| `payments` | `providerTransactionId` (sparse) | Gateway reference. |
| `payments` | `parcelId + attemptNumber` | Attempt ordering. |
| `payments` | `parcelId + status: SUCCESS` (partial) | One successful payment. |
| `cod_transactions` | `parcelId` | One COD record per parcel. |

### 11.2 Query-path indexes

The design intentionally indexes real query paths rather than every field:

- Customer parcel list: `customerId + createdAt`.
- Origin branch queue: `originBranchId + status + createdAt`.
- Destination branch queue and incoming: `destinationBranchId + status + createdAt`.
- Current custody queue: `currentCustodyBranchId + status + updatedAt`.
- Admin dashboard: `status + createdAt`.
- Pending prepaid / COD monitoring: `paymentMethod + paymentStatus + createdAt`.
- Tracking timeline: `parcelId + occurredAt`.
- Payment history: `customerId + createdAt`, `status + createdAt`.
- COD daily totals: `branchId + status + collectedAt`.
- Audit history: `targetType + targetId + createdAt`, `actorUserId + createdAt`.

### 11.3 Index cautions

- Do not add a text index over sender/receiver names or addresses; use escaped, prefix-style search only where needed.
- Do not index the COD amount or payment amount for public query paths.
- Do not add a TTL index to `tracking_histories` or `audit_logs` until retention is approved (`Q-CONF-08`).
- A TTL index on `sessions` and `verifications` is acceptable because those are authentication artifacts, not operational records.

---

## 12. Data integrity and concurrency

### 12.1 Current state and history

- `tracking_histories` is append-only and is the authoritative event history.
- `parcels.status`, `currentCustodyBranchId`, `deliveryAttemptCount` and terminal timestamps are current-state caches.
- Every transition updates the parcel and inserts the event in one transaction where MongoDB transactions are available.
- If transactions are unavailable, use an atomic conditional update with `lastEventSequence` and a compensating retry path. The design does not permit a silent partial write.
- The service must reject a transition if the parcel’s current status does not match the expected prior state.

### 12.2 Concurrency controls

- Booking idempotency: unique `{ customerId, bookingIdempotencyKey }`.
- Payment initiation idempotency: unique `idempotencyKey`.
- Payment success uniqueness: partial unique `{ parcelId, status: SUCCESS }`.
- Tracking sequence: unique `{ parcelId, sequence }` plus atomic increment of `lastEventSequence`.
- Status transitions: conditional update on the expected prior status.
- COD collection: conditional update on `status: PENDING` and the expected amount.
- Admin corrections: append-only records, never overwrite financial facts.

### 12.3 Referential integrity

MongoDB does not enforce foreign keys. The application must:

- validate referenced ObjectIds on write;
- prevent hard deletes of branches, users, parcels, payments, COD records and audit logs;
- keep historical branch/user references even after deactivation;
- snapshot the acting branch and role in tracking events;
- fail safely when a referenced record is missing.

### 12.4 Money and weight

- All money fields are integer poisha. There are no floating-point amounts.
- All weight fields are integer grams. Pricing converts grams to kilograms and uses `ceil` for partial kilograms.
- The **effective delivery charge** is derived, not stored: it is the charge for `chargeableWeightGrams` calculated with the parcel’s pricing rule version. Before weight verification it equals the booking charge.
- The **net prepaid paid** amount is derived: the successful payment plus completed `ADDITIONAL_CHARGE` amounts minus non-cancelled `REFUND` amounts.
- A prepaid parcel may dispatch only when net prepaid paid covers the effective delivery charge and no `ADDITIONAL_CHARGE` is still `RECORDED`.
- `expectedCollectionPoisha` is always `expectedDeliveryChargePoisha + expectedCodAmountPoisha`.
- Refund and adjustment totals are computed from append-only records, not by mutating the original payment, the original COD amount, or a collected/remitted total. A COD expected-collection revision is an append-only adjustment that may change only the expected fields before dispatch.

---

## 13. Security and privacy

- Database access is private, least-privilege and TLS-only in production.
- The application database user should have insert-only access to `tracking_histories` and `audit_logs` where the deployment permits separate roles.
- `users` and `accounts` secrets are never returned by any API.
- Password hashes, session tokens, verification tokens and gateway credentials are never logged.
- Card data is never stored, logged or sent to the application server.
- Public tracking uses an explicit allow-list projection: Tracking ID, status, event time, broad location and movement history.
- Internal notes, actor identity, sender/receiver details, full address, phone, email, payment details and COD amount are never public.
- PII is minimised in logs and error reports. Use request ids and object ids where possible.
- Profile images are validated for type and size and stored securely.
- The existing `api/.env` credential must be rotated before implementation. Add repository ignore rules and remove secrets from shared storage.

---

## 14. Implementation notes and migration from the existing scaffold

### 14.1 Existing branch model

The current `branches` model is close to the target. Implementation should add:

- `isActive` boolean, default `true`;
- `deactivatedAt` date;
- `deactivatedByUserId` ObjectId reference;
- the indexes listed in §4.5;
- service-layer validation and authorization;
- correct HTTP status codes and stable error codes.

Keep the existing `branchCode`, `name`, `address`, `district`, `area` and `phone` field names. Do not rename working fields without a valid reason.

### 14.2 Backfill

If the existing database contains branch documents:

1. Set `isActive: true` for every existing branch.
2. Leave `deactivatedAt` and `deactivatedByUserId` null.
3. Create the new indexes.
4. Verify `branchCode` uniqueness before adding the unique index if it is not already present.
5. Do not delete or rewrite existing branch records.

### 14.3 Seed data required before feature development

- One active `pricing_rules` version with the confirmed rates and `dhakaDistricts: ["Dhaka"]` until `Q-CONF-01` confirms the boundary.
- Branches supplied under `Q-CONF-05`, or clearly labelled demo branches.
- One initial Admin account, set up with client approval and a password change at handover.
- Demo operators, customers and parcel scenarios for UAT.

### 14.4 What must not be built yet

- No Mongoose models.
- No controllers, services or routes for parcels, payments, COD or refunds.
- No gateway integration.
- No seed script that embeds real credentials.
- No schema changes beyond the additive branch fields until this design is approved.

---

## 15. Assumptions and unresolved decisions

### 15.1 Technical assumptions requiring approval

| ID | Assumption | Why it matters | Status |
| --- | --- | --- | --- |
| DB-ASM-01 | `users` is the canonical Better Auth user collection, extended with `role`, `status`, `branchId` and profile fields. | Avoids duplicate identity records. | Proposed; verify in Phase 1 spike. |
| DB-ASM-02 | Better Auth is configured to use ObjectId-compatible identifiers for `users`, `accounts`, `sessions` and `verifications`. | Keeps references consistent with the rest of the schema. | Proposed; verify installed Better Auth behaviour. |
| DB-ASM-03 | Money is stored as integer poisha; weight as integer grams. | Prevents rounding errors and ambiguity. | Proposed. |
| DB-ASM-04 | `payments` stores online prepaid attempts only. Manual prepaid additional charges and refunds live in `financial_adjustments`; COD expected-collection revisions live on `cod_transactions`. | Preserves “one successful online payment” and avoids a second gateway flow. | Proposed; needs approval. |
| DB-ASM-05 | A COD parcel gets its `cod_transactions` record at booking, not at delivery. | Makes expected COD visible immediately and enforces one record per parcel. | Proposed. |
| DB-ASM-06 | No separate branch-assignment-history collection. Current `branchId`, audit logs and event snapshots preserve history. | Keeps the design small. | Proposed. |
| DB-ASM-07 | Cancellation physical return is tracked in `parcels.cancellation` and a `CANCELLATION_RETURN_COMPLETED` event, not as a new parcel status. | Preserves the approved terminal `CANCELLED` state. | Proposed. |
| DB-ASM-08 | A branch’s `branchCode` is immutable in normal operation; changes require an audited Admin correction. | Protects historical references. | Proposed. |
| DB-ASM-09 | No address, sender, receiver, origin or destination edits after booking in Phase 1. | The approved scope has no edit-booking feature. | Proposed. |
| DB-ASM-10 | `pricing_rules` has exactly one active version at a time; historic versions remain. | Simple pricing administration. | Proposed. |

### 15.2 Client-confirmation dependencies

| ID | Decision still required | Affects | Reference |
| --- | --- | --- | --- |
| DB-CONF-01 | Exact “Dhaka” boundary and min/max weight. | `pricing_rules.dhakaDistricts`, `minWeightGrams`, `maxWeightGrams`; booking validation. | `Q-CONF-01` |
| DB-CONF-02 | VAT, gateway fee, COD handling fee and return/redelivery charge. | Charge composition, refund amounts, `financial_adjustments` and COD expected amounts. | `Q-CONF-02` |
| DB-CONF-03 | COD minimum/maximum, sender payout policy and cash-holding rules. | COD validation, remittance fields, operational policy. | `Q-CONF-03` |
| DB-CONF-04 | Refund policy, cancellation charges and approver. | `financial_adjustments.status`, `approvedByUserId`, refund limits. | `Q-CONF-04` |
| DB-CONF-05 | Real branch list and coverage. | `branches` seed data and public coverage. | `Q-CONF-05` |
| DB-CONF-06 | Gateway, email, hosting and backup credentials. | Deployment and payment integration; not the schema shape. | `Q-CONF-06` |
| DB-CONF-07 | Budget and dates. | Delivery schedule; not the schema shape. | `Q-CONF-07` |
| DB-CONF-08 | Privacy, retention, compliance and data residency. | TTL/retention rules for audit, tracking, PII and financial records. | `Q-CONF-08` |

### 15.3 Open technical questions

| Question | Current proposed answer |
| --- | --- |
| Does the deployment support MongoDB transactions? | Confirm the replica-set setup in Phase 1. If not, use the documented compensating design. |
| Does Better Auth use ObjectId or string identifiers in the installed version? | Verify in the Phase 1 auth spike; configure consistently with `users._id`. |
| Should `payments` allow a second online payment for a weight adjustment? | No in this design. Prepaid differences are manual `financial_adjustments`; COD differences revise the COD expected collection. Revisit only with written approval. |
| Should `sessions` use a TTL index? | Yes, for expired sessions only. Revisit if the client requires session audit retention beyond `Q-CONF-08`. |
| Should `tracking_histories.note` ever be public? | No. Public tracking uses a strict allow-list. |
| Should receiver phone be indexed? | Yes, for staff lookup. Keep it out of public projections and logs. |

---

## 16. Approval checklist

Before implementation:

- [ ] Approve the collection set and the added `pricing_rules`, `financial_adjustments` and `audit_logs`.
- [ ] Approve the Better Auth `users`/`accounts`/`sessions`/`verifications` strategy.
- [ ] Approve integer poisha and integer grams.
- [ ] Approve one active pricing rule and versioned snapshots.
- [ ] Approve the cancellation physical-return representation.
- [ ] Approve the COD record creation point and remittance fields.
- [ ] Resolve or explicitly accept `Q-CONF-01`–`Q-CONF-08` as launch risks.
- [ ] Confirm MongoDB transaction support.
- [ ] Rotate the exposed database credential and secure the repository.
- [ ] Approve the ERD in `docs/erd.md`.
- [ ] Only then begin Phase 1 Mongoose model implementation.

---

## 17. Traceability

| Database area | Requirements | Business rules |
| --- | --- | --- |
| Users, accounts, sessions | AUTH-01–AUTH-08, ADM-03, ADM-04 | BR-ACC-01–BR-ACC-23 |
| Branches | ADM-02, PUB-01 | BR-BRN-01–BR-BRN-14 |
| Pricing | ADM-08, PUB-03, CUS-01 | BR-PRC-01–BR-PRC-22 |
| Parcels | CUS-01–CUS-06, OPS-01–OPS-10, ADM-05 | BR-LIFE-01–BR-LIFE-14 |
| Tracking histories | TRK-01–TRK-05 | BR-TRK-01–BR-TRK-11 |
| Payments | PAY-01–PAY-10 | BR-PAY-01–BR-PAY-25 |
| COD | PAY-07, OPS-07, ADM-06 | BR-COD-01–BR-COD-18 |
| Financial adjustments | PAY-09, ADM-07 | BR-PRC-10, BR-PAY-15–BR-PAY-18 |
| Audit logs | ADM-09 | BR-AUD-01–BR-AUD-04 |

---

*End of database design.*
