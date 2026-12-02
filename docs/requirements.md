# ParcelPro — Requirements Analysis

| Item | Value |
| --- | --- |
| Document | Requirements analysis and baseline |
| Project | ParcelPro — simple branch-based courier management |
| Client | Bangla Express Courier Ltd. (fictional, training project) |
| Source of truth | *ParcelPro Client Project Brief*, v1.0, December 2026, plus the client’s **Simple Open Questions Answers** |
| Prepared | 2 December 2026 |
| Status | **Draft for client review — simplified Phase 1 baseline** |
| Companion documents | `docs/business-rules.md`, `docs/open-questions.md`, `docs/project-scope.md`, `docs/database-design.md`, `docs/erd.md` |

> The project is deliberately simple: one parcel per booking, sender drop-off at the origin branch, direct branch-to-branch movement, and delivery to the receiver’s address. Only the eight items in `docs/open-questions.md` §1 remain for client confirmation. Everything else in this document is the working project baseline.

---

## 1. How to read this document

### 1.1 Status labels

| Label | Meaning |
| --- | --- |
| **PROJECT DEFAULT** | Agreed working decision from the client’s simplified answers. Implement unless changed in writing. |
| **CONFIRMED** | Stated in the client brief or directly calculable from it. |
| **DERIVED** | A logical consequence of a confirmed rule or project default. |
| **CLIENT CONFIRMATION REQUIRED** | One of the eight genuine business decisions that the client must still provide. |

The old `OPEN` label has been replaced by `CLIENT CONFIRMATION REQUIRED` for the eight remaining items. Removed questions are listed in `docs/open-questions.md` §3.

### 1.2 Priority labels

- **Must** — required for the Phase 1 launch.
- **Should** — optional only where the client explicitly allows it (currently only simple CSV export and accessibility good practice).
- **Deferred / Out of scope** — excluded from Phase 1.

### 1.3 Terminology

- **Sender** — the person handing the parcel to the origin branch; usually the customer who booked it.
- **Receiver** — the delivery contact; does not need an account.
- **Custody branch** — the branch currently holding the parcel.
- **Tracking ID** — the random public identifier issued at booking.
- **Parcel event** — an immutable record of a movement or status change.
- **Project default** — a resolved working rule; not a new client decision.

---

## 2. Business context

### 2.1 Operating model (CONFIRMED)

Bangla Express Courier Ltd. moves documents and small-to-medium parcels through a branch network in Bangladesh. The customer books online and brings the parcel to the selected origin branch. The origin branch receives and dispatches it directly to the destination branch. The destination branch delivers it to the receiver’s address.

There is **no pickup service**, **no branch collection by the receiver**, and **no rider application** in Phase 1.

### 2.2 Current pain points (CONFIRMED)

| Pain | Consequence |
| --- | --- |
| Bookings, transfers and COD records are manual. | Slow processing, transcription errors, weak traceability. |
| Customers phone for every status update. | Branch staff are overloaded. |
| Management has no live operational view. | Decisions are late and incomplete. |
| COD reconciliation is late and mistakes are hard to trace. | Cash leakage, disputes, unreliable revenue reporting. |
| No easy view of which branch last handled a parcel. | Accountability gaps and handling delays. |
| No online payment and no customer history. | Lost revenue and repeated support requests. |

### 2.3 Goals and success measures (CONFIRMED)

| Goal | Client’s success measure |
| --- | --- |
| Reduce status-enquiry calls | At least **60% fewer calls within 3 months** of launch. |
| Move bookings online | At least **40% of bookings online within 6 months**. |
| Accurate COD accounting | Every COD amount recorded against its parcel at delivery and visible to management the same day. |
| Live management visibility | Management can see parcel, branch and payment numbers at any time. |
| Transparent tracking | Anyone with a Tracking ID can see where a parcel is without calling. |

The measurement method for the first two goals is a client responsibility; it does not change the system requirements.

### 2.4 Scale (CONFIRMED as estimates)

| Dimension | Estimate | Planning implication |
| --- | --- | --- |
| Active branches | ~10 today; 25+ within two years | Branch data and queries must grow without code changes. |
| Parcels per day | 300–500 network-wide | Modest load; pagination and sensible indexes are sufficient. |
| COD share | ~60% of parcels | COD collection and simple reconciliation are first-class. |

---

## 3. Actors and access boundaries

| Actor | Definition | Can do | Must not do |
| --- | --- | --- | --- |
| **Visitor** | Anyone on the website, no account | View coverage and active branches; calculate a fee; track a parcel with a Tracking ID; register/log in; see support contact. | See private customer, staff or payment data; reach staff/admin pages. |
| **Customer** | Person or small business sending a parcel | Register/log in; manage profile; book one parcel at a time; pay prepaid online; view own parcels and payment history; cancel while still `BOOKED`. | See another customer’s data; reach operator/admin pages; cancel after branch receipt. |
| **Branch Operator** | Staff assigned to one branch | Log in with an Admin-created account; view branch dashboard; see parcels related to their branch, including incoming; receive, dispatch, receive incoming, send out for delivery, deliver, record failure and retry, record COD, process return to sender. | See or act on unrelated branch parcels; cancel parcels; manage users, branches, pricing or company-wide reports. |
| **Admin** | Management team | Full system access; manage branches, operators, users and pricing; inspect all parcels; cancel any non-terminal parcel with a reason; review payments, COD and audit history; record manual refunds and corrections. | Bypass audit, privacy or data-integrity rules. |

### 3.1 Access matrix (project default)

| Capability | Visitor | Customer | Operator | Admin |
| --- | --- | --- | --- | --- |
| Public landing / fee calculator / public tracking | Yes | Yes | Yes | Yes |
| Customer registration and login | Yes | Yes | No public signup | No public signup |
| Staff login | No | No | Yes | Yes |
| Book parcel | No | Yes | No | No |
| View own parcels and payment history | No | Yes | No | No |
| View branch-scoped parcels | No | No | Yes (own branch only) | Yes (all) |
| Move a parcel through operational stages | No | No | Yes (own branch, allowed transition) | No normal branch operations |
| Cancel a parcel | No | While `BOOKED` only | No | Any non-terminal parcel, with reason |
| Manage branches, operators, users, pricing | No | No | No | Yes |
| See online payments and COD totals | No | Own payments only | Branch operational counts only | Yes, all |

