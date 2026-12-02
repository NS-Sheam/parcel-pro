# ParcelPro — Business Rules

| Item | Value |
| --- | --- |
| Document | Business rules and parcel state machine |
| Source of truth | *ParcelPro Client Project Brief*, v1.0, plus the client’s **Simple Open Questions Answers** |
| Status | **Draft for client review — simplified Phase 1 baseline** |
| Companion documents | `docs/requirements.md`, `docs/open-questions.md`, `docs/project-scope.md`, `docs/database-design.md`, `docs/erd.md` |

> A rule is not a client decision merely because it appears here. `PROJECT DEFAULT` rules come from the client’s simplified answers. `CONFIRMED` rules come from the brief. `CLIENT CONFIRMATION REQUIRED` items are the only unresolved decisions. Nothing else should be invented in code.

---

## 1. Rule governance

### 1.1 Status labels

| Label | Meaning | Can be implemented? |
| --- | --- | --- |
| **CONFIRMED** | Stated in the brief or directly calculable from it. | Yes. |
| **PROJECT DEFAULT** | Agreed working decision from the simplified answers. | Yes. |
| **DERIVED** | Necessary logical consequence of a confirmed rule or project default. | Yes. |
| **CLIENT CONFIRMATION REQUIRED** | Depends on one of the eight remaining client decisions. | Only the configurable part; not a fixed policy. |

### 1.2 Rule ownership

- Business policy (prices, refunds, cancellation charges, COD limits, cash handling, privacy and retention) is owned by the client.
- Technical enforcement (validation, state transitions, access checks, audit) is owned by the delivery team.
- A technical decision must never silently create a business policy.
- Changes to a confirmed rule require a written change request and a versioned rule update.

### 1.3 Time, money and units

| Concern | Rule | Status |
| --- | --- | --- |
| Currency | Bangladeshi Taka (BDT / ৳). | CONFIRMED |
| Money storage | Store exact integer minor units or a decimal-safe value; never binary floating point for financial totals. | DERIVED |
| Timestamps | Store UTC; display in Asia/Dhaka. | PROJECT DEFAULT |
| Reporting day | Daily and monthly reports use the Asia/Dhaka day boundary. | PROJECT DEFAULT |
| Weight | Kilograms, with an explicit precision and rounding rule. | CONFIRMED unit; limits `Q-CONF-01` |

---

## 2. Delivery charges

### 2.1 Confirmed pricing rules

| ID | Rule | Status |
| --- | --- | --- |
| **BR-PRC-01** | A parcel sent from Dhaka to Dhaka, up to and including 1 kg, costs **৳60**. | CONFIRMED |
| **BR-PRC-02** | Any other parcel (outside Dhaka on either end), up to and including 1 kg, costs **৳120**. | CONFIRMED |
| **BR-PRC-03** | Each extra kilogram above 1 kg adds **৳20**. | CONFIRMED |
| **BR-PRC-04** | A partial kilogram is charged as a full kilogram. | CONFIRMED |
| **BR-PRC-05** | The customer sees the delivery cost before confirming a booking. | CONFIRMED |
| **BR-PRC-06** | Pricing rules may change in future and must be easy to update. | CONFIRMED |
| **BR-PRC-07** | Prepaid delivery charge is paid by the customer; COD delivery charge is paid by the receiver at delivery. | CONFIRMED |

### 2.2 Project-default pricing rules

| ID | Rule | Status |
| --- | --- | --- |
| **BR-PRC-08** | Pricing uses the selected **origin and destination branch districts**. | PROJECT DEFAULT |
| **BR-PRC-09** | Pricing uses the customer’s **declared weight** at booking. | PROJECT DEFAULT |
| **BR-PRC-10** | Branch staff may verify the weight before dispatch. If it differs, Admin or authorized staff must resolve the price difference before dispatch; the adjustment and any resulting payment, refund or revised COD expected collection are recorded and audited. | PROJECT DEFAULT |
| **BR-PRC-11** | No volumetric weight, special handling, category-based pricing, discounts or promotional codes in Phase 1. | PROJECT DEFAULT |
| **BR-PRC-12** | Admin can update pricing. | PROJECT DEFAULT |
| **BR-PRC-13** | Every new booking stores a snapshot of the applied delivery charge. Existing bookings do not change when pricing is updated. | PROJECT DEFAULT |
| **BR-PRC-14** | The public fee calculator and the booking flow use the same pricing logic. | PROJECT DEFAULT |
| **BR-PRC-15** | A same-branch parcel uses the applicable rate based on the branch’s location. | PROJECT DEFAULT |

