# ParcelPro — Open Questions and Decision Log

| Item | Value |
| --- | --- |
| Document | Open questions, resolved defaults and client decision log |
| Project | ParcelPro — branch-based courier management |
| Source | *ParcelPro Client Project Brief*, v1.0, plus the client’s **Simple Open Questions Answers** |
| Status | **Project defaults applied. Eight items remain for client confirmation.** |
| Companion documents | `docs/requirements.md`, `docs/business-rules.md`, `docs/project-scope.md`, `docs/database-design.md`, `docs/erd.md` |

> The project has been simplified to a branch-based courier workflow. All previous questions have been reviewed. **Only the eight `Q-CONF-*` items in §1 are marked `CLIENT CONFIRMATION REQUIRED`.** Resolved items are recorded in §2 as `ANSWERED — PROJECT DEFAULT`; old questions that map to a confirmation item are marked `MAPPED`.

---

## 1. Client confirmation required

These are the only remaining business decisions. They do not block the simplified design, but they must be answered before the related production configuration or launch step.

| ID | Item to confirm | What the client must provide | Why it matters | Status |
| --- | --- | --- | --- | --- |
| **Q-CONF-01** | **Pricing rules, Dhaka boundary and weight limits** | Confirm the brief’s base rates (৳60 Dhaka-to-Dhaka up to 1 kg, ৳120 otherwise up to 1 kg, +৳20 per extra kg) remain current; define exactly what “Dhaka” means; set minimum and maximum accepted weight. | The ৳60/৳120 decision depends on the Dhaka boundary; acceptance limits affect booking validation. | CLIENT CONFIRMATION REQUIRED |
| **Q-CONF-02** | **VAT, SSLCommerz fee and COD/return charges** | Confirm whether prices include VAT; who bears the gateway fee; whether a COD handling fee applies; what return/redelivery charge applies. | Affects the amount charged, refunds and accounting. | CLIENT CONFIRMATION REQUIRED |
| **Q-CONF-03** | **COD limits, sender payout and cash-holding policy** | Set minimum/maximum COD amount; confirm sender payout schedule/method (paid manually outside the app); confirm branch cash-holding/remittance limits. | Prevents invalid COD bookings and clarifies the manual cash process. | CLIENT CONFIRMATION REQUIRED |
| **Q-CONF-04** | **Refund policy and cancellation charges** | Define refunds by cancellation stage, any cancellation fee, who approves refunds, and whether the gateway fee is retained. | Paid cancellations and late payments need a consistent financial outcome. | CLIENT CONFIRMATION REQUIRED |
| **Q-CONF-05** | **Branch service coverage and branch data** | Provide the real branch list with codes, names, addresses, districts, areas and phones; confirm which districts/areas are served. | Required for booking, pricing and public branch information. | CLIENT CONFIRMATION REQUIRED |
| **Q-CONF-06** | **External credentials and hosting** | Provide or approve SSLCommerz sandbox/live credentials and callback URLs, Google OAuth credentials, email provider/domain, hosting/domain, backup retention and support expectations. | Payment, login, password reset, deployment and operations depend on these. | CLIENT CONFIRMATION REQUIRED |
| **Q-CONF-07** | **Budget and dates** | Confirm budget, demo date, UAT date and launch date. | Needed for the milestone plan and commercial agreement. | CLIENT CONFIRMATION REQUIRED |
| **Q-CONF-08** | **Legal, retention and compliance** | Provide or approve privacy policy, terms, refund policy, data-retention periods, applicable compliance requirements and any data-residency restriction. | Customer data, payment records and public tracking have legal implications. | CLIENT CONFIRMATION REQUIRED |

**Rule:** no new feature or business rule should be invented to fill these gaps. Until answered, the related part of the system stays configurable or unlaunched.

---

## 2. Resolved project defaults

Most items below are `ANSWERED — PROJECT DEFAULT`. Items tied to an unresolved decision are marked `MAPPED`. Old question IDs are kept for traceability.