---

## 4. Functional requirements

Requirement IDs are stable. “Source” cites the client brief or the simplified answers.

### 4.1 Public website

| ID | Requirement | Priority | Notes |
| --- | --- | --- | --- |
| **PUB-01** | Landing page introduces the service, shows coverage and active drop-off branches, displays support contact information, and provides a Tracking ID search. | Must | **In progress:** Public landing shell (Navbar, Hero with Tracking ID search input, static sections, Footer) implemented in `web/` with `shadcn/ui`; live branch & tracking API integration pending. |
| **PUB-02** | Branch map with geographic plotting. | Deferred | Explicitly deferred by the client. A searchable active-branch list satisfies PUB-01. |
| **PUB-03** | Fee calculator accepts origin branch, destination branch and declared weight, and shows the delivery cost before booking. | Must | Uses the same pricing logic as booking. Pricing details are `Q-CONF-01`. |
| **PUB-04** | Public tracking page shows current status, event time and broad location to anyone with a Tracking ID. | Must | No names, contact details, full address, payment details, COD amount or internal notes. |
| **PUB-05** | Customers can recover a forgotten password by email. | Must | Email provider and domain are `Q-CONF-06`. |

### 4.2 Identity, authentication and accounts

| ID | Requirement | Priority | Notes |
| --- | --- | --- | --- |
| **AUTH-01** | Customers can sign up and log in with email and password. | Must | Email verification is not required at launch. |
| **AUTH-02** | Customers can optionally sign in with Google when client credentials are available. | Must (conditional) | If credentials are unavailable, email/password remains the launch path. |
| **AUTH-03** | Only customers can register publicly. Operator and Admin accounts are never created through public signup. | Must | — |
| **AUTH-04** | Staff log in with accounts created by Admin; there is no public staff signup. | Must | Staff use email and password. |
| **AUTH-05** | Customers can update their name, phone number and optional profile picture. | Must | Frontend uploads profile images via ImgBB API and submits the resulting HTTPS URL; server validates URL/domain. |
| **AUTH-06** | Role-based page and API protection prevents a user from reaching another role’s pages by changing a URL. | Must | Enforced server-side. |
| **AUTH-07** | Suspension, deactivation and role/branch changes take effect immediately, including for an active session. | Must | Check current account status on every request or revoke sessions immediately. |
| **AUTH-08** | A user can never see or change another person’s data by changing an identifier in a URL or request. | Must | Object-level authorization on every customer and payment resource. |

### 4.3 Customer capabilities

| ID | Requirement | Priority | Notes |
| --- | --- | --- | --- |
| **CUS-01** | A customer can book one parcel at a time by choosing origin and destination branches, entering sender/receiver details, declared weight and description, and choosing Prepaid or COD, with the cost shown before confirmation. | Must | One parcel per booking. COD amount is entered by the customer. |
| **CUS-02** | A customer can view all own parcels, search and filter them, and open the full tracking timeline. | Must | Basic search, filtering, sorting and pagination. |
| **CUS-03** | A customer can pay for a prepaid booking online, including completing a payment left unfinished, without booking twice. | Must | Booking is created before payment is initiated. Unpaid bookings may expire after 24 hours. |
| **CUS-04** | A customer can cancel a booking while it is still `BOOKED` and unpaid. | Must | Customer cancels only before payment (`BOOKED` and `paymentStatus !== 'PAID'`). Refund policy for Admin-side cancellations is `Q-CONF-04`. |
| **CUS-05** | A customer can see payment history and any pending prepaid bookings. | Must | Included in Phase 1. Pending prepaid means payment is not confirmed. |
| **CUS-06** | A customer sees only their own parcels, payments and profile data. | Must | Enforced server-side. |

### 4.4 Branch operator capabilities

| ID | Requirement | Priority | Notes |
| --- | --- | --- | --- |
| **OPS-01** | Operator dashboard summarises branch parcel counts by status and COD collected for the operator’s branch. | Must | No company-wide revenue. |
| **OPS-02** | Operator sees only parcels related to their branch, with views for at the branch, incoming, booked here and destined here. | Must | “Related” covers origin, destination and current custody. |
| **OPS-03** | Origin operator receives a parcel at the origin branch and may verify the declared weight before dispatch. | Must | A prepaid parcel is not eligible for dispatch until payment is confirmed. Weight difference is resolved before dispatch (`Q-CONF-01`). |
| **OPS-04** | Origin operator dispatches a received parcel directly to the destination branch. | Must | No hub or multi-stop transit. If origin and destination are the same branch, go directly to out for delivery. |
| **OPS-05** | Destination operator receives an incoming parcel at the destination branch. | Must | — |
| **OPS-06** | Destination operator marks a parcel out for delivery. | Must | Any authorized operator at the destination branch may act. |
| **OPS-07** | Destination operator confirms delivery with the receiver’s name and, for COD, records the full cash amount collected. | Must | Delivery is blocked until the full COD amount is recorded. No partial COD. |
| **OPS-08** | Operator records a failed delivery with a reason and optional note, and can retry. | Must | Three attempts are allowed. |
| **OPS-09** | Every action is limited to the operator’s assigned branch and an allowed workflow stage. | Must | Central branch-scope check, not per-screen checks. |
| **OPS-10** | After the third failed attempt, the destination operator processes the parcel as `RETURN_TO_SENDER`. | Must | Returned parcels are terminal. Return charges are `Q-CONF-02`. |

### 4.5 Admin capabilities