### 2.3 Calculation formula

For a parcel with declared weight `W` kg:

```text
base = (origin branch district is Dhaka AND destination branch district is Dhaka) ? 60 : 120
extraKg = max(0, ceil(W - 1))
deliveryCharge = base + (extraKg × 20)
```

`ceil` means any fraction of a kilogram is rounded up.

> The exact definition of “Dhaka” remains `Q-CONF-01`. The formula is fixed; the boundary is not.

### 2.4 Worked examples

| Route | Weight | Extra kg | Calculation | Charge |
| --- | --- | --- | --- | --- |
| Dhaka → Dhaka | 0.5 kg | 0 | ৳60 | **৳60** |
| Dhaka → Dhaka | 1 kg | 0 | ৳60 | **৳60** |
| Dhaka → Dhaka | 1.01 kg | 1 | ৳60 + ৳20 | **৳80** |
| Dhaka → Dhaka | 2.5 kg | 2 | ৳60 + ৳40 | **৳100** |
| Dhaka → Sylhet | 1 kg | 0 | ৳120 | **৳120** |
| Dhaka → Sylhet | 1.5 kg | 1 | ৳120 + ৳20 | **৳140** |
| Dhaka → Sylhet | 2.5 kg | 2 | ৳120 + ৳40 | **৳160** |
| Chattogram → Sylhet | 3 kg | 2 | ৳120 + ৳40 | **৳160** |

The 2.5 kg outside-Dhaka example matches the client’s own example (৳160).

### 2.5 Pricing items still requiring confirmation

| ID | Item | Status |
| --- | --- | --- |
| **BR-PRC-16** | Exact definition of “Dhaka” for the ৳60 rate. | CLIENT CONFIRMATION REQUIRED (`Q-CONF-01`) |
| **BR-PRC-17** | Minimum and maximum accepted weight. | CLIENT CONFIRMATION REQUIRED (`Q-CONF-01`) |
| **BR-PRC-18** | Whether prices include VAT; who bears the SSLCommerz fee. | CLIENT CONFIRMATION REQUIRED (`Q-CONF-02`) |
| **BR-PRC-19** | Whether a COD handling fee, return charge or redelivery charge applies. | CLIENT CONFIRMATION REQUIRED (`Q-CONF-02`) |

### 2.6 Price versioning

| ID | Rule | Status |
| --- | --- | --- |
| **BR-PRC-20** | A price change applies only to bookings created after its effective date; historical parcels keep their snapshot. | PROJECT DEFAULT |
| **BR-PRC-21** | Only an Admin can change prices; changes are audited. | PROJECT DEFAULT |
| **BR-PRC-22** | The fee calculator must never show a price that the booking engine will not honour. | DERIVED |

---

## 3. Prepaid payments

### 3.1 Prepaid rules

| ID | Rule | Status |
| --- | --- | --- |
| **BR-PAY-01** | Prepaid delivery charge is paid online through SSLCommerz. | CONFIRMED |
| **BR-PAY-02** | The parcel booking is created first, then SSLCommerz payment is initiated. | PROJECT DEFAULT |
| **BR-PAY-03** | A prepaid parcel is **not eligible for dispatch** until payment is confirmed. | PROJECT DEFAULT |
| **BR-PAY-04** | Full payment only. No partial payments or instalments. | PROJECT DEFAULT |
| **BR-PAY-05** | A payment counts as paid only after server-to-server confirmation with the gateway, not because the customer returned to the site. | CONFIRMED |
| **BR-PAY-06** | If the customer closes the payment page or payment fails, the booking remains and can be paid later without booking twice. | CONFIRMED |
| **BR-PAY-07** | An unpaid booking may expire after 24 hours. Expiry is recorded in parcel history. | PROJECT DEFAULT |
| **BR-PAY-08** | Payment attempts are stored so duplicate payments can be identified. | PROJECT DEFAULT |
| **BR-PAY-09** | Admin can view successful and failed payment attempts. | PROJECT DEFAULT |
| **BR-PAY-10** | A parcel that is already paid must not be charged again. | CONFIRMED |
| **BR-PAY-11** | If payment succeeds after cancellation or terminal state, it is flagged for Admin reconciliation. | PROJECT DEFAULT |
| **BR-PAY-12** | Payment gateway settlement is reconciled manually. | PROJECT DEFAULT |
| **BR-PAY-13** | Card details are never stored. | CONFIRMED |
| **BR-PAY-14** | SSLCommerz credentials and approved callback URLs are supplied by the client. | CLIENT CONFIRMATION REQUIRED (`Q-CONF-06`) |