### 2.1 Scope and product

| Old question IDs | Decision | Status |
| --- | --- | --- |
| Q-SCP-01, Q-SCP-02, Q-WF-20 | No pickup service, no pickup scheduling, no branch collection, and no parcel redirection. The sender brings the parcel to the origin branch; the destination branch delivers to the receiver’s address. | ANSWERED — PROJECT DEFAULT |
| Q-SCP-03 | One parcel per booking. No multi-piece shipments. | ANSWERED — PROJECT DEFAULT |
| Q-SCP-04 | Returns use the simple `RETURN_TO_SENDER` flow after the final failed delivery attempt. No separate returns product. | ANSWERED — PROJECT DEFAULT |
| Q-SCP-05 | Lost/damaged parcel claims are handled manually outside the application. | ANSWERED — PROJECT DEFAULT |
| Q-SCP-06 | Branch map is deferred. Customer payment history is included in Phase 1. | ANSWERED — PROJECT DEFAULT |
| Q-SCP-07 | Existing data migration is not included. | ANSWERED — PROJECT DEFAULT |
| Q-SCP-08 | English only for launch. | ANSWERED — PROJECT DEFAULT |
| Q-SCP-09 | Customer support contact information may be displayed. No support ticket system. | ANSWERED — PROJECT DEFAULT |
| Q-SCP-10 | Parcel category is a simple description only. No category-based pricing or prohibited-item workflow. | ANSWERED — PROJECT DEFAULT |

### 2.2 Pricing

| Old question IDs | Decision | Status |
| --- | --- | --- |
| Q-PRC-02 | Pricing uses the selected origin and destination **branch districts**. | ANSWERED — PROJECT DEFAULT |
| Q-PRC-03 | Pricing uses the customer’s **declared weight** at booking. Branch staff may verify weight before dispatch. Any difference must be resolved by Admin or authorised staff before dispatch. | ANSWERED — PROJECT DEFAULT |
| Q-PRC-04 | No volumetric weight. Minimum/maximum weight limits are part of `Q-CONF-01`. | ANSWERED — PROJECT DEFAULT |
| Q-PRC-05 | No category-based pricing, special handling or declared-value pricing. | ANSWERED — PROJECT DEFAULT |
| Q-PRC-06 | Admin can update pricing. Every booking stores a delivery-charge snapshot; existing bookings do not change when prices change. | ANSWERED — PROJECT DEFAULT |
| Q-PRC-08 | No discounts, promotional codes or corporate rates in Phase 1. | ANSWERED — PROJECT DEFAULT |
| Q-PRC-09 | The public fee calculator and the booking flow use the same pricing logic. | ANSWERED — PROJECT DEFAULT |
| Q-PRC-10 | A same-branch parcel uses the applicable rate based on the branch’s location. | ANSWERED — PROJECT DEFAULT |
| Q-PRC-01, Q-PRC-07 | Dhaka boundary, weight limits and tax/gateway-fee treatment are tracked under `Q-CONF-01` and `Q-CONF-02`. | MAPPED — Q-CONF-01, Q-CONF-02 |

### 2.3 Parcel workflow