| ID | Requirement | Priority | Notes |
| --- | --- | --- | --- |
| **ADM-01** | Main dashboard shows parcel counts by status, total bookings, prepaid payment totals, pending prepaid and COD collection totals. | Must | Asia/Dhaka day and month boundaries. Prepaid totals are successful payments minus recorded refunds. Pending prepaid means payment is not confirmed. |
| **ADM-02** | Admin can add, edit and deactivate branches. | Must | Branches are never deleted. Deactivation is blocked while parcels are in custody or incoming. |
| **ADM-03** | Admin can create operator accounts, assign each to one branch, change the branch, suspend and reactivate. | Must | One branch at a time. |
| **ADM-04** | Admin can search users, filter by role and status, suspend, deactivate and reactivate. | Must | Prevent disabling the last active Admin. |
| **ADM-05** | Admin can see and inspect all parcels and cancel any non-terminal parcel with a reason. | Must | Delivered and returned parcels are terminal. Cancelled parcels cannot be reopened. |
| **ADM-06** | Admin can see all online payment attempts and all COD amounts collected, with remitted/reconciled amounts shown separately when recorded. | Must | Successful and failed attempts are visible. |
| **ADM-07** | Admin can record manual refunds and audited corrections. | Must | No automated gateway refund integration. Refund policy is `Q-CONF-04`. |
| **ADM-08** | Admin can update delivery pricing and view the price history. | Must | Existing bookings keep their delivery-charge snapshot. |
| **ADM-09** | Admin can view audit history for actions affecting users, branches, pricing, parcels, payments and COD. | Must | Append-only. |
| **ADM-10** | Admin can export a simple list to CSV. | Excluded | Explicitly excluded by client decision (not required). |

### 4.6 Payment requirements

| ID | Requirement | Priority | Notes |
| --- | --- | --- | --- |
| **PAY-01** | Prepaid delivery charges are collected online through SSLCommerz; sandbox is used for development and live credentials later. | Must | Credentials and callback URLs are `Q-CONF-06`. |
| **PAY-02** | The parcel booking is created first, then SSLCommerz payment is initiated. | Must | Project default. |
| **PAY-03** | A payment is “paid” only after server-side confirmation with the gateway, never merely because the customer returned to the site. | Must | Amount, currency and transaction reference are validated server-side. |
| **PAY-04** | Altered or repeated payment notifications cannot change the outcome or cause a double charge. | Must | Idempotency and replay protection. |
| **PAY-05** | A parcel that is already paid is never charged again. | Must | Duplicate successful payments are identified from stored attempts and resolved manually. |
| **PAY-06** | Admin can see every online payment attempt and its outcome. | Must | At least successful and failed attempts. |
| **PAY-07** | For COD, the receiver pays the full delivery charge plus the COD amount; delivery cannot be completed unless the full amount is recorded as collected. | Must | No partial COD. COD limits are `Q-CONF-03`. |
| **PAY-08** | An unpaid prepaid booking may expire after 24 hours. | Must | Expiry is recorded in parcel history. |
| **PAY-09** | Refunds are manual, recorded in the application and visible to the customer and Admin. | Must | No automated refund integration. Policy is `Q-CONF-04`. |
| **PAY-10** | A payment that succeeds after cancellation or terminal state is flagged for Admin reconciliation. | Must | Do not silently ignore or auto-refund. |

### 4.7 Tracking and history

| ID | Requirement | Priority | Notes |
| --- | --- | --- | --- |
| **TRK-01** | A public tracking page shows current status, event time, broad location (district or branch) and movement history. | Must | Estimated delivery date is a simple configurable estimate, not route-based. |
| **TRK-02** | Every parcel movement records date, time, place and the person who performed it. | Must | Actor identity is internal only. |
| **TRK-03** | Movement records are append-only and can never be edited or deleted. | Must | Corrections are new audited entries. |
| **TRK-04** | Public tracking never exposes sender/receiver names, phone numbers, email addresses, street addresses, staff identities, payment details, COD amount or internal notes. | Must | Explicit allow-list projection. |
| **TRK-05** | Internal users with a legitimate need can see the full auditable history, including actor and internal notes. | Must | Role- and branch-scoped. |

### 4.8 Deferred and out of scope

Deferred or excluded in Phase 1:

- Native mobile applications.
- SMS and email parcel-status notifications.
- Photo, signature or OTP proof of delivery; receiver name plus confirmation is sufficient.
- Rider applications, rider assignment, live GPS and route optimisation.
- Pickup service and pickup scheduling.
- Branch collection by the receiver.
- Barcode hardware, label printing and scanning hardware.
- Bulk or spreadsheet booking.
- Automated refunds and invoicing.
- Third-party courier or e-commerce integrations.
- Branch map and map-provider integration.
- Multi-piece shipments.
- Parcel redirection or address/branch change after branch receipt.
- Hub or multi-stop transit.
- Data migration from existing registers.
- Lost/damaged parcel claims (handled manually outside the application).
- Support ticket system.
- Advanced analytics, accounting ledger or financial forecasting.
- Advanced permission tiers, maker-checker approval, MFA and role switching.
- Multi-currency and multi-language launch.
- Branch capacity, working-hours, holiday or service-radius engines.
- Public API for third parties.

---

## 5. Non-functional requirements

Targets are simple launch expectations. Items marked **CLIENT CONFIRMATION REQUIRED** are part of the eight open items.

### 5.1 Security

| ID | Requirement | Priority |
| --- | --- | --- |
| **NFR-SEC-01** | Authentication and authorization are enforced on the server for every protected endpoint, deny-by-default. | Must |
| **NFR-SEC-02** | Client-supplied role, branch, price, payment amount, status and ownership are never trusted without server-side validation. | Must |
| **NFR-SEC-03** | Secrets and payment credentials are never exposed to users, client bundles, logs or source control. | Must |
| **NFR-SEC-04** | Suspension, deactivation and role/branch changes take effect immediately, including for an active session. | Must |
| **NFR-SEC-05** | Input is validated and output encoded; the API resists injection and unsafe mass assignment. | Must |
| **NFR-SEC-06** | Payment callbacks are validated server-to-server with amount, currency, reference and replay checks. | Must |
| **NFR-SEC-07** | Sensitive administrative and financial actions are recorded in an audit log with actor, time, target and reason. | Must |
| **NFR-SEC-08** | Login, password reset, public tracking and payment callbacks are rate-limited. | Must |

### 5.2 Privacy

| ID | Requirement | Priority |
| --- | --- | --- |
| **NFR-PRIV-01** | Public responses use an explicit allow-list projection; private fields are never serialized. | Must |
| **NFR-PRIV-02** | Personal data is minimised and protected in transit and at rest. | Must |
| **NFR-PRIV-03** | Retention and deletion rules exist for PII, parcel history, payments, COD records and audit logs. | Must — policy `Q-CONF-08` |

### 5.3 Usability