**Expiry nuance (DERIVED):** automatic 24-hour expiry applies only while the parcel is still `BOOKED` and has not been received. Once a parcel is physically received, an unpaid booking must be resolved by Admin rather than silently expired.

### 3.2 Refunds

| ID | Rule | Status |
| --- | --- | --- |
| **BR-PAY-15** | Refunds are manual and recorded in the application. | PROJECT DEFAULT |
| **BR-PAY-16** | Automated gateway refund integration is out of scope. | PROJECT DEFAULT |
| **BR-PAY-17** | The refund amount, cancellation charge and gateway-fee treatment follow the client’s approved policy. | CLIENT CONFIRMATION REQUIRED (`Q-CONF-04`, `Q-CONF-02`) |
| **BR-PAY-18** | A manual refund records parcel, payment, amount, reason, approver, date and reference. | PROJECT DEFAULT |

### 3.3 Payment integrity (technical rules)

| ID | Rule | Status |
| --- | --- | --- |
| **BR-PAY-19** | Every payment attempt has a unique internal attempt ID and an idempotency key. | DERIVED |
| **BR-PAY-20** | The server validates the gateway response server-to-server, including transaction reference, amount and currency. | CONFIRMED |
| **BR-PAY-21** | A repeated success notification for the same attempt is a no-op and returns the same result. | DERIVED |
| **BR-PAY-22** | A late failure or cancel notification must never downgrade an already verified successful payment. | DERIVED |
| **BR-PAY-23** | At most one payment attempt per parcel may hold the successful/paid state. | DERIVED |
| **BR-PAY-24** | Payment status changes are recorded with timestamp, gateway reference and outcome. | DERIVED |
| **BR-PAY-25** | A cancelled or terminal parcel cannot start a new payment. | DERIVED |

---

## 4. Cash on Delivery (COD)

### 4.1 COD rules

| ID | Rule | Status |
| --- | --- | --- |
| **BR-COD-01** | The customer enters the COD amount during booking. | PROJECT DEFAULT |
| **BR-COD-02** | The COD amount must be a valid non-negative amount. Zero is allowed; the delivery charge is still due. | PROJECT DEFAULT |
| **BR-COD-03** | The receiver must pay the **full** delivery charge plus the full COD amount before delivery is confirmed. | PROJECT DEFAULT |
| **BR-COD-04** | No partial COD payment. | PROJECT DEFAULT |
| **BR-COD-05** | The delivery operator records the amount collected. | PROJECT DEFAULT |
| **BR-COD-06** | A COD delivery cannot be completed unless the collected cash is recorded and equals the full amount due. | CONFIRMED |
| **BR-COD-07** | Only authorized destination-branch staff can record COD collection. | PROJECT DEFAULT |
| **BR-COD-08** | Cash handover and reconciliation are simple status/records, not a complex accounting ledger. | PROJECT DEFAULT |
| **BR-COD-09** | Sender payout is handled manually outside the application in Phase 1. | PROJECT DEFAULT |
| **BR-COD-10** | Admin can review COD records and make audited corrections. | PROJECT DEFAULT |
| **BR-COD-11** | No COD-to-prepaid or prepaid-to-COD conversion after branch receipt. | PROJECT DEFAULT |
| **BR-COD-12** | COD amounts on delivered parcels are visible to management. | CONFIRMED |
| **BR-COD-13** | COD minimum/maximum limits, handling fee, sender payout policy and cash-holding rules require client confirmation. | CLIENT CONFIRMATION REQUIRED (`Q-CONF-03`, `Q-CONF-02`) |

### 4.2 COD control model (project default)

| ID | Rule | Status |
| --- | --- | --- |
| **BR-COD-14** | Store **expected COD due**, **amount collected**, **collector**, **branch**, **collected-at** and **handover/reconciliation status** as separate facts. | PROJECT DEFAULT |
| **BR-COD-15** | Do not store COD as a single mutable “amount” on the parcel. | PROJECT DEFAULT |
| **BR-COD-16** | A discrepancy is an explicit state, not a silent edit. Admin corrects it with an audited adjustment. | PROJECT DEFAULT |
| **BR-COD-17** | COD collection and remittance are reportable by branch and by day. | PROJECT DEFAULT |
| **BR-COD-18** | Delivering a COD parcel with an unrecorded or short collection is blocked by the server, not just the UI. | PROJECT DEFAULT |

