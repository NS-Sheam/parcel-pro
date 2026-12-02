# ParcelPro — Entity Relationship Diagram

| Item | Value |
| --- | --- |
| Document | Mermaid ER diagram, relationship rules and parcel state diagram |
| Project | ParcelPro — simple branch-based courier management |
| Status | **Proposed for approval — no Mongoose models implemented yet** |
| Companion documents | `docs/database-design.md`, `docs/requirements.md`, `docs/business-rules.md`, `docs/project-scope.md` |

> The detailed field definitions, validation rules and indexes are in `docs/database-design.md`. This document is the visual and relationship-level reference.

---

## 1. How to read the diagram

- **Solid lines** are identifying relationships backed by an ObjectId reference in the child collection.
- **`||`** means exactly one; **`|o` / `o|`** means zero or one; **`o{` / `}o`** means zero or more.
- `PK` = primary key, `FK` = foreign-key-style reference, `UK` = unique key.
- The application enforces referential integrity because MongoDB does not enforce foreign keys.
- `accounts`, `sessions` and `verifications` are managed by Better Auth. Their exact field names follow the installed Better Auth version; the application treats `users` as the canonical identity.
- `pricing_rules` is referenced by a snapshot on each parcel. The live relationship is shown for clarity; historical parcels remain valid after a rule is deactivated.

---

## 2. Mermaid ER diagram

```mermaid
erDiagram
    USERS ||--o{ ACCOUNTS : owns
    USERS ||--o{ SESSIONS : has
    USERS ||--o{ PARCELS : books
    USERS ||--o{ PAYMENTS : makes
    USERS ||--o{ FINANCIAL_ADJUSTMENTS : records
    USERS |o--o{ AUDIT_LOGS : performs
    BRANCHES |o--o{ USERS : employs
    BRANCHES ||--o{ PARCELS : origin
    BRANCHES ||--o{ PARCELS : destination
    BRANCHES |o--o{ PARCELS : custody
    BRANCHES |o--o{ TRACKING_HISTORIES : located_at
    BRANCHES ||--o{ COD_TRANSACTIONS : held_at
    PRICING_RULES ||--o{ PARCELS : prices
    PARCELS ||--o{ TRACKING_HISTORIES : has
    PARCELS ||--o{ PAYMENTS : has
    PARCELS ||--o| COD_TRANSACTIONS : has
    PARCELS ||--o{ FINANCIAL_ADJUSTMENTS : has
    PAYMENTS |o--o{ FINANCIAL_ADJUSTMENTS : adjusted_by
    USERS |o--o{ TRACKING_HISTORIES : acts
    USERS |o--o{ COD_TRANSACTIONS : collects
    USERS |o--o{ COD_TRANSACTIONS : remits

    USERS {
        ObjectId _id PK
        string name
        string email UK
        string role
        string status
        ObjectId branchId FK
        date createdAt
    }

    ACCOUNTS {
        ObjectId _id PK
        ObjectId userId FK
        string providerId
        string accountId
        string password
        date createdAt
    }

    SESSIONS {
        ObjectId _id PK
        ObjectId userId FK
        string token UK
        date expiresAt
        date createdAt
    }

    VERIFICATIONS {
        ObjectId _id PK
        string identifier
        string value
        date expiresAt
        date createdAt
    }

    BRANCHES {
        ObjectId _id PK
        string branchCode UK
        string name
        string address
        string district
        string area
        string phone
        boolean isActive
        date createdAt
    }

    PRICING_RULES {
        ObjectId _id PK
        int version UK
        int dhakaBasePoisha
        int outsideDhakaBasePoisha
        int includedWeightGrams
        int extraKgRatePoisha
        boolean isActive
        date effectiveFrom
    }

    PARCELS {
        ObjectId _id PK
        string trackingId UK
        ObjectId customerId FK
        ObjectId originBranchId FK
        ObjectId destinationBranchId FK
        ObjectId currentCustodyBranchId FK
        ObjectId pricingRuleId FK
        string status
        string paymentMethod
        string paymentStatus
        int deliveryChargePoisha
        int codAmountPoisha
        int declaredWeightGrams
        int chargeableWeightGrams
        int deliveryAttemptCount
        int lastEventSequence
        date createdAt
    }

    TRACKING_HISTORIES {
        ObjectId _id PK
        ObjectId parcelId FK
        int sequence
        string eventType
        string fromStatus
        string toStatus
        ObjectId actorUserId FK
        ObjectId actorBranchId FK
        date occurredAt
    }

    PAYMENTS {
        ObjectId _id PK
        ObjectId parcelId FK
        ObjectId customerId FK
        int attemptNumber
        int amountPoisha
        string status
        string idempotencyKey UK
        string providerTransactionId UK
        date createdAt
    }

    COD_TRANSACTIONS {
        ObjectId _id PK
        ObjectId parcelId FK
        ObjectId branchId FK
        int expectedDeliveryChargePoisha
        int expectedCodAmountPoisha
        int expectedCollectionPoisha
        int collectedAmountPoisha
        int remittedAmountPoisha
        string status
        string reconciliationStatus
        ObjectId collectedByUserId FK
        date collectedAt
    }

    FINANCIAL_ADJUSTMENTS {
        ObjectId _id PK
        ObjectId parcelId FK
        ObjectId paymentId FK
        ObjectId customerId FK
        string type
        int amountPoisha
        string status
        ObjectId recordedByUserId FK
        date createdAt
    }

    AUDIT_LOGS {
        ObjectId _id PK
        ObjectId actorUserId FK
        string action
        string targetType
        ObjectId targetId
        date createdAt
    }
```