| ID | Requirement | Priority |
| --- | --- | --- |
| **NFR-USA-01** | The application is responsive and usable on mobile phones. | Must |
| **NFR-USA-02** | Branch workflows are simple enough for staff with basic computer skills; irreversible actions are confirmed. | Must |
| **NFR-USA-03** | Forms provide clear validation messages and public pages follow good accessibility practice. | Should |

### 5.4 Performance

| ID | Requirement | Priority |
| --- | --- | --- |
| **NFR-PERF-01** | Public tracking and the fee calculator respond within about 3 seconds on a typical mobile connection. | Must |
| **NFR-PERF-02** | Authenticated dashboards and parcel lists remain responsive at approximately 300–500 parcels per day. | Must |
| **NFR-PERF-03** | Large lists are paginated and primary query paths are indexed. | Must |

### 5.5 Reliability and data integrity

| ID | Requirement | Priority |
| --- | --- | --- |
| **NFR-REL-01** | No duplicate parcels, Tracking IDs or payments are created under concurrent use. | Must |
| **NFR-REL-02** | Booking, payment confirmation and status transitions are idempotent and safe to retry. | Must |
| **NFR-REL-03** | Parcel status and event history cannot diverge. | Must |
| **NFR-REL-04** | Regular backups exist and can be restored. | Must — retention/hosting `Q-CONF-06` |

### 5.6 Traceability and audit

| ID | Requirement | Priority |
| --- | --- | --- |
| **NFR-TRACE-01** | The complete movement history of every parcel is retained and searchable. | Must |
| **NFR-TRACE-02** | Every payment attempt, COD collection and manual refund has an auditable outcome. | Must |
| **NFR-TRACE-03** | Terminal parcel states and historical events cannot be silently rewritten. | Must |

### 5.7 Growth and maintainability

| ID | Requirement | Priority |
| --- | --- | --- |
| **NFR-SCALE-01** | The system supports growth to 25+ branches and the expected daily volume without redesign. | Must |
| **NFR-SCALE-02** | Prices, branches and failure reasons are configurable without code deployment. | Must |
| **NFR-MAINT-01** | Code is modular, typed, documented and covered by automated tests for critical flows and security rules. | Must |
| **NFR-MAINT-02** | Setup instructions allow a new developer to run the system from a clean checkout. | Must |

### 5.8 Hosting and operations

| ID | Requirement | Priority |
| --- | --- | --- |
| **NFR-HOST-01** | The application is deployed online, accessible from Bangladesh, over HTTPS. | Must |
| **NFR-HOST-02** | Backups are scheduled and monitored; restore is tested. | Must — retention `Q-CONF-06` |
| **NFR-HOST-03** | Errors, latency and failed payment callbacks are logged; basic monitoring is configured. | Must |
| **NFR-HOST-04** | Separate development and production environments exist, with test credentials isolated from live credentials. | Must |

### 5.9 Language and compliance

| ID | Requirement | Priority |
| --- | --- | --- |
| **NFR-I18N-01** | English only for launch. | Must |
| **NFR-COMP-01** | The service complies with applicable Bangladesh privacy, consumer and payment requirements. | Must — legal review `Q-CONF-08` |

---

## 6. MUST versus SHOULD

### 6.1 Definitions

- **MUST** — required for the Phase 1 launch. Cannot be deferred without written client approval.
- **SHOULD** — optional quality item; does not block launch.
- **DEFERRED / OUT OF SCOPE** — explicitly excluded from Phase 1.

### 6.2 MUST requirements

| Area | Must requirement IDs |
| --- | --- |
| Public website | PUB-01, PUB-03, PUB-04, PUB-05 |
| Authentication and accounts | AUTH-01 through AUTH-08 |
| Customer | CUS-01 through CUS-06 |
| Branch operations | OPS-01 through OPS-10 |
| Admin | ADM-01 through ADM-09 |
| Payments and COD | PAY-01 through PAY-10 |
| Tracking and audit | TRK-01 through TRK-05 |
| Non-functional | All NFRs marked Must |

**Count:** 52 Must feature requirements. All Phase 1 business features are Must; `ADM-10` (simple CSV export) has been explicitly excluded by client decision. `AUTH-02` (Google login) is conditional on client credentials.

### 6.3 SHOULD requirements

| ID | Requirement | Why optional |
| --- | --- | --- |
| **NFR-USA-03** | Accessibility good practice | No formal certification was requested. |

### 6.4 Deferred / future

All items listed in §4.8. If the client later requests any of them, it is a written change request, not a Phase 1 default.

---

## 7. Business-rule summary

Detailed, testable rules are in `docs/business-rules.md`. This table is a navigation aid only.

| Rule area | Project baseline | Remaining confirmation |
| --- | --- | --- |
| Delivery charges | ৳60 Dhaka-to-Dhaka up to 1 kg; ৳120 otherwise up to 1 kg; +৳20 per extra kg; partial kg rounds up. Pricing uses selected origin/destination branch districts and declared weight. | Dhaka boundary, weight limits (`Q-CONF-01`); VAT, gateway fee, COD/return charges (`Q-CONF-02`). |
| Prepaid | Booking first, then SSLCommerz. Not eligible for dispatch until payment is confirmed. Unpaid bookings may expire after 24 hours. Manual refunds recorded. | Refund policy (`Q-CONF-04`); credentials (`Q-CONF-06`). |
| COD | Customer enters COD amount at booking; full amount must be collected before delivery. Simple collection and remittance records; sender payout manual outside the app. | COD limits, payout policy, cash-holding rules (`Q-CONF-03`); COD fee/return charge (`Q-CONF-02`). |
| Cancellation | Customer only while `BOOKED`; Admin any non-terminal parcel with a reason; cancelled parcels cannot be reopened. | Refund amount and cancellation charge (`Q-CONF-04`). |
| Access | Customer signup only; staff created by Admin; one branch per operator; immediate suspension; last active Admin protected. | — |
| Branches | Unique code; no deletion; deactivation blocked while parcels are in custody or incoming. | Real branch data and coverage (`Q-CONF-05`). |
| Failure | Reason required; three attempts; then `RETURN_TO_SENDER`; returned parcels terminal. | Return charge (`Q-CONF-02`). |
| Privacy | Random Tracking ID; no names, contact details, full address, payment details, COD amount or staff data publicly. | Legal and retention policy (`Q-CONF-08`). |
| History | Every movement has date/time/place/actor; never edited or deleted; corrections are new audited entries. | — |