---

## 5. Cancellation and terminal states

### 5.1 Cancellation rules

| ID | Rule | Status |
| --- | --- | --- |
| **BR-CAN-01** | A customer may cancel only while the parcel is still `BOOKED`. | PROJECT DEFAULT |
| **BR-CAN-02** | After branch receipt, the customer cannot cancel. | PROJECT DEFAULT |
| **BR-CAN-03** | Admin may cancel any non-terminal parcel before delivery, with a reason. | PROJECT DEFAULT |
| **BR-CAN-04** | A delivered parcel cannot be cancelled. | CONFIRMED |
| **BR-CAN-05** | A returned parcel is terminal and cannot be cancelled. | PROJECT DEFAULT |
| **BR-CAN-06** | A cancelled parcel can never be reopened or changed. | PROJECT DEFAULT |
| **BR-CAN-07** | If the parcel is already in transit or at the destination, Admin records the cancellation and a physical-return requirement. The cancellation is not operationally complete until the return is recorded; the parcel remains `CANCELLED` and the return is an audited event. | PROJECT DEFAULT |
| **BR-CAN-08** | A cancellation reason is required and stored in parcel history. | PROJECT DEFAULT |
| **BR-CAN-09** | Refund amount depends on the client’s approved refund policy. | CLIENT CONFIRMATION REQUIRED (`Q-CONF-04`) |
| **BR-CAN-10** | Any correction is recorded as a separate adjustment or audit entry; the original record is never edited. | PROJECT DEFAULT |

### 5.2 Terminal-state invariants

- No status transition is allowed out of `DELIVERED`, `RETURN_TO_SENDER` or `CANCELLED`.
- No operator may cancel a parcel.
- A cancelled parcel cannot be paid, dispatched, delivered or retried.
- A delivered or returned parcel cannot be cancelled.
- Corrections are new adjustment events or records; the original event is never edited.
- Terminal status is enforced server-side and in the data model.

---

## 6. Accounts, roles and access

### 6.1 Access rules

| ID | Rule | Status |
| --- | --- | --- |
| **BR-ACC-01** | Roles are Admin, Branch Operator and Customer. | PROJECT DEFAULT |
| **BR-ACC-02** | Only customers may register publicly. | CONFIRMED |
| **BR-ACC-03** | Staff accounts are created by Admin. There is no public staff signup. | PROJECT DEFAULT |
| **BR-ACC-04** | Staff use email and password. | PROJECT DEFAULT |
| **BR-ACC-05** | Customer Google login may be supported if credentials are available. | PROJECT DEFAULT |
| **BR-ACC-06** | Each operator is assigned to one branch at a time. | PROJECT DEFAULT |
| **BR-ACC-07** | Operators can only manage parcels related to their branch. | CONFIRMED |
| **BR-ACC-08** | Customers can book parcels and view only their own bookings and payments. | PROJECT DEFAULT |
| **BR-ACC-09** | Admin has full system access. | PROJECT DEFAULT |
| **BR-ACC-10** | Admin can create operator accounts, assign a branch, change the branch, suspend, deactivate and reactivate. | CONFIRMED |
| **BR-ACC-11** | Suspension is temporary; deactivation is account closure. Both block login. Admin can reactivate accounts. | PROJECT DEFAULT |
| **BR-ACC-12** | Suspended and deactivated users must lose access immediately, including active sessions. | PROJECT DEFAULT |
| **BR-ACC-13** | The last active Admin cannot be disabled. | PROJECT DEFAULT |
| **BR-ACC-14** | Admin actions affecting users, branches, pricing, parcels, payments, refunds or COD must be audited. | PROJECT DEFAULT |
| **BR-ACC-15** | No advanced permission tiers, maker-checker approval or role switching in Phase 1. | PROJECT DEFAULT |
| **BR-ACC-16** | A person must never see or change another person’s data, or reach another role’s pages, by changing a web address. | CONFIRMED |
| **BR-ACC-17** | Password reset email is required for users. | PROJECT DEFAULT |

### 6.2 Access enforcement model