| Old question IDs | Decision | Status |
| --- | --- | --- |
| Q-WF-01 | The customer books and provides sender and receiver details. The sender is the person handing over at the origin branch; the receiver is the delivery contact. No separate sender account is required. | ANSWERED — PROJECT DEFAULT |
| Q-WF-02 | Workflow: `BOOKED → RECEIVED_AT_ORIGIN → IN_TRANSIT → RECEIVED_AT_DESTINATION → OUT_FOR_DELIVERY → DELIVERED`; failure uses `DELIVERY_FAILED`; final failure uses `RETURN_TO_SENDER`; Admin cancellation uses `CANCELLED`. | ANSWERED — PROJECT DEFAULT |
| Q-WF-03 | Admin has oversight and may cancel any non-terminal parcel. Admin does not perform normal branch operations. | ANSWERED — PROJECT DEFAULT |
| Q-WF-04, Q-WF-15 | Operators belong to one branch at a time. Any authorised operator at the destination branch may process delivery. No relief or multi-branch assignment. | ANSWERED — PROJECT DEFAULT |
| Q-WF-05 | Same-branch parcels go directly from `RECEIVED_AT_ORIGIN` to `OUT_FOR_DELIVERY`; no inter-branch stages. | ANSWERED — PROJECT DEFAULT |
| Q-WF-06 | Parcels move directly from origin branch to destination branch. No hub or multi-stop transit. | ANSWERED — PROJECT DEFAULT |
| Q-WF-07 | No separate misroute workflow. An exceptional correction is handled manually and recorded as an audited Admin adjustment. | ANSWERED — PROJECT DEFAULT |
| Q-WF-08, Q-WF-20 | No redirection and no address or branch change after branch receipt. | ANSWERED — PROJECT DEFAULT |
| Q-WF-09 | During `IN_TRANSIT`, public tracking shows the in-transit status and the destination district/branch area; no custody branch is claimed until the destination receives it. | ANSWERED — PROJECT DEFAULT |
| Q-WF-10 | Estimated delivery date is a simple configurable estimate, not a route-based estimator. | ANSWERED — PROJECT DEFAULT |
| Q-WF-11 | Proof of delivery is the receiver’s name plus delivery confirmation. No photo, signature or OTP. | ANSWERED — PROJECT DEFAULT |
| Q-WF-12, Q-WF-13 | Three delivery attempts are allowed. After the third failed attempt, the parcel goes to `RETURN_TO_SENDER`. | ANSWERED — PROJECT DEFAULT |
| Q-WF-14 | A failure reason is required, with an optional note. | ANSWERED — PROJECT DEFAULT |
| Q-WF-16 | Operators can see parcels related to their branch, including incoming parcels. They cannot access unrelated branch parcels. | ANSWERED — PROJECT DEFAULT |
| Q-WF-17 | Failure at origin is not a separate workflow in Phase 1. | ANSWERED — PROJECT DEFAULT |
| Q-WF-18 | Event timestamps are stored in UTC and displayed in Asia/Dhaka. Operators cannot backdate events. | ANSWERED — PROJECT DEFAULT |
| Q-WF-19 | No barcode hardware or label-printing integration. | ANSWERED — PROJECT DEFAULT |

### 2.4 Cash on Delivery

| Old question IDs | Decision | Status |
| --- | --- | --- |
| Q-COD-01 | Customer enters the COD amount at booking. It must be a valid non-negative amount. Limits are part of `Q-CONF-03`. | ANSWERED — PROJECT DEFAULT |
| Q-COD-02 | Sender payout is handled manually outside the application in Phase 1. Payout policy is part of `Q-CONF-03`. | ANSWERED — PROJECT DEFAULT |
| Q-COD-03 | A zero COD amount is allowed because the amount is non-negative; the delivery charge is still due. | ANSWERED — PROJECT DEFAULT |
| Q-COD-04 | Full COD payment only. No partial COD. Delivery cannot be confirmed until the full COD amount is collected. | ANSWERED — PROJECT DEFAULT |
| Q-COD-05 | Cash handover and reconciliation are simple status/records. No complex settlement or accounting ledger. | ANSWERED — PROJECT DEFAULT |
| Q-COD-06 | Admin can review COD records and make audited corrections. | ANSWERED — PROJECT DEFAULT |
| Q-COD-07 | No separate COD receipt feature is required. | ANSWERED — PROJECT DEFAULT |
| Q-COD-08 | No COD-to-prepaid or prepaid-to-COD conversion after branch receipt. No conversion feature is included. | ANSWERED — PROJECT DEFAULT |
| Q-COD-12 | Only authorised destination-branch staff can record COD collection. | ANSWERED — PROJECT DEFAULT |
| Q-COD-09, Q-COD-10, Q-COD-11 | COD fees, return charges and cash-holding policy are tracked under `Q-CONF-02` and `Q-CONF-03`. | MAPPED — Q-CONF-02, Q-CONF-03 |