---

## 8. Conceptual data requirements

This section records the conceptual entities and data-quality concerns. The finalized collection design is in `docs/database-design.md`; the ER diagram is in `docs/erd.md`. Neither document authorizes implementation.

### 8.1 Core entities

| Entity | Purpose | Key data concerns |
| --- | --- | --- |
| **User** | Customer, operator or admin identity. | Role, account status, branch assignment, profile, authentication linkage. |
| **Auth account / session / verification** | Better Auth-managed credentials, OAuth links, sessions and reset tokens. | Must map cleanly to the application user; no duplicate identities. |
| **Branch** | Physical drop-off and delivery location. | Unique code, name, address, district, area, phone, active status. No deletion. |
| **Parcel** | The shipment and its current commercial/operational state. | Tracking ID, sender, receiver, origin/destination/current branch, declared weight, delivery-charge snapshot, payment method, status, expected COD amount, terminal timestamps. |
| **Parcel event (tracking history)** | Immutable record of each movement/status change. | Parcel, status, timestamp, branch, actor, actor role, note, sequence; append-only. |
| **Payment attempt** | Each online payment attempt and gateway outcome. | Attempt ID, parcel, customer, amount, currency, gateway reference, status, idempotency key. |
| **COD record** | Expected COD, amount collected, collector and simple handover/reconciliation status. | Separate expected, collected and remitted values; branch and time; audited corrections. |
| **Financial adjustment** | Manual prepaid refund or additional charge recorded by Admin. | Parcel, payment for a refund, type, amount, verified weight for a charge, reason, approver, date, status, reference. |
| **Pricing rule** | Delivery-charge configuration. | Base rates, extra-kg rate, effective dates, active flag, who changed it. |
| **Audit log** | Who changed what and why for sensitive actions. | Actor, action, target, before/after, reason, time. |

### 8.2 Relationships that must be explicit

- A user has exactly one role in Phase 1: customer, operator or admin.
- An operator is assigned to exactly one branch at a time; past actions keep the branch of record.
- A parcel has one immutable origin branch, one immutable destination branch, and a current custody branch that changes through events.
- A parcel has zero or more payment attempts; at most one successful prepaid payment is valid.
- A parcel has exactly one COD record when `paymentMethod` is `COD`, created at booking, and none when prepaid. The expected collection may be revised only before dispatch when a verified weight difference is approved; the revision is append-only on the COD record.
- A prepaid parcel may have multiple manual financial adjustments, such as recorded refunds or a pre-dispatch additional charge for a verified weight difference. A COD weight difference is not a financial adjustment; it revises the COD expected collection. Adjustments never rewrite the original payment, COD collection record or pricing snapshot.
- Every parcel event references exactly one parcel and, where applicable, one branch and one actor.
- Delivered, returned and cancelled parcels are terminal; corrections are new auditable records, not edits.

### 8.3 Data classification

| Class | Examples | Handling requirement |
| --- | --- | --- |
| **Public** | Branch name, district, public tracking status and timeline | Allow-list projection; no PII. |
| **Internal operational** | Parcel status, custody branch, operator assignment, failure reason | Role- and branch-scoped access. |
| **Confidential PII** | Names, phone numbers, email addresses, street addresses, profile images | Server-side access control, minimisation, encryption, retention limits. |
| **Financial** | Payment amounts, gateway references, COD expected/collected/remitted, refunds | Audit trail, restricted access, no client-side trust. |
| **Authentication secrets** | Password hashes, session tokens, reset tokens, gateway credentials | Never logged, never sent to clients, rotated and stored securely. |

### 8.4 Data-quality requirements

- Money is stored without floating-point rounding errors; currency is BDT.
- Weight has an explicit unit and precision; declared and verified weight are distinguishable.
- Timestamps are stored in UTC and displayed in Asia/Dhaka; daily reports use the Asia/Dhaka boundary.
- Tracking IDs and payment references are unique under concurrency.
- Branch codes are unique and remain valid after deactivation.
- Every state-changing operation has an actor and a timestamp.

---

## 9. Assumptions and constraints

### 9.1 Client assumptions

| ID | Assumption | Impact |
| --- | --- | --- |
| **ASM-01** | Phase 1 is a responsive website, not a mobile app. | Mobile web quality is still Must. |
| **ASM-02** | Branch locations use Bangladesh’s 8 divisions and 64 districts. | District reference data is useful for branch fields and reporting. |
| **ASM-03** | The first Admin account is set up by the development team with client approval. | Password must be changed at handover. |
| **ASM-04** | Pricing may change in future and must be easy to update. | Versioned configuration plus per-booking snapshot. |
| **ASM-05** | Scale figures are indicative. | Design for the stated volume without over-engineering. |
| **ASM-06** | English only for launch. | No translation work. |
| **ASM-07** | No pickup, branch collection, rider app, GPS or route optimisation. | Simpler booking and delivery workflow. |
| **ASM-08** | One parcel per booking. | No multi-piece model. |
| **ASM-09** | Sender delivers the parcel to the origin branch. | No pickup scheduling or rider assignment. |
| **ASM-10** | Lost/damaged claims are handled manually outside the application. | No claims workflow. |
| **ASM-11** | Sender payout is manual outside the application. | The system records collection, not a full settlement ledger. |
| **ASM-12** | Existing data is not migrated. | Launch starts with new records and demo data. |

### 9.2 Technical constraints (client-mandated stack)

- Backend: Node.js, Express.js, TypeScript, MongoDB, Mongoose.
- Frontend: Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Better Auth.
- Payments: SSLCommerz (sandbox for development, live later).
- Architecture: REST API, role-based access control, branch-level data isolation, responsive web application.
- No application features are implemented in this foundation phase.

### 9.3 Client-confirmation dependencies