---

## 3. Relationship rules

### 3.1 Identity and access

| Relationship | Rule |
| --- | --- |
| User → Account | One user may have a credential account and an optional Google account. |
| User → Session | Many sessions per user; suspension or deactivation revokes them immediately. |
| Branch → Operator | An `OPERATOR` has exactly one current `branchId`; customers and Admins have none. A branch may have zero or more operators. |
| User → Audit log | An audit record may have an actor or be system-generated. |

### 3.2 Parcel ownership and branches

| Relationship | Rule |
| --- | --- |
| Customer → Parcel | One customer owns each parcel. A parcel never changes owner. |
| Branch → Parcel (origin) | Immutable after booking. |
| Branch → Parcel (destination) | Immutable after booking. |
| Branch → Parcel (custody) | Changes only through an allowed transition once the parcel is in the network; `null` before origin receipt and after delivery or terminal cancellation. |
| Branch → Tracking event | Optional. System and customer actions may have no branch. |
| Pricing rule → Parcel | The parcel keeps a snapshot; the rule can later become inactive. |

Three separate branch references are required. A single branch field cannot answer “booked here”, “destined here”, “incoming” and “at branch now” at the same time.

### 3.3 History and financial records

| Relationship | Rule |
| --- | --- |
| Parcel → Tracking history | Append-only. One event per movement or status change. No update/delete routes. |
| Parcel → Payment | Many attempts; at most one attempt may be `SUCCESS` for a prepaid parcel. |
| Parcel → COD transaction | Zero for prepaid; exactly one for COD, created at booking. |
| Parcel → Financial adjustment | Many manual prepaid refunds or additional-charge records. COD expected-collection revisions stay on the COD record. |
| Payment → Financial adjustment | A refund may reference one successful payment; an additional charge may not. |
| User → COD transaction | Zero or one collector; zero or one remitter. |

### 3.4 Snapshot fields

The following facts are deliberately copied into the parcel at booking so history does not change when configuration changes:

- origin and destination branch references;
- sender and receiver details;
- declared weight and the initial chargeable weight at booking; a later verified weight is current operational state and never rewrites the pricing snapshot;
- pricing rule version, rates, districts and total delivery charge;
- payment method and the original COD amount. A COD expected-collection revision is an append-only later fact on the COD record, not a rewrite of the booking snapshot.

The copy is not a replacement for the referenced record; it is the historical fact of the booking.

---

## 4. Parcel state diagram

```mermaid
stateDiagram-v2
    [*] --> BOOKED

    BOOKED --> RECEIVED_AT_ORIGIN : origin receives
    BOOKED --> CANCELLED : customer or Admin cancels
    BOOKED --> CANCELLED : unpaid prepaid expires after 24h

    RECEIVED_AT_ORIGIN --> IN_TRANSIT : origin dispatches
    RECEIVED_AT_ORIGIN --> OUT_FOR_DELIVERY : same branch
    RECEIVED_AT_ORIGIN --> CANCELLED : Admin cancels

    IN_TRANSIT --> RECEIVED_AT_DESTINATION : destination receives
    IN_TRANSIT --> CANCELLED : Admin cancels

    RECEIVED_AT_DESTINATION --> OUT_FOR_DELIVERY : destination dispatches
    RECEIVED_AT_DESTINATION --> CANCELLED : Admin cancels

    OUT_FOR_DELIVERY --> DELIVERED : receiver accepts
    OUT_FOR_DELIVERY --> DELIVERY_FAILED : attempt fails
    OUT_FOR_DELIVERY --> CANCELLED : Admin cancels

    DELIVERY_FAILED --> OUT_FOR_DELIVERY : retry, attempt < 3
    DELIVERY_FAILED --> RETURN_TO_SENDER : third failure
    DELIVERY_FAILED --> CANCELLED : Admin cancels

    DELIVERED --> [*]
    RETURN_TO_SENDER --> [*]
    CANCELLED --> [*]
```