### 2.5 Prepaid payments

| Old question IDs | Decision | Status |
| --- | --- | --- |
| Q-PAY-02 | Create the parcel booking first, then initiate SSLCommerz payment. | ANSWERED — PROJECT DEFAULT |
| Q-PAY-03 | Unpaid bookings may expire after 24 hours. | ANSWERED — PROJECT DEFAULT |
| Q-PAY-04 | A prepaid parcel is not eligible for dispatch until payment is confirmed. | ANSWERED — PROJECT DEFAULT |
| Q-PAY-05 | Full payment only. No partial payments or instalments. | ANSWERED — PROJECT DEFAULT |
| Q-PAY-06 | Refunds are manual and recorded in the application. The refund policy is `Q-CONF-04`. No automated gateway refund integration. | ANSWERED — PROJECT DEFAULT |
| Q-PAY-07 | A payment that succeeds after cancellation is flagged for Admin reconciliation. | ANSWERED — PROJECT DEFAULT |
| Q-PAY-08 | Payment attempts are stored so duplicate payments can be identified; duplicates are resolved manually under the refund policy. | ANSWERED — PROJECT DEFAULT |
| Q-PAY-09 | Gateway settlement is reconciled manually. | ANSWERED — PROJECT DEFAULT |
| Q-PAY-10 | No third-party payer feature. | ANSWERED — PROJECT DEFAULT |
| Q-PAY-11 | Admin can view successful and failed payment attempts. | ANSWERED — PROJECT DEFAULT |
| Q-PAY-12 | Chargebacks and disputes are handled manually outside the application. | ANSWERED — PROJECT DEFAULT |
| Q-PAY-01 | SSLCommerz credentials, enabled channels and callback URLs are tracked under `Q-CONF-06`. | MAPPED — Q-CONF-06 |

### 2.6 Cancellation

| Old question IDs | Decision | Status |
| --- | --- | --- |
| Q-CAN-01 | Admin can cancel any non-terminal parcel with a reason. Delivered parcels cannot be cancelled. | ANSWERED — PROJECT DEFAULT |
| Q-CAN-02, Q-CAN-05, Q-CAN-06 | Refund policy, cancellation charges and gateway-fee treatment are tracked under `Q-CONF-04` and `Q-CONF-02`. | MAPPED — Q-CONF-04, Q-CONF-02 |
| Q-CAN-03 | Admin may record cancellation while the parcel is in transit or at the destination. The parcel becomes `CANCELLED` immediately and a physical-return requirement is tracked as an audited follow-up. | ANSWERED — PROJECT DEFAULT |
| Q-CAN-04 | A customer may cancel while the parcel is still `BOOKED`. If the parcel was physically dropped off before scanning, the branch hands it back manually. | ANSWERED — PROJECT DEFAULT |
| Q-CAN-07 | A cancellation reason is required and stored in history. | ANSWERED — PROJECT DEFAULT |
| Q-CAN-08 | Cancelled parcels cannot be reopened. | ANSWERED — PROJECT DEFAULT |
| Q-CAN-09 | Corrections are recorded as separate adjustment or audit entries. | ANSWERED — PROJECT DEFAULT |

### 2.7 Branches