| ID | Dependency | Affects |
| --- | --- | --- |
| **ASM-13** | Pricing boundary, weight limits, VAT, gateway fee, COD/return charges. | `Q-CONF-01`, `Q-CONF-02` |
| **ASM-14** | COD limits, sender payout policy and cash-holding rules. | `Q-CONF-03` |
| **ASM-15** | Refund policy and cancellation charges. | `Q-CONF-04` |
| **ASM-16** | Real branch data and service coverage. | `Q-CONF-05` |
| **ASM-17** | SSLCommerz, Google OAuth, email, hosting and domain credentials. | `Q-CONF-06` |
| **ASM-18** | Budget, demo date, UAT date and launch date. | `Q-CONF-07` |
| **ASM-19** | Legal policies, data retention and compliance requirements. | `Q-CONF-08` |

---

## 10. Gaps requiring client confirmation

Only the eight items below remain. They do not block the simplified design; they must be resolved before the related production configuration or launch step.

| ID | Gap | Impact if unresolved | Confirmation |
| --- | --- | --- | --- |
| **GAP-01** | Exact Dhaka boundary, minimum/maximum weight and current price table. | The ৳60/৳120 decision and booking validation may be wrong. | `Q-CONF-01` |
| **GAP-02** | VAT treatment, SSLCommerz fee bearer, COD handling fee and return/redelivery charge. | Amount charged, refunds and accounting are unclear. | `Q-CONF-02` |
| **GAP-03** | COD minimum/maximum, sender payout timing/method and branch cash-holding policy. | Invalid COD bookings or unclear manual cash handling. | `Q-CONF-03` |
| **GAP-04** | Refund amounts by cancellation stage, cancellation fee, approval and gateway-fee retention. | Paid cancellations have no consistent financial outcome. | `Q-CONF-04` |
| **GAP-05** | Real branch list, codes, addresses, districts, areas, phones and coverage. | Booking, pricing and public branch information cannot be finalised. | `Q-CONF-05` |
| **GAP-06** | SSLCommerz, Google OAuth, email provider/domain, hosting, domain, backup retention and support expectations. | Payment, login, password reset and deployment are blocked. | `Q-CONF-06` |
| **GAP-07** | Budget, demo date, UAT date and launch date. | Milestones and commercial terms cannot be finalised. | `Q-CONF-07` |
| **GAP-08** | Privacy policy, terms, refund policy, retention periods and compliance/data-residency rules. | Legal exposure and unclear data handling. | `Q-CONF-08` |

---

## 11. Security risk analysis

| ID | Risk | Impact | Required control |
| --- | --- | --- | --- |
| **SEC-01** | **Broken object-level authorization (IDOR)**: a customer changes a parcel or payment ID and reads another customer’s data. | Data breach and loss of trust. | Server-side ownership check on every object; deny-by-default. |
| **SEC-02** | **Cross-branch access**: an operator reads or updates a parcel belonging to another branch. | Operational fraud and privacy breach. | Central branch-scope guard on every query and mutation; negative tests. |
| **SEC-03** | **Privilege escalation**: public signup or profile update sets `role`, `branch` or `status`. | Full admin compromise. | Server-controlled fields; explicit allow-list of writable fields. |
| **SEC-04** | **Delayed revocation**: a suspended user keeps acting because a session remains valid. | Disgruntled staff or a compromised account retains access. | Check current status on every request or revoke sessions immediately. |
| **SEC-05** | **Payment forgery/replay**: attacker alters a callback amount, reuses a success notification, or fakes an IPN. | Free parcels, revenue loss, corrupted records. | Server-to-server validation; amount/currency/reference checks; idempotency; replay protection. |
| **SEC-06** | **Secret exposure**: database URI, gateway password or auth secret in repo, `.env`, logs or client bundle. | Full data and payment compromise. | Secret manager; `.gitignore`; rotation; no secrets in logs. |
| **SEC-07** | **Injection**: NoSQL operator injection, regex injection, stored XSS through names, descriptions or profile images. | Data leakage, account takeover, script execution. | Schema validation; typed queries; regex escaping; output encoding; upload controls. |
| **SEC-08** | **Credential attacks**: brute force, credential stuffing, password-reset abuse, account enumeration. | Account takeover. | Rate limiting, generic reset responses, strong password rules. |
| **SEC-09** | **Public tracking enumeration**: guessable Tracking IDs expose movement and location. | Privacy breach at scale. | Random unguessable IDs; rate limiting. |
| **SEC-10** | **CORS/CSRF/session misconfiguration**. | Cross-site actions on behalf of users. | Explicit allowed origins; secure cookies; HTTPS. |
| **SEC-11** | **Unsafe file upload** for profile pictures. | Malware, cost, privacy. | Type/size validation, secure storage, restricted access. |
| **SEC-12** | **Audit gaps**: admin cancellations, role changes, refunds and COD corrections are not attributable. | Fraud and disputes cannot be investigated. | Append-only audit log with actor, time, target and reason. |
| **SEC-13** | **Sensitive data leakage in logs, errors or backups**. | Privacy breach. | Redacted structured logging; production error masking; encrypted backups. |
| **SEC-14** | **Database exposure** through a public endpoint or weak/shared credential. | Total data loss. | Private network, TLS, least-privilege user, rotation. |
| **SEC-15** | **Supply-chain risk** from vulnerable dependencies. | Compromise or outage. | Lockfiles, dependency scanning, minimal dependencies. |
| **SEC-16** | **Race conditions**: double booking, double payment, concurrent status updates, double COD collection. | Duplicate records or wrong custody. | Unique constraints, idempotency keys, atomic conditional updates. |
| **SEC-17** | **Insider cash fraud**: operator records less COD than collected or marks delivery without cash. | Direct financial loss. | Full-amount delivery guard, collected-vs-expected records, audit and Admin review. |
| **SEC-18** | **Open redirect or callback manipulation** in payment return URLs. | Phishing and payment abuse. | Fixed allow-listed return URLs; validate gateway references. |
| **SEC-19** | **Callback denial of service**: unauthenticated callback endpoint flooded. | Outage and false payment states. | Rate limiting, payload limits, validation, idempotency. |
| **SEC-20** | **Weak staff onboarding**: shared passwords, no forced change, no offboarding. | Unauthorized access after staff leave. | Unique accounts, forced password change, immediate suspension. |

---

## 12. Parcel workflow risks