| ID | Rule | Status |
| --- | --- | --- |
| **BR-ACC-18** | Authentication establishes identity; authorization is checked on the server for every request. | DERIVED |
| **BR-ACC-19** | Branch scope is a mandatory query constraint for operators, not a UI filter. | DERIVED |
| **BR-ACC-20** | Customer ownership is a mandatory query constraint for every parcel and payment read/write. | DERIVED |
| **BR-ACC-21** | Role, status and branch are loaded from the current server record, not trusted from the client or a long-lived token claim alone. | DERIVED |
| **BR-ACC-22** | Denied cross-branch or cross-customer access returns a non-enumerating error. | DERIVED |
| **BR-ACC-23** | The first Admin account is set up by the development team with client approval; the password must be changed at handover. | PROJECT DEFAULT |

---

## 7. Branches

### 7.1 Branch rules

| ID | Rule | Status |
| --- | --- | --- |
| **BR-BRN-01** | Every branch has a unique code. | CONFIRMED |
| **BR-BRN-02** | Branch fields are branch code, name, address, district, area, phone and active status. | PROJECT DEFAULT |
| **BR-BRN-03** | Multiple branches may exist in one district. | PROJECT DEFAULT |
| **BR-BRN-04** | Admin can create, update and deactivate branches. | PROJECT DEFAULT |
| **BR-BRN-05** | Branches must not be deleted because parcel history may reference them. | PROJECT DEFAULT |
| **BR-BRN-06** | A branch cannot be deactivated while it has parcels in custody or unresolved incoming parcels. Admin must resolve or reassign those parcels first. | PROJECT DEFAULT |
| **BR-BRN-07** | Only active branches can be chosen for new bookings and operator assignment. | CONFIRMED |
| **BR-BRN-08** | Branch service coverage is based on the available branch list. | PROJECT DEFAULT |
| **BR-BRN-09** | No capacity management, map integration, working-hours engine or holiday scheduling in Phase 1. | PROJECT DEFAULT |
| **BR-BRN-10** | Operators may view basic operational information for their own branch. Financial reports are Admin-only. | PROJECT DEFAULT |
| **BR-BRN-11** | Real branch data and confirmed coverage require client input. | CLIENT CONFIRMATION REQUIRED (`Q-CONF-05`) |

### 7.2 Branch history

| ID | Rule | Status |
| --- | --- | --- |
| **BR-BRN-12** | A parcel’s origin and destination branches are fixed at booking. No branch or address change is allowed after branch receipt. | PROJECT DEFAULT |
| **BR-BRN-13** | Branch name or code changes do not rewrite historical events; events retain the branch reference at the time. | DERIVED |
| **BR-BRN-14** | Deactivating a branch never deletes it or its history. | DERIVED |

---

## 8. Delivery failures and return to sender

### 8.1 Failure rules

| ID | Rule | Status |
| --- | --- | --- |
| **BR-FAIL-01** | A failed delivery must always have a reason. | CONFIRMED |
| **BR-FAIL-02** | A failure reason is required, with an optional note. | PROJECT DEFAULT |
| **BR-FAIL-03** | A failed parcel stays at the destination branch. | CONFIRMED |
| **BR-FAIL-04** | A failed parcel can be attempted again. | CONFIRMED |
| **BR-FAIL-05** | Three delivery attempts are allowed. | PROJECT DEFAULT |
| **BR-FAIL-06** | After the third failed attempt, the parcel is processed as `RETURN_TO_SENDER`. | PROJECT DEFAULT |
| **BR-FAIL-07** | A returned parcel is terminal. | PROJECT DEFAULT |
| **BR-FAIL-08** | Any authorized operator at the destination branch may process delivery and failure. | PROJECT DEFAULT |
| **BR-FAIL-09** | Return charges require client confirmation. | CLIENT CONFIRMATION REQUIRED (`Q-CONF-02`) |
| **BR-FAIL-10** | Each attempt is recorded as a separate event; previous attempts are never overwritten. | DERIVED |
| **BR-FAIL-11** | A delivery cannot be recorded as successful while a COD amount is due and uncollected. | PROJECT DEFAULT |

### 8.2 Failure and return invariants

- A failure transition without a reason is rejected by the server.
- A failed parcel remains in the destination branch’s custody until retried, returned or otherwise resolved.
- A fourth delivery attempt is not allowed; the parcel must be returned or handled by Admin.
- `RETURN_TO_SENDER` records the actor, branch, time and reason.
- Returned parcels cannot be reopened, cancelled or delivered.