| Old question IDs | Decision | Status |
| --- | --- | --- |
| Q-BRN-01, Q-BRN-02 | A branch cannot be deactivated while it has parcels in custody or unresolved incoming parcels. Admin must resolve or reassign those parcels first. | ANSWERED — PROJECT DEFAULT |
| Q-BRN-03 | Branch fields: branch code, name, address, district, area, phone and active status. | ANSWERED — PROJECT DEFAULT |
| Q-BRN-04 | Admin assigns a unique branch code. Exact code format is an operational choice, not a client decision. | ANSWERED — PROJECT DEFAULT |
| Q-BRN-05 | No map integration. Branch map is deferred. | ANSWERED — PROJECT DEFAULT |
| Q-BRN-06 | Coverage is based on the available branch list. The real branch list and coverage are `Q-CONF-05`. | ANSWERED — PROJECT DEFAULT |
| Q-BRN-07 | Multiple branches may exist in one district. | ANSWERED — PROJECT DEFAULT |
| Q-BRN-08, Q-BRN-09 | No working-hours engine, holiday scheduling or capacity management. | ANSWERED — PROJECT DEFAULT |
| Q-BRN-10 | Basic branch contact information may be displayed publicly. | ANSWERED — PROJECT DEFAULT |
| Q-BRN-11 | Branches are never deleted because parcel history may reference them. | ANSWERED — PROJECT DEFAULT |
| Q-BRN-12 | Operators see basic operational information for their own branch. Financial reports are Admin-only. | ANSWERED — PROJECT DEFAULT |

### 2.8 Accounts and permissions

| Old question IDs | Decision | Status |
| --- | --- | --- |
| Q-ACC-01, Q-ACC-02 | Suspension is temporary; deactivation is account closure. Both block login. Admin can reactivate accounts. | ANSWERED — PROJECT DEFAULT |
| Q-ACC-03 | The last active Admin cannot be disabled. | ANSWERED — PROJECT DEFAULT |
| Q-ACC-04 | No admin permission tiers. Admin has full access. | ANSWERED — PROJECT DEFAULT |
| Q-ACC-05 | Email and password for staff; no MFA or advanced session policy in Phase 1. | ANSWERED — PROJECT DEFAULT |
| Q-ACC-06 | Suspended/deactivated customers cannot log in; public tracking with a Tracking ID is still available. | ANSWERED — PROJECT DEFAULT |
| Q-ACC-07 | Staff accounts are created by Admin. | ANSWERED — PROJECT DEFAULT |
| Q-ACC-08 | Operators are assigned to one branch at a time. Historical events keep the branch of record. | ANSWERED — PROJECT DEFAULT |
| Q-ACC-09 | One role per account. No role switching. | ANSWERED — PROJECT DEFAULT |
| Q-ACC-10 | Staff use email/password. Customer Google login is optional if credentials are available. | ANSWERED — PROJECT DEFAULT |
| Q-ACC-11 | The delivery team sets up the first Admin with client approval; the password must be changed. | ANSWERED — PROJECT DEFAULT |
| Q-ACC-12 | Password reset email is required for users. | ANSWERED — PROJECT DEFAULT |
| Q-ACC-13 | Admin actions affecting users, branches, pricing, parcels, payments and COD are audited. | ANSWERED — PROJECT DEFAULT |
| Q-ACC-14 | No maker-checker approval or advanced permission tiers. | ANSWERED — PROJECT DEFAULT |
| Q-ACC-15 | Admin can manage accounts, but actions are audited and there is no impersonation. | ANSWERED — PROJECT DEFAULT |

### 2.9 Privacy and tracking