| ID | Risk | Why it matters | Required control |
| --- | --- | --- | --- |
| **WF-01** | An unpaid prepaid parcel is dispatched before payment is confirmed. | The company delivers without collecting the charge. | Block dispatch until payment is confirmed. |
| **WF-02** | Payment succeeds after cancellation or terminal state. | Money is taken for a service that will not run. | Flag for Admin reconciliation; no silent refund. |
| **WF-03** | Duplicate successful payment from retry or double-click. | Customer charged twice. | Store attempts; idempotency key; one valid successful payment. |
| **WF-04** | Gateway success is not reflected because the callback is lost. | Customer paid but parcel stays unpaid. | Idempotent confirmation, status inquiry and manual resolution. |
| **WF-05** | Verified weight differs from declared weight before dispatch. | The charge is wrong. | Admin or authorized staff resolves the difference before dispatch (`Q-CONF-01`). |
| **WF-06** | COD collected is less than due, or delivery is completed without a record. | Revenue loss and a broken client goal. | Block delivery unless the full recorded amount is collected. |
| **WF-07** | COD cash is collected but never handed over or reconciled. | The core cash-control problem remains unsolved. | Simple collection, handover and reconciliation records; Admin review. |
| **WF-08** | Failed delivery has no closure. | Parcels accumulate; storage cost and disputes. | Three attempts, then `RETURN_TO_SENDER`. |
| **WF-09** | Branch is deactivated while parcels are in custody or incoming. | No operator can act; parcel stranded. | Block deactivation until parcels are resolved or reassigned. |
| **WF-10** | Concurrent or out-of-order status updates create impossible histories. | Wrong current status and custody. | State-machine guard and ordered events. |
| **WF-11** | Customer cancels after dropping off but before the branch scans. | System says cancelled; staff hold a parcel. | Customer cancels only while `BOOKED`; staff hand the parcel back manually. |
| **WF-12** | A prepaid cancellation has no refund outcome. | Customer loss and complaints. | Record manual refunds under `Q-CONF-04`. |
| **WF-13** | Public estimated delivery date is inconsistent with operations. | Broken promise and support calls. | Use one simple configurable estimate. |
| **WF-14** | No notifications means customers still call unless tracking is excellent. | The primary success goal may fail. | Make tracking fast, discoverable and shareable. |

---

## 13. Database design risks

These are design traps to avoid. The final schema is a separate approval deliverable.

| ID | Problem | Consequence | Design direction (PROPOSED) |
| --- | --- | --- | --- |
| **DB-01** | **No canonical user/staff model** that reconciles Better Auth identities with application roles, status and branch. | Duplicate users, stale roles, privilege bugs. | One application user record keyed to the auth identity; role/status/branch server-owned. |
| **DB-02** | **Branch model is incomplete**: the current scaffold has no active status. | Cannot satisfy deactivation rules or branch selection. | Add status and the agreed branch fields; keep code unique. |
| **DB-03** | **Operator assignment history is missing.** A single `branchId` overwrites the past. | Historical actions become attributed to the wrong branch. | Keep the current `branchId`, audit every branch change, and snapshot the acting branch in each tracking event. A separate assignment-history collection is unnecessary for Phase 1. |
| **DB-04** | **Only one branch reference on a parcel** makes “booked here”, “destined here”, “incoming” and “at branch now” unreliable. | Wrong branch lists and isolation bypass. | Model origin, destination and current custody separately. |
| **DB-05** | **Status and history are dual-written.** | Parcel status and timeline diverge after a failure. | Event as source of truth or an atomic transaction; enforce ordering. |
| **DB-06** | **Tracking history is mutable** in a normal Mongoose collection. | The “never edited or deleted” rule is only a convention. | Append-only API; no update/delete routes; restricted DB role. |
| **DB-07** | **One payment per parcel** cannot represent failed, pending and successful retries. | Cannot resume payment or show outcomes; duplicate-charge risk. | Payment-attempt entity, idempotency key and gateway references. |
| **DB-08** | **COD expected and collected amounts are conflated** in one parcel field. | Cannot detect shortfalls or reconcile cash. | Separate expected, collected, remitted and discrepancy values. |
| **DB-09** | **Money stored as floating-point Number.** | Rounding errors in totals and refunds. | Integer minor units (poisha) or a decimal-safe representation. |
| **DB-10** | **Pricing is hard-coded** or stored without effective dates. | Past parcels change meaning when prices change. | Versioned pricing with effective dates and a per-parcel snapshot. |
| **DB-11** | **Weight has no declared/verified distinction.** | Charge disputes and no correction trail. | Store declared, verified and chargeable weight, who changed it and why. |
| **DB-12** | **Addresses are unstructured strings.** | Inconsistent districts, poor search, privacy mistakes. | Structured district/area plus address lines; validate against reference data. |
| **DB-13** | **Tracking ID generation is not concurrency-safe or is guessable.** | Duplicate IDs or enumeration of parcels. | Unique index, retry on duplicate key, random public ID. |
| **DB-14** | **No booking idempotency.** Double submit creates two parcels. | Duplicate parcels and charges. | Client request key plus unique constraint; return the existing booking on retry. |
| **DB-15** | **No referential integrity across collections.** | Broken history and null lookups. | Validate references on write; no hard delete; snapshot names/roles in events where needed. |
| **DB-16** | **Timezone and date-only handling are undefined.** | Daily COD and reports disagree. | Store UTC; define Asia/Dhaka reporting boundaries. |
| **DB-17** | **Missing compound indexes** for branch + status + date, customer + date and payment status + date. | Slow dashboards as data grows. | Design indexes from the approved query list. |
| **DB-18** | **Hard delete used for operational records.** | Audit trail destruction. | Terminal states and retention rules; no hard delete. |
| **DB-19** | **PII is duplicated across parcels, events, payments and logs.** | Broader breach surface and retention conflicts. | Minimise copies; reference the canonical record; redact logs. |
| **DB-20** | **Reporting is computed ad hoc from mutable data.** | Totals change retroactively. | Define metric source queries; snapshot financial facts where needed. |
| **DB-21** | **Multi-document transactions may not be available.** | Half-completed booking, payment or status writes. | Confirm replica-set support; use transactions or a compensating design. |
| **DB-22** | **Existing branch module bypasses validation and authorization.** It writes `req.body` directly and has no status field. | Security and data-quality defects baked into the foundation. | Treat the scaffold as a prototype; refactor before feature work. |