---

## 9. Privacy and public tracking

### 9.1 Privacy rules

| ID | Rule | Status |
| --- | --- | --- |
| **BR-PRV-01** | Public tracking shows parcel status, event time and broad location such as district or branch. | PROJECT DEFAULT |
| **BR-PRV-02** | Public tracking must never show sender or receiver names, phone numbers, email addresses, full street addresses, payment details, COD amount, staff identities or internal notes. | CONFIRMED |
| **BR-PRV-03** | The Tracking ID must be random and unguessable, not sequential. | PROJECT DEFAULT |
| **BR-PRV-04** | Public tracking pages must not be indexed by search engines. | PROJECT DEFAULT |
| **BR-PRV-05** | Basic rate limiting applies to public tracking and login. | PROJECT DEFAULT |
| **BR-PRV-06** | Customers can see their own parcel details after login. | PROJECT DEFAULT |
| **BR-PRV-07** | Operators see only the information needed for their branch work. | PROJECT DEFAULT |
| **BR-PRV-08** | Data retention, legal policies and compliance require client confirmation. | CLIENT CONFIRMATION REQUIRED (`Q-CONF-08`) |
| **BR-PRV-09** | Public responses use an explicit allow-list projection; unknown fields are never serialized. | DERIVED |
| **BR-PRV-10** | PII is redacted from logs and error reports. | DERIVED |
| **BR-PRV-11** | The estimated delivery date is a simple configurable estimate, not a route-based estimator. | PROJECT DEFAULT |

---

## 10. Parcel lifecycle

### 10.1 States

| State | Business meaning | Custody | Terminal? |
| --- | --- | --- | --- |
| `BOOKED` | Customer has booked; parcel not yet received by the network. | Customer / not in network | No |
| `RECEIVED_AT_ORIGIN` | Origin branch has received and accepted the parcel. | Origin branch | No |
| `IN_TRANSIT` | Origin has dispatched the parcel; destination has not received it. | In transit | No |
| `RECEIVED_AT_DESTINATION` | Destination branch has received the parcel. | Destination branch | No |
| `OUT_FOR_DELIVERY` | Destination branch has assigned the parcel for final delivery. | Destination branch / assigned operator | No |
| `DELIVERED` | Receiver has received the parcel. | Receiver | Yes |
| `DELIVERY_FAILED` | An attempt failed; parcel remains at destination. | Destination branch | No |
| `RETURN_TO_SENDER` | Final failure; parcel is being or has been returned to the sender. | Destination / return path | Yes |
| `CANCELLED` | Booking cancelled before delivery. | None / physical return if applicable | Yes |

### 10.2 Allowed transitions

| ID | From → To | Actor | Preconditions | Side effects | Status |
| --- | --- | --- | --- | --- | --- |
| **T-01** | `BOOKED` → `RECEIVED_AT_ORIGIN` | Origin operator | Parcel physically presented; operator assigned to origin; not cancelled. | Set custody to origin; append event with actor, branch and time. | PROJECT DEFAULT |
| **T-02** | `BOOKED` → `CANCELLED` | Customer owner or Admin | Parcel not yet received. | Append cancellation event; terminal; refund consequences per `Q-CONF-04`. | PROJECT DEFAULT |
| **T-03** | `RECEIVED_AT_ORIGIN` → `IN_TRANSIT` | Origin operator | Origin ≠ destination; parcel in origin custody; **prepaid payment confirmed** where applicable. | Append dispatch event; record destination and dispatch time. | PROJECT DEFAULT |
| **T-04** | `RECEIVED_AT_ORIGIN` → `OUT_FOR_DELIVERY` | Origin operator | Origin = destination (same-branch parcel); prepaid payment confirmed where applicable. | Append event; no inter-branch transfer. | PROJECT DEFAULT |
| **T-05** | `IN_TRANSIT` → `RECEIVED_AT_DESTINATION` | Destination operator | Parcel was dispatched to this destination branch. | Set custody to destination; append receipt event. | PROJECT DEFAULT |
| **T-06** | `RECEIVED_AT_DESTINATION` → `OUT_FOR_DELIVERY` | Destination operator | Parcel in destination custody. | Append event; record assigned operator. | PROJECT DEFAULT |
| **T-07** | `OUT_FOR_DELIVERY` → `DELIVERED` | Destination operator | Receiver name recorded; for COD, full amount collected and recorded. | Append delivery event; record receiver name/time; record COD collection; terminal. | PROJECT DEFAULT |
| **T-08** | `OUT_FOR_DELIVERY` → `DELIVERY_FAILED` | Destination operator | Valid failure reason supplied. | Append failure event; custody remains destination; increment attempt count. | CONFIRMED |
| **T-09** | `DELIVERY_FAILED` → `OUT_FOR_DELIVERY` | Destination operator | Fewer than three attempts used. | Append retry event; record new attempt. | PROJECT DEFAULT |
| **T-10** | `DELIVERY_FAILED` → `RETURN_TO_SENDER` | Destination operator | Third attempt has failed. | Append return event; terminal; return charge per `Q-CONF-02`. | PROJECT DEFAULT |
| **T-11** | Any non-terminal before delivery → `CANCELLED` | Admin | Reason supplied; if in transit, physical return arranged. | Append cancellation event; terminal; refund per `Q-CONF-04`. | PROJECT DEFAULT |
| **T-12** | `BOOKED` → `CANCELLED` automatically | System | Unpaid prepaid booking older than 24 hours and not received. | Append system expiry/cancellation event. | PROJECT DEFAULT |

### 10.3 Disallowed transitions

- Any transition out of `DELIVERED`, `RETURN_TO_SENDER` or `CANCELLED`.
- Any reverse transition (for example, destination back to in-transit).
- Skipping `RECEIVED_AT_ORIGIN` (the parcel cannot be dispatched before origin receipt).
- Moving a parcel to `IN_TRANSIT` when origin and destination are the same branch.
- Dispatching a prepaid parcel before payment is confirmed.
- Marking delivery without the required full COD record.
- A customer cancelling after origin receipt.
- An operator cancelling a parcel.
- An operator acting on a parcel not connected to their branch.
- Recording a failure without a reason.
- A fourth delivery attempt after three failures.

### 10.4 Same-branch path

When origin and destination are the same branch, the parcel does not travel between branches:

```text
BOOKED
  → RECEIVED_AT_ORIGIN
  → OUT_FOR_DELIVERY
  → DELIVERED or DELIVERY_FAILED
```

`IN_TRANSIT` and `RECEIVED_AT_DESTINATION` are skipped.

### 10.5 State invariants

| ID | Invariant | Status |
| --- | --- | --- |
| **BR-LIFE-01** | Origin and destination branches never change after booking. | PROJECT DEFAULT |
| **BR-LIFE-02** | Custody changes only through a recorded transition event. | DERIVED |
| **BR-LIFE-03** | A parcel has exactly one current status and an append-only event history. | DERIVED |
| **BR-LIFE-04** | Terminal states cannot transition. | DERIVED |
| **BR-LIFE-05** | A COD delivery requires a full collection record. | PROJECT DEFAULT |
| **BR-LIFE-06** | A payment success does not itself change parcel status. | DERIVED |
| **BR-LIFE-07** | The acting operator must belong to the branch required by the transition at the time of action. | PROJECT DEFAULT |
| **BR-LIFE-08** | Every transition is attributable to a specific authenticated actor, except system expiry. | DERIVED |
| **BR-LIFE-09** | Concurrent transitions cannot both succeed from the same prior state. | DERIVED |
| **BR-LIFE-10** | The public status shown matches the latest internal event. | DERIVED |
| **BR-LIFE-11** | A delivery failure does not release the destination branch’s custody. | CONFIRMED |
| **BR-LIFE-12** | A parcel in `IN_TRANSIT` is not in the destination branch’s custody until receipt is recorded. | DERIVED |
| **BR-LIFE-13** | Proof of delivery is the receiver’s name plus delivery confirmation only. No photo, signature or OTP is required or collected. | PROJECT DEFAULT |
| **BR-LIFE-14** | One booking represents one parcel. Multi-piece shipments are not supported. | PROJECT DEFAULT |

---

## 11. Tracking and audit rules

### 11.1 Event content

| ID | Rule | Status |
| --- | --- | --- |
| **BR-TRK-01** | Every status transition creates an immutable event. | CONFIRMED |
| **BR-TRK-02** | Every event records date, time, place and the person who performed it. | CONFIRMED |
| **BR-TRK-03** | Events are never edited or deleted. | CONFIRMED |
| **BR-TRK-04** | Events are ordered deterministically and shown in Asia/Dhaka. | DERIVED |
| **BR-TRK-05** | An event records the status before and after, the branch, the actor, the actor role and an optional note. | PROJECT DEFAULT |
| **BR-TRK-06** | A correction is a new compensating event with a reason; the original remains. | PROJECT DEFAULT |
| **BR-TRK-07** | Public tracking projects only approved fields and hides actor identity. | CONFIRMED |
| **BR-TRK-08** | Internal notes are never exposed publicly. | DERIVED |
| **BR-TRK-09** | The current parcel status must be reconcilable with its event history. | DERIVED |
| **BR-TRK-10** | Event timestamps come from the server, not the client. | DERIVED |
| **BR-TRK-11** | Operators cannot backdate parcel events. | PROJECT DEFAULT |

### 11.2 Audit log

| ID | Rule | Status |
| --- | --- | --- |
| **BR-AUD-01** | Admin actions on branches, users, operators, prices, parcels, payments, refunds and COD corrections are audited. | PROJECT DEFAULT |
| **BR-AUD-02** | Audit records include actor, action, target, timestamp, reason and before/after values where relevant. | PROJECT DEFAULT |
| **BR-AUD-03** | Audit records are append-only and access-controlled. | DERIVED |
| **BR-AUD-04** | Audit retention is defined with the client. | CLIENT CONFIRMATION REQUIRED (`Q-CONF-08`) |

---

## 12. Data-integrity rules

| ID | Rule | Status |
| --- | --- | --- |
| **BR-DATA-01** | Operational and financial records are never hard-deleted. | PROJECT DEFAULT |
| **BR-DATA-02** | Money is stored and calculated without floating-point error. | DERIVED |
| **BR-DATA-03** | Weight is stored with unit and precision; declared and verified weight are distinguishable. | PROJECT DEFAULT |
| **BR-DATA-04** | Booking creation is idempotent; a repeated request returns the same booking. | DERIVED |
| **BR-DATA-05** | Payment initiation and confirmation are idempotent. | DERIVED |
| **BR-DATA-06** | Every operator query is branch-scoped by default. | DERIVED |
| **BR-DATA-07** | Every parcel stores the delivery-charge snapshot used at booking. | PROJECT DEFAULT |
| **BR-DATA-08** | Timestamps are stored in UTC; Asia/Dhaka is the display and reporting timezone. | PROJECT DEFAULT |
| **BR-DATA-09** | Multi-record operations are atomic or compensating and safe to retry. | DERIVED |
| **BR-DATA-10** | PII is minimised, redacted in logs and retained only as approved. | DERIVED |
| **BR-DATA-11** | Unique constraints exist for Tracking IDs, branch codes, payment references and idempotency keys. | DERIVED |
| **BR-DATA-12** | Historical events reference the branch and actor at the time; later renames or reassignments do not rewrite history. | DERIVED |

---

## 13. Rule precedence and change control

When rules conflict, the following order applies:

1. Applicable law and regulatory obligations.
2. The client brief and the simplified answers, as the approved business baseline.
3. A written client decision recorded in the decision log (`docs/open-questions.md` §4).
4. An approved change request that updates this document.
5. Implementation convenience — never a valid reason to override a business rule.

**Change control:** any change to a `CONFIRMED` or `PROJECT DEFAULT` rule must state the old rule, the new rule, the effective date, the affected requirements, and whether historical records are reinterpreted or preserved.

---

## 14. Rule-to-requirement mapping

| Rule area | Primary requirements |
| --- | --- |
| Pricing | PUB-03, CUS-01, ADM-08 |
| Prepaid payment | PAY-01, PAY-02, PAY-03, PAY-04, PAY-05, PAY-06, PAY-08, PAY-09, PAY-10 |
| COD | PAY-07, OPS-07, ADM-06 |
| Cancellation | CUS-04, ADM-05, ADM-07 |
| Accounts and access | AUTH-01–AUTH-08, OPS-09, ADM-03, ADM-04 |
| Branches | PUB-01, ADM-02 |
| Delivery failure and return | OPS-08, OPS-10 |
| Privacy | PUB-04, TRK-01, TRK-04 |
| Lifecycle and history | OPS-03–OPS-10, TRK-01–TRK-05 |
| Data integrity | NFR-REL-01–NFR-REL-04, NFR-TRACE-01–NFR-TRACE-03 |

---

*End of business rules.*