| Old question IDs | Decision | Status |
| --- | --- | --- |
| Q-PRV-01 | Public tracking never shows sender or receiver names, phone numbers or email addresses. | ANSWERED — PROJECT DEFAULT |
| Q-PRV-02, Q-PRV-12 | Show broad location only: district or branch. Never a full street address. | ANSWERED — PROJECT DEFAULT |
| Q-PRV-03 | Tracking ID must be random and unguessable, not sequential. | ANSWERED — PROJECT DEFAULT |
| Q-PRV-04 | Basic rate limiting on public tracking and login. | ANSWERED — PROJECT DEFAULT |
| Q-PRV-05 | Public tracking pages must not be indexed by search engines. | ANSWERED — PROJECT DEFAULT |
| Q-PRV-06, Q-PRV-07 | Customers see their own parcels; operators see only what their branch work requires; no staff personal information or internal notes publicly. | ANSWERED — PROJECT DEFAULT |
| Q-PRV-08, Q-PRV-09, Q-PRV-14 | Data retention, legal policies and compliance are tracked under `Q-CONF-08`. | MAPPED — Q-CONF-08 |
| Q-PRV-10 | Tracking IDs are shareable by design; no expiry in Phase 1. | ANSWERED — PROJECT DEFAULT |
| Q-PRV-11 | Public tracking never shows payment details or the COD amount. | ANSWERED — PROJECT DEFAULT |
| Q-PRV-13 | No advanced analytics or third-party tracking requirement. | ANSWERED — PROJECT DEFAULT |
| Q-SEC-11 | Profile picture is optional; validate file type/size and store securely. No advanced moderation. | ANSWERED — PROJECT DEFAULT |

### 2.10 Dashboard, reports and notifications

| Old question IDs | Decision | Status |
| --- | --- | --- |
| Q-ADM-01, Q-ADM-05, Q-ADM-06 | Daily and monthly parcel counts by status use Asia/Dhaka. Operator dashboard shows branch parcel counts. | ANSWERED — PROJECT DEFAULT |
| Q-ADM-02 | Prepaid totals are successful payments minus recorded refunds. | ANSWERED — PROJECT DEFAULT |
| Q-ADM-03 | Pending prepaid means payment is not yet confirmed. | ANSWERED — PROJECT DEFAULT |
| Q-ADM-04 | COD collected means cash recorded as collected at delivery. Remitted/reconciled amounts are shown separately if recorded. | ANSWERED — PROJECT DEFAULT |
| Q-ADM-07 | CSV export may be included if simple. No advanced reporting. | ANSWERED — PROJECT DEFAULT |
| Q-ADM-08 | Basic search, filtering, sorting and pagination are required. | ANSWERED — PROJECT DEFAULT |
| Q-ADM-09 | No advanced analytics or forecasting. Basic operational totals are sufficient. | ANSWERED — PROJECT DEFAULT |
| Q-ADM-10 | Financial reports are Admin-only. Operators do not see company-wide revenue. | ANSWERED — PROJECT DEFAULT |
| Q-ADM-11 | Simple COD remitted/reconciled records; no complex accounting. | ANSWERED — PROJECT DEFAULT |
| Q-ADM-12 | Audit history is available to Admin. | ANSWERED — PROJECT DEFAULT |
| Q-NOT-01 | Password reset email is required. Provider/domain is `Q-CONF-06`. | ANSWERED — PROJECT DEFAULT |
| Q-NOT-02 | No mandatory email verification for launch. | ANSWERED — PROJECT DEFAULT |
| Q-NOT-03 | Customer Google OAuth is optional and depends on client credentials. | ANSWERED — PROJECT DEFAULT |
| Q-NOT-04 | No parcel-status SMS or email notifications in Phase 1. | ANSWERED — PROJECT DEFAULT |
| Q-NOT-05 | No outbox or future-notification architecture required. | ANSWERED — PROJECT DEFAULT |

### 2.11 Non-functional and delivery