---

## 14. Acceptance criteria

### 14.1 Client acceptance scenarios

| ID | Scenario | Evidence required |
| --- | --- | --- |
| **AC-01** | A new customer registers, books both a prepaid and a COD parcel, and the prepaid payment completes through the SSLCommerz sandbox. | Walkthrough plus transaction reference and booking records. |
| **AC-02** | A parcel moves through every stage of the journey, handled by operators at the correct branches. | Timeline showing every transition, actor role and branch. |
| **AC-03** | A COD parcel is delivered with the full cash amount recorded; a failed delivery is recorded and retried; a third failure produces `RETURN_TO_SENDER`. | COD record, failure/retry history and return event. |
| **AC-04** | A visitor tracks the parcel publicly and sees no private information. | Public tracking screenshot plus payload inspection. |
| **AC-05** | An operator cannot see or change another branch’s parcels, and a customer cannot reach staff or admin pages. | Negative security tests with evidence. |
| **AC-06** | A suspended user is blocked immediately, even if already logged in. | Live-session suspension test. |
| **AC-07** | Admin sees correct parcel, prepaid and COD totals, all parcels and all payment attempts. | Dashboard reconciliation against known fixtures. |
| **AC-08** | The system is live online and works on a mobile phone. | Production URL and mobile walkthrough. |
| **AC-09** | The client can demonstrate the complete flow without developer intervention. | Client-led UAT session. |

### 14.2 Quality gates

| ID | Gate | Why |
| --- | --- | --- |
| **QG-01** | Every Must acceptance scenario has an automated or documented test. | The brief requires evidence that main flows and security rules were tested. |
| **QG-02** | Payment negative tests pass: altered amount, replayed callback, failed/cancelled payment, retry and duplicate success. | The brief requires resistance to altered and repeated notifications. |
| **QG-03** | Concurrency tests pass: double booking, double payment and simultaneous status update. | The brief requires no duplicates under concurrent use. |
| **QG-04** | Branch-isolation and role matrix tests pass for every protected endpoint. | Branch isolation is a launch requirement. |
| **QG-05** | Public tracking response is checked against the privacy allow-list. | Privacy is a launch requirement. |
| **QG-06** | Backup restore is demonstrated. | A backup is not proven until restored. |
| **QG-07** | Setup, Admin guide and operator guide are complete and followed by the client. | Client deliverables. |
| **QG-08** | All eight `Q-CONF-*` items are answered or explicitly accepted as launch risks. | Prevents silent invention of business rules. |

---

## 15. Traceability to the client brief

| Brief section | Covered in |
| --- | --- |
| §2 Business and scale | §2, §9 |
| §3 Current problems | §2.2 |
| §4 Goals | §2.3 |
| §5 Users | §3 |
| §6.1 Public website | §4.1 |
| §6.2 Customers | §4.2, §4.3 |
| §6.3 Operators | §4.4 |
| §6.4 Admin | §4.5 |
| §7 Business rules | `docs/business-rules.md`; summary §7 |
| §8 Parcel journey | `docs/business-rules.md` §10; `TRK-01`–`TRK-05` |
| §9 Online payments | §4.6, §11, §12 |
| §10 Quality expectations | §5 |
| §11 Out of scope | §4.8, `docs/project-scope.md` |
| §12 Example scenarios | `docs/project-scope.md` acceptance tests |
| §13 Assumptions | §9 |
| §14 Pre-development expectations | `docs/project-scope.md` |
| §15 Deliverables | `docs/project-scope.md` |
| §16 Timeline and budget | `docs/open-questions.md` (`Q-CONF-07`) |
| §17 Definition of done | §14 |
| §18 Contacts and decisions | `docs/open-questions.md` decision log |

---

## 16. Current Implementation Progress

| Area | Current Status | Notes |
| --- | --- | --- |
| **Documentation & Contracts** | **Completed (Draft baseline)** | `docs/requirements.md`, `docs/business-rules.md`, `docs/database-design.md`, `docs/erd.md`, `docs/backend-architecture.md`, `docs/api-design.md`, and `docs/api-endpoints.md` created and aligned. |
| **Backend Foundation (`api/`)** | **Completed** | Express 5 + TypeScript + Mongoose foundation configured: pure TypeScript `env.ts` validation (no Zod), `db.ts`, `helmet`, allow-listed `cors`, `requestId`, `validateRequest`, `catchAsync`, `sendResponse`, `notFoundHandler`, `globalErrorHandler`, `GET /`, and `GET /api/v1/health`. |
| **Frontend Foundation & Landing (`web/`)** | **In Progress** | Next.js 16 App Router + Tailwind CSS v4 + `shadcn/ui` (`base-nova`, `button`, `input`, `badge`, `card`, `lucide-react`) initialized; public landing page implemented (`Navbar`, `HeroSection` with Tracking ID search input, static sections, `Footer`). |
| **Authentication (`Better Auth` + Middleware)** | **Pending** | Better Auth runs in Next.js (`web/`); Express live session/status verification middleware not implemented yet. |
| **Domain Modules (`user`, `branch` refactor, `pricing`, `parcel`, `tracking`, `payment`, `cod`, `dashboard`)** | **Pending** | Prototype `branch` scaffold exists in `api/src/modules/branch/`; feature implementation awaiting next phase approval. |

---

## 17. Summary

**What is clear.** ParcelPro is a straightforward branch-based courier system: online booking, sender drop-off, direct branch-to-branch movement, destination delivery, prepaid or COD payment, role-scoped operations and public tracking. The simplified answers remove pickup, rider, hub, map, barcode and advanced logistics complexity.

**What remains.** Only eight client-confirmation items: pricing boundary and limits, tax/fees/return charges, COD limits and payout policy, refund policy, real branch data, external credentials and hosting, budget and dates, and legal/retention policy. None of these requires an enterprise design.

**What must not be assumed.** The exact Dhaka boundary, VAT and gateway-fee treatment, COD limits and payout policy, refund amounts, real branch coverage, credentials, dates and legal policy remain client decisions.

**Recommended next step.** Review the four documents, resolve the eight `Q-CONF-*` items, and approve the simplified state machine, conceptual ERD and API contract before feature implementation.

---

*End of requirements analysis.*