### 4.1 Transition notes

| Transition | Important guard |
| --- | --- |
| `BOOKED → RECEIVED_AT_ORIGIN` | Operator must belong to the origin branch. |
| `BOOKED → CANCELLED` | Customer must own the parcel; Admin must supply a reason. |
| `RECEIVED_AT_ORIGIN → IN_TRANSIT` | Origin ≠ destination; prepaid payment must cover the effective charge with no outstanding add-on. |
| `RECEIVED_AT_ORIGIN → OUT_FOR_DELIVERY` | Only when origin = destination; prepaid payment must cover the effective charge with no outstanding add-on. |
| `IN_TRANSIT → RECEIVED_AT_DESTINATION` | Operator must belong to the destination branch. |
| `RECEIVED_AT_DESTINATION → OUT_FOR_DELIVERY` | Parcel must be in destination custody. |
| `OUT_FOR_DELIVERY → DELIVERED` | Receiver name recorded; COD must be fully collected. |
| `OUT_FOR_DELIVERY → DELIVERY_FAILED` | Reason required; attempt count cannot exceed 3. |
| `DELIVERY_FAILED → OUT_FOR_DELIVERY` | Fewer than three attempts used. |
| `DELIVERY_FAILED → RETURN_TO_SENDER` | Third attempt has failed. |
| Any non-terminal → `CANCELLED` | Admin only; reason required; physical return tracked separately if the parcel is in transit or at the destination. |

`DELIVERED`, `RETURN_TO_SENDER` and `CANCELLED` are terminal. No transition leaves them.

### 4.2 Cancellation return is not a status

An in-transit or destination cancellation becomes `CANCELLED` immediately. The physical return is recorded as a `CANCELLATION_RETURN_COMPLETED` event and by `parcels.cancellation.physicalReturnCompletedAt`. This avoids adding a second “cancelled but returning” status to the approved state machine.

---

## 5. Key uniqueness and cardinality summary

| Rule | Enforcement |
| --- | --- |
| One parcel per booking retry | Unique `parcels.customerId + bookingIdempotencyKey`. |
| Public parcel identity | Unique `parcels.trackingId`. |
| One active pricing rule | Partial unique index on `pricing_rules.isActive: true`. |
| One successful payment per parcel | Partial unique index on `payments.parcelId + status: "SUCCESS"`. |
| One COD record per parcel | Unique `cod_transactions.parcelId`. |
| Ordered tracking history | Unique `tracking_histories.parcelId + sequence`. |
| One account per provider identity | Unique `accounts.providerId + accountId`. |
| Unique branch code | Unique `branches.branchCode`. |
| Unique user email | Unique `users.email`. |

---

## 6. Data that is intentionally not in the diagram

- Delivery-attempt history: stored as `tracking_histories` events, not a separate collection.
- Branch assignment history: current `users.branchId` plus audit logs and event snapshots.
- Idempotency keys: fields on `parcels` and `payments`.
- Parcel event counters: `parcels.lastEventSequence`.
- Notifications, GPS, routes, riders, pickup, maps and barcode data: out of scope.
- Card data: never stored.

---

## 7. Remaining decisions affecting the diagram

| Decision | Effect | Reference |
| --- | --- | --- |
| Exact Dhaka boundary and weight limits | `pricing_rules.dhakaDistricts`, `minWeightGrams`, `maxWeightGrams`. | `Q-CONF-01` |
| VAT, gateway fee and COD/return charges | Charge composition and refund/adjustment amounts. | `Q-CONF-02` |
| COD limits, payout and cash-holding policy | COD validation and operational rules; schema shape is stable. | `Q-CONF-03` |
| Refund policy and cancellation charges | Refund limits and approver fields. | `Q-CONF-04` |
| Real branch data and coverage | Seed data, not schema shape. | `Q-CONF-05` |
| Credentials and hosting | Deployment, not schema shape. | `Q-CONF-06` |
| Budget and dates | Delivery schedule, not schema shape. | `Q-CONF-07` |
| Legal retention and compliance | TTL/retention policy for PII, audit, tracking and financial records. | `Q-CONF-08` |

---

*End of ERD.*