| Old question IDs | Decision | Status |
| --- | --- | --- |
| Q-NFR-01, Q-NFR-02, Q-NFR-03, Q-NFR-10, Q-NFR-13 | Basic hosting, HTTPS, regular backups, error logging and monitoring. Hosting, backup retention and support expectations are `Q-CONF-06`. | ANSWERED — PROJECT DEFAULT |
| Q-NFR-04 | Basic error logging and monitoring; no enterprise observability stack. | ANSWERED — PROJECT DEFAULT |
| Q-NFR-05 | Design for approximately 300–500 parcels per day. | ANSWERED — PROJECT DEFAULT |
| Q-NFR-06 | Public tracking and fee calculator target about 3 seconds on a typical mobile connection. | ANSWERED — PROJECT DEFAULT |
| Q-NFR-07 | Modern mobile and desktop browsers; no formal accessibility certification. | ANSWERED — PROJECT DEFAULT |
| Q-NFR-08, Q-NFR-09 | Data residency and compliance are tracked under `Q-CONF-08`. | MAPPED — Q-CONF-08 |
| Q-NFR-11 | Use atomic or safely compensating writes where needed; use MongoDB transactions if the deployment supports them. | ANSWERED — PROJECT DEFAULT |
| Q-NFR-12 | Separate development and production environments; HTTPS. | ANSWERED — PROJECT DEFAULT |
| Q-NFR-14 | Basic rate limits on login and public tracking; exact thresholds are technical defaults. | ANSWERED — PROJECT DEFAULT |
| Q-DEL-01, Q-DEL-02, Q-DEL-07 | Budget, demo date, UAT date and launch date are tracked under `Q-CONF-07`. | MAPPED — Q-CONF-07 |
| Q-DEL-03 | Written change control after scope approval. | ANSWERED — PROJECT DEFAULT |
| Q-DEL-04 | Managing Director and Operations Manager provide sign-off. | ANSWERED — PROJECT DEFAULT |
| Q-DEL-05 | Client supplies real branch, pricing and operational content; branch data is `Q-CONF-05`. | ANSWERED — PROJECT DEFAULT |
| Q-DEL-06 | Credentials and hosting are tracked under `Q-CONF-06`. | MAPPED — Q-CONF-06 |
| Q-DEL-08 | Automated tests cover authentication, booking, payment verification, parcel transitions and branch permissions. | ANSWERED — PROJECT DEFAULT |
| Q-DEL-09 | Short Admin and operator guides are included. | ANSWERED — PROJECT DEFAULT |
| Q-DEL-10 | Support expectations are part of `Q-CONF-06`/`Q-CONF-07`. | ANSWERED — PROJECT DEFAULT |
| Q-DEL-11 | The client owns the delivered source code and content. | ANSWERED — PROJECT DEFAULT |
| Q-DEL-12 | Demo data for branches, operators, Admin, customers and parcel scenarios is included. | ANSWERED — PROJECT DEFAULT |

---

## 3. Questions removed from scope

The following are no longer tracked as questions because the simplified scope excludes them:

- Pickup scheduling, sender pickup and branch collection.
- Rider assignment, rider app, live GPS tracking and route optimisation.
- Map-provider selection and branch map integration.
- Hub/multi-stop transit, parcel redirection and multi-piece shipments.
- Barcode hardware, label printing and scanning hardware.
- Bulk/spreadsheet booking and third-party courier/e-commerce integrations.
- Automated refunds, invoicing, accounting ledgers and financial forecasting.
- Support ticket system, SMS/email parcel notifications and advanced analytics.
- Multi-currency, multi-language launch, data migration and lost/damaged claims workflow.
- Advanced permission tiers, maker-checker approval, MFA and role switching.
- Branch working-hours, holiday, capacity and service-radius engines.
- Public API for third parties.

If the client later requests any of these, it is a written change request, not a Phase 1 default.

---

## 4. Decision log

| Question ID | Decision | Decided by | Date | Notes |
| --- | --- | --- | --- | --- |
| All §2 items | The client’s **Simple Open Questions Answers** were received and applied as project defaults across scope, pricing, workflow, payments, COD, cancellation, accounts, branches, tracking, privacy and delivery. | Client | December 2026 | Detailed decisions are in §2. Exact per-item response dates were not supplied. The eight `Q-CONF-*` items in §1 remain open. |

When a `Q-CONF-*` item is decided, record it here and update the affected rule in `docs/business-rules.md` and scope in `docs/project-scope.md`.

---

## 5. Review note

The project defaults in §2 are sufficient to design the simplified application. The eight `Q-CONF-*` items should be resolved before the corresponding production configuration, launch or financial policy is finalised. No new feature should be added to fill an unanswered item.

*End of open questions.*