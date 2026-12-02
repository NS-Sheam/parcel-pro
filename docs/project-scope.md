# ParcelPro — Project Scope and Delivery Foundation

| Item | Value |
| --- | --- |
| Document | Project scope, technical foundation and delivery plan |
| Project | ParcelPro — simple branch-based courier management |
| Client | Bangla Express Courier Ltd. (fictional, training project) |
| Source of truth | *ParcelPro Client Project Brief*, v1.0, plus the client’s **Simple Open Questions Answers** |
| Status | **Phase 1 foundation in progress** |
| Phase | Architecture & API design complete; backend foundation and frontend `shadcn/ui` landing shell implemented |
| Companion documents | `docs/requirements.md`, `docs/business-rules.md`, `docs/open-questions.md`, `docs/database-design.md`, `docs/erd.md`, `docs/backend-architecture.md`, `docs/api-design.md`, `docs/api-endpoints.md` |

> This document defines what Phase 1 will and will not deliver. It separates **fixed constraints** (the mandated stack), **confirmed scope**, **project defaults**, and the **eight remaining client-confirmation items**. Nothing here authorises implementation of an undefined business rule.

---

## 1. Purpose

The client asked for a short plan before development starts, covering understanding, questions, screens, technical approach, database structure, parcel flow, security, milestones, risks and assumptions. This document provides the scope and delivery half of that plan.

**This phase does not include application code, dependency installation or database schema implementation.** Its output is an approved foundation for the next phase.

---

## 2. Project summary

ParcelPro replaces manual registers and spreadsheets with a responsive web platform for branch-to-branch courier operations. It covers public tracking and fee calculation, customer self-service booking and prepaid payment, branch operator parcel handling, COD collection, and Admin oversight of branches, staff, parcels and money.

The workflow is deliberately simple:

- Customer books one parcel online.
- Sender brings the parcel to the selected origin branch.
- Origin branch receives and dispatches it directly to the destination branch.
- Destination branch delivers it to the receiver’s address.
- Prepaid is paid online; COD is collected in full at delivery.
- Three failed delivery attempts result in return to sender.

No pickup, rider app, GPS, route optimisation, hub transit, map, barcode hardware or branch collection is included.

---

## 3. Scope principles

1. **Keep it simple.** The brief is the baseline; the simplified answers remove enterprise logistics features.
2. **Must before optional.** All business features are Must; `ADM-10` CSV export has been excluded by client decision, leaving only accessibility good practice (`NFR-USA-03`) as Should.
3. **No invented business policy.** The eight `Q-CONF-*` items stay configurable or unlaunched until answered.
4. **Security and privacy are launch requirements.** They are not hardening tasks for later.
5. **Branch isolation is architectural.** It is enforced by a central server-side scope guard, not by hiding buttons.
6. **Money and history are append-only.** Financial facts and parcel movements are corrected by new records, never silent edits.
7. **External dependencies are explicit.** Gateway, email, domain and hosting accounts are client-supplied or client-approved.
8. **Build vertical slices.** Each milestone produces a demonstrable, tested flow.

---

## 4. In scope — Phase 1

| Area | Included capability | Requirement IDs |
| --- | --- | --- |
| **Public website** | Landing page with coverage, active branches and support contact; fee calculator; public Tracking ID search and timeline; password recovery. | PUB-01, PUB-03, PUB-04, PUB-05 |
| **Identity** | Customer email/password signup and login; optional Google login when credentials are available; profile management; no public staff signup. | AUTH-01–AUTH-08 |
| **Access control** | Customer, Operator and Admin roles; role-based pages and API; immediate suspension; object-level ownership; branch isolation; last-active-Admin protection. | AUTH-06–AUTH-08, ADM-03, ADM-04 |
| **Customer** | Book one parcel at a time; cost preview; own parcel list, search, filter and timeline; pay online and resume; cancel while `BOOKED`; payment history. | CUS-01–CUS-06 |
| **Operator** | Branch dashboard; branch-scoped parcel lists including incoming; receive at origin; verify weight; dispatch; receive incoming; out for delivery; deliver; record failure and retry; record COD; return to sender. | OPS-01–OPS-10 |
| **Admin** | Dashboard; branch management; operator and user management; all-parcel oversight and cancellation; payment and COD monitoring; manual refunds and corrections; pricing; audit history. | ADM-01–ADM-09 |
| **Payments** | SSLCommerz prepaid checkout; booking first; retry; server-verified payment; tamper/replay resistance; no double charge; payment visibility; 24-hour unpaid expiry; manual refunds; late-payment flag. | PAY-01–PAY-10 |
| **COD** | Customer-entered COD amount; full collection required at delivery; simple handover/reconciliation records; audited Admin corrections; manual sender payout outside the app. | PAY-07, OPS-07, ADM-06, ADM-07 |
| **Tracking and audit** | Public timeline with privacy projection; immutable movement history; internal auditable history. | TRK-01–TRK-05 |
| **Non-functional** | Security, privacy, usability, performance, reliability, traceability, growth, English launch, online hosting and backups. | All Must NFRs in `docs/requirements.md` §5 |
| **Delivery** | Deployed application; demo data; source with setup instructions; Admin/operator guide; test evidence; walkthrough. | Brief §15 |

### 4.1 In-scope business rules

- Pricing per `docs/business-rules.md` §2, using origin/destination branch districts and declared weight.
- Prepaid and COD rules per the simplified answers.
- Cancellation rules: customer while `BOOKED`; Admin any non-terminal parcel with a reason.
- Account and branch access rules; one branch per operator; immediate suspension.
- Three delivery attempts, then return to sender.
- Public privacy rules; random Tracking ID; no indexing; basic rate limiting.
- Immutable movement history with actor attribution.
- Gateway-confirmed payment and tamper resistance.
- Simple COD collection and reconciliation records.
- Manual refunds recorded and audited.

---

## 5. Optional scope

| Item | Condition for inclusion | If deferred |
| --- | --- | --- |
| **NFR-USA-03** Accessibility good practice | No formal standard was requested. | Apply good-practice accessibility without certification. |

*(Note: `ADM-10` simple CSV export was explicitly excluded by client decision.)*

No optional item may delay a Must item without a written scope decision.

---

## 6. Out of scope — Phase 1

- Native mobile applications.
- SMS and email parcel-status notifications.
- Photo, signature or OTP proof of delivery; receiver name plus confirmation is sufficient.
- Rider applications, rider assignment, live GPS tracking and route optimisation.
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

If the client later requests any of these, it is a written change request, not a Phase 1 default.

---

## 7. Technical scope and proposed architecture

The technology stack is fixed by the client. The integration patterns below are **PROPOSED** and require approval; they are not business decisions.

### 7.1 Mandated stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Better Auth |
| Backend | Node.js, Express.js, TypeScript |
| Database | MongoDB with Mongoose |
| Payments | SSLCommerz (sandbox, then live) |
| API style | REST |
| Access model | Role-based access control with branch-level data isolation |
| Client | Responsive web application |

### 7.2 System shape

```mermaid
flowchart LR
    U[Customer / Visitor] --> W[Next.js App Router]
    O[Branch Operator] --> W
    A[Admin] --> W
    W -->|Better Auth session / token| API[Express REST API /api/v1]
    API --> DB[(MongoDB)]
    API -->|initiate + validate| SSL[SSLCommerz]
    SSL -->|callback / IPN| API
    W -->|public pages, tracking, calculator| API
```

Proposed boundaries:

- **Next.js** owns rendering, routing, forms and the user experience. It does not own business authorization decisions.
- **Express API** owns validation, authorization, business rules, state transitions and payment verification.
- **MongoDB** is the source of truth for users, branches, parcels, events, payments, COD and audit records.
- **SSLCommerz** is the payment processor; the platform never treats a browser redirect as proof of payment.

### 7.3 Authentication and authorization

1. Better Auth handles customer signup/login, optional Google OAuth, sessions and password reset.
2. Public registration always creates a `CUSTOMER`; role, status and branch are never accepted from public input.
3. The frontend obtains an authenticated session and calls the Express API.
4. Express verifies the credential and loads the **current** user record: role, account status and branch.
5. Every protected route declares allowed roles; every object route additionally checks ownership or branch scope.
6. Suspension or deactivation is checked on each request, or sessions are revoked immediately.
7. Admin-provisioned staff accounts are created through a protected server flow, never through the public auth endpoint.
8. The system prevents disabling the last active Admin.

### 7.4 Branch isolation

- A reusable server-side scope guard derives the operator’s branch from the current user record.
- Operator parcel queries are constrained to parcels where the operator’s branch is origin, destination or current custody.
- Every status transition checks both the branch and the allowed state transition.
- A request for an out-of-scope parcel returns a non-enumerating “not found or not permitted” response.
- Admin access is unscoped but audited.
- Tests cover every endpoint, not just the UI.

### 7.5 API conventions

| Concern | Proposed convention |
| --- | --- |
| Base path | `/api/v1` |
| Format | JSON request/response; UTF-8. |
| Validation | Schema validation at the boundary; reject unknown privileged fields. |
| Errors | Stable error code, human-readable message, request ID; no stack traces in production. |
| Pagination | Page- or cursor-based with a documented maximum page size. |
| Filtering | Allow-listed fields only; escaped search terms. |
| Idempotency | Idempotency key for booking and payment initiation; replay-safe callbacks. |
| Auth | Server-side role and object checks on every protected route. |
| Rate limits | Login, password reset, public tracking and payment callbacks. |
| Documentation | OpenAPI or equivalent contract agreed before frontend integration. |

### 7.6 Payment integration

1. Customer confirms a prepaid booking; the server creates the booking and a payment attempt.
2. The server initiates SSLCommerz with a unique transaction reference and the exact amount.
3. The customer completes payment on the gateway.
4. The gateway returns via success/fail/cancel and/or IPN.
5. The server validates the result **server-to-server**, checks reference, amount and currency, and applies an idempotent state change.
6. A repeated or altered notification cannot create a second payment or downgrade a successful one.
7. A prepaid parcel cannot be dispatched until payment is confirmed.
8. Manual refunds and late-payment reconciliation are recorded by Admin.
9. Gateway settlement is reconciled manually by the client.

### 7.7 Data architecture principles

- Separate **parcel**, **parcel event**, **payment attempt**, **COD record**, **manual refund** and **audit log** concerns.
- Store origin, destination and current custody branch explicitly.
- Keep movement history append-only; expose a safe public projection.
- Store money in integer minor units or a decimal-safe representation; snapshot the delivery charge per parcel.
- Use unique constraints for Tracking IDs, branch codes, payment references and idempotency keys.
- Use transactions where atomicity is required, or a compensating design if the deployment cannot support them.
- Index for the real query paths: customer + date, branch + status + date, payment status + date, tracking ID.
- Never hard-delete operational or financial records; use terminal states and retention rules.
- The finalized collection design and relationships are in `docs/database-design.md` and `docs/erd.md`.

### 7.8 Environments and operations

| Environment | Purpose | Data |
| --- | --- | --- |
| Development | Local development and gateway sandbox. | Synthetic data only. |
| Production | Live business. | Real data; live gateway credentials; restricted access. |

- Separate development and production environments are required.
- Secrets live in environment variables or a secret manager, never in source control.
- HTTPS is mandatory; database access is private and least-privilege.
- Backups are scheduled, monitored and restore-tested.
- Structured logs exclude PII and secrets; errors are traceable by request ID.
- Basic monitoring covers uptime, errors, latency and failed payment callbacks.

---

## 8. Current repository baseline

The workspace contains a starter scaffold. It is **not** a validated foundation and must not be treated as approved architecture.

### 8.1 What exists

| Area | Current state | Assessment |
| --- | --- | --- |
| `api/` foundation | Express 5 + TypeScript + Mongoose foundation: fail-fast TypeScript `env.ts` (no Zod), `db.ts` (`connectDB`/`disconnectDB`/`getDatabaseStatus`), `helmet`, allow-listed `cors`, `requestId`, `validateRequest`, `catchAsync`, `sendResponse`, `notFoundHandler`, `globalErrorHandler`, `GET /`, and `GET /api/v1/health`. | **Completed foundation baseline.** Ready for authentication and domain modules. |
| Branch module (`api/src/modules/branch/`) | Prototype `GET /api/v1/branches`, `POST /api/v1/branches`, `GET /api/v1/branches/:id` (`branchCode`, `name`, `address`, `district`, `area`, `phone`, timestamps). | Prototype only; still needs `isActive` status, auth/role guards, input validation, pagination, and `201` / conflict handling in the Branch phase. |
| `api/.env` & `.env.example` | `api/.env.example` added; root `.gitignore` ignores `.env`. Existing `api/.env` still holds development `DATABASE_URL` credentials. | **Security action:** Rotate the database credential before production/shared handover. |
| Tests | None configured yet. | Test harness pending. |
| `web/` | Next.js 16 App Router (React 19, Tailwind CSS v4) with `shadcn/ui` (`base-nova`, `button`, `input`, `badge`, `card`, `lucide-react`) initialized and a responsive public landing page (`Navbar`, `HeroSection` with Tracking ID search input, static sections, `Footer`). | **Landing shell implemented.** Better Auth, API client, fee calculator, live tracking page, and role dashboards pending. |
| Documentation | Scope, requirements, business rules, DB design, ERD, backend architecture, API standards, and endpoint reference in `docs/`. | Complete planning & contract baseline. |
| CI/CD, deployment | None configured. | No repeatable build or release process yet. |

### 8.2 Required remediation before feature development

1. **Rotate the exposed database credential immediately** and confirm whether it grants access to any shared environment.
2. Add repository-level `.gitignore` rules for `.env`, build output, logs and local data.
3. Choose and document the repository layout: a monorepo with `api/` and `web/`, or two repositories with a shared contract.
4. Replace the branch module’s prototype patterns: validate input, allow-list writable fields, return correct status codes, handle duplicate-key conflicts, paginate and search.
5. Add the security baseline before features: environment validation, CORS allow-list, security headers, rate limiting, structured error handling, authentication and role middleware.
6. Establish the test harness and CI pipeline: type-check, lint, unit/integration tests, secret scan and build.
7. Create the approved conceptual ERD, state machine and API contract before implementing parcel or payment modules.
8. Decide how Better Auth and the Express API share user identity, and prove it with a thin authentication spike.

**Do not extend the current branch module’s security or validation patterns into new features.** It is a prototype, not a template.

---

## 9. Delivery approach and milestones

Dates are deliberately absent because the client has not provided a timeline or budget (`Q-CONF-07`). The sequence below is proposed; each milestone ends with a demonstrable outcome and an explicit exit criterion.

### 9.1 Phase 0 — Discovery and approval (current)

**Outcome:** agreed requirements, rules, scope and questions.

**Exit criteria:**

- This document set reviewed with the client.
- The eight `Q-CONF-*` items answered or explicitly accepted as risks.
- Must scope and the parcel state machine approved.
- Conceptual ERD and API contract approved.
- Timeline, budget and credentials agreed.

### 9.2 Phase 1 — Foundation and security *(In Progress)*

**Outcome:** a secure, testable skeleton with no business features.

**Work:**

- [x] Express backend foundation (`env`, `db`, `helmet`, `cors` allow-list, `requestId`, `notFoundHandler`, `globalErrorHandler`, `catchAsync`, `/api/v1/health`).
- [x] Approved ERD (`docs/erd.md`), database design (`docs/database-design.md`), and API contract (`docs/api-design.md`, `docs/api-endpoints.md`).
- [x] Frontend `shadcn/ui` initialization and public landing shell (`web/`).
- [ ] Better Auth integration in Next.js (`web/`) and Express live session/status verification middleware.
- [ ] Role model, branch-scope guard, rate limiting, and last-active-Admin protection.
- [ ] Test harness and CI pipeline.

**Exit criteria:** authenticated “who am I” flow works end-to-end; unauthorized and cross-role requests are rejected; CI is green; secrets are not in source.

### 9.3 Phase 2 — Identity and administration

**Outcome:** Admin can manage branches, operators and users; customers can register and manage profiles.

**Work:**

- Customer signup/login, optional Google login, password recovery, profile.
- Admin branch create/update/deactivate with the no-parcels-in-custody guard.
- Operator provisioning, branch assignment, suspension/deactivation/reactivation.
- User search/filter/status management.
- Immediate revocation behaviour and audit logging.
- Public active-branch list and support contact.

**Exit criteria:** role matrix tests pass; a suspended user is blocked mid-session; only active branches can be assigned or booked; the last active Admin cannot be disabled.

### 9.4 Phase 3 — Pricing, booking and customer parcel views

**Outcome:** a customer can calculate a fee, book a prepaid or COD parcel, see it in “My parcels”, view payment history and cancel while `BOOKED`.

**Work:**

- Pricing configuration and shared calculation engine.
- Booking form, validation, tracking ID generation and idempotency.
- Customer parcel list/search/filter and timeline.
- Customer cancellation.
- Booking confirmation and delivery-charge snapshot.

**Exit criteria:** quoted price equals booked price; duplicate submit does not create two parcels; customer isolation tests pass; cancellation is limited to `BOOKED`.

### 9.5 Phase 4 — Prepaid payments, refunds and COD foundation

**Outcome:** prepaid payment works in sandbox, retries are safe, manual refunds are recorded, and COD collection is guarded.

**Work:**

- Payment-attempt model and SSLCommerz initiation.
- Success/fail/cancel/IPN handling with server-side validation and idempotency.
- Payment retry, 24-hour unpaid expiry and late-payment flag.
- Payment history and Admin payment view.
- Manual refund recording.
- COD collection record, full-payment delivery guard and simple handover/reconciliation status.

**Exit criteria:** altered or replayed callbacks are rejected; duplicate payment is prevented; prepaid dispatch is blocked until payment is confirmed; COD delivery cannot complete below the full amount; every attempt is visible to Admin.

### 9.6 Phase 5 — Branch operations and tracking

**Outcome:** a parcel can move through the full journey with correct branch-scoped actions and an immutable public timeline.

**Work:**

- Operator dashboard and branch queues.
- Receive at origin, weight verification, dispatch, receive at destination, out for delivery, deliver, fail, retry.
- Same-branch path.
- Three-attempt limit and `RETURN_TO_SENDER`.
- Public tracking projection and privacy tests.
- Movement history and audit records.

**Exit criteria:** every transition is actor- and branch-checked; cross-branch attempts fail; public tracking exposes only allowed fields; terminal states are immutable.

### 9.7 Phase 6 — Admin visibility, hardening and performance

**Outcome:** management can see correct totals, and the system meets its quality gates.

**Work:**

- Admin dashboard metrics and definitions.
- Payment/COD monitoring and simple reconciliation views.
- Audit review.
- Security testing: IDOR, privilege escalation, injection, rate limits, session revocation.
- Performance and concurrency testing.
- Backup/restore drill and monitoring.

**Exit criteria:** dashboard totals reconcile to known fixtures; security and concurrency tests pass; performance target is measured; backup restore is demonstrated.

### 9.8 Phase 7 — UAT, deployment and handover

**Outcome:** the client can operate the system without developer intervention.

**Work:**

- Demo data for branches, operators, Admin, customers and parcel scenarios.
- Client UAT against the acceptance scenarios.
- Production deployment, domain, HTTPS and live/sandbox gateway cutover.
- Admin and operator guides.
- Walkthrough session and handover.
- Defect triage and launch sign-off.

**Exit criteria:** all acceptance criteria pass; guides are used successfully; production smoke test passes from Bangladesh; support and incident contacts are agreed.

---

## 10. Deliverables

| Deliverable | Source | Notes |
| --- | --- | --- |
| Requirements, business rules, open questions and scope documents | This phase | The four documents in `docs/`. |
| Approved database design and ERD | This phase | `docs/database-design.md` and `docs/erd.md`; collection fields, constraints, indexes, relationships and retention considerations. |
| Approved parcel state machine | Phase 1 | States, transitions, actors, guards and terminal rules. |
| Approved API contract | Phase 1 | Endpoint map, request/response schemas, errors, pagination, auth. |
| Working deployed web application | Brief §15 | Covers all Must items. |
| Demo data | Brief §15 | Branches, operators, an Admin and customers; prepaid, COD, failure, retry and return scenarios. |
| Source code with setup instructions | Brief §15 | Clean-checkout runbook; no secrets. |
| Admin and operator guide | Brief §15 | Short, task-oriented, in English. |
| Test evidence | Brief §15 | Main flows, security rules, concurrency and payment negative tests. |
| Client walkthrough | Brief §15 | Before go-live. |
| Operational runbook | Proposed | Deployment, backup/restore, monitoring, incident contacts. |
| UAT report and sign-off | Proposed | Defects, resolutions and accepted risks. |

---

## 11. Acceptance criteria and quality gates

### 11.1 Client acceptance scenarios

| ID | Acceptance scenario |
| --- | --- |
| **AC-01** | A new customer registers, books both a prepaid and a COD parcel, and the prepaid payment completes through the SSLCommerz sandbox. |
| **AC-02** | The parcel moves through every stage of the journey, handled by operators at the correct branches. |
| **AC-03** | A COD parcel is delivered with the full cash amount recorded; a failed delivery is recorded and retried; a third failure produces `RETURN_TO_SENDER`. |
| **AC-04** | A visitor tracks the parcel publicly and sees no private information. |
| **AC-05** | An operator cannot see or change another branch’s parcels, and a customer cannot reach staff or admin pages. |
| **AC-06** | A suspended user is blocked immediately, even if already logged in. |
| **AC-07** | Admin sees correct parcel, prepaid and COD totals, all parcels and all payment attempts. |
| **AC-08** | The system is live online and works on a mobile phone. |
| **AC-09** | The client can demonstrate the complete flow without developer intervention. |

### 11.2 Quality gates

| Gate | Evidence | Blocking? |
| --- | --- | --- |
| Must requirements complete | Requirement traceability matrix with status. | Yes |
| Security negative tests | IDOR, cross-branch, privilege escalation, suspended session, public privacy. | Yes |
| Payment negative tests | Altered amount, replayed callback, failed/cancelled payment, retry, duplicate success, late success. | Yes |
| Concurrency tests | Double booking, double payment, simultaneous transition. | Yes |
| State-machine tests | Every allowed transition and every disallowed transition. | Yes |
| COD guard tests | Delivery blocked below full amount; collection visible to Admin. | Yes |
| Performance test | Public tracking and calculator measured against the agreed profile. | Yes |
| Backup restore | Restore demonstrated, not just scheduled. | Yes |
| Secret scan | No credentials in source, client bundle or logs. | Yes |
| UAT | Client completes the acceptance scenarios. | Yes |
| Documentation | Setup, Admin guide, operator guide, runbook. | Yes |

---

## 12. Assumptions, dependencies and client responsibilities

### 12.1 Assumptions

- The brief plus the simplified answers are the business baseline.
- English is the launch language; BDT is the only currency.
- The client provides or approves the gateway, optional Google OAuth, email, domain, hosting and database accounts.
- The client supplies branch data, pricing, operational policies and demo scenarios.
- The client makes the eight confirmation decisions before the related production configuration or launch step.
- No data migration is included.
- No pickup, rider, GPS, map, barcode, hub transit or branch collection is included.
- Lost/damaged claims are manual outside the application.
- Sender payout is manual outside the application.
- The current scaffold is a prototype and will be refactored, not extended as-is.

### 12.2 Client responsibilities

| Item | Needed by | Why |
| --- | --- | --- |
| Answer `Q-CONF-01`–`Q-CONF-08` | Before the related config or launch step | Avoid rework and invented rules. |
| Approve scope and state machine | Before Phase 1 build | Prevents moving targets. |
| SSLCommerz sandbox/live account and credentials | Before Phase 4 | Payment cannot be built otherwise. |
| Optional Google OAuth app | Before Phase 2 | Conditional Google login. |
| Transactional email provider/domain | Before Phase 2 | Password recovery is Must. |
| Domain, hosting and database environment | Before production deployment | Deployment and UAT. |
| Real branch, pricing, VAT/fee and content data (`Q-CONF-01`, `Q-CONF-02`, `Q-CONF-05`) | Before booking build | Seed and demo data. |
| Refund, COD, cancellation and privacy policies (`Q-CONF-03`, `Q-CONF-04`, `Q-CONF-08`) | Before the relevant module | Financial and legal correctness. |
| UAT participants and sign-off authority | Before Phase 7 | Acceptance. |

### 12.3 Delivery-team responsibilities

- Produce the approved ERD, state machine, API contract and milestone plan.
- Enforce security, privacy and branch isolation on the server.
- Provide test evidence and setup documentation.
- Flag any undefined business rule rather than inventing one.
- Maintain the decision log and change-control record.
- Hand over source, guides, demo data and a working deployment.

---

## 13. Risk register

| ID | Risk | Likelihood | Impact | Mitigation | Owner |
| --- | --- | --- | --- | --- | --- |
| **R-01** | The eight confirmation items remain unanswered, causing rework. | High | High | Review them early; block affected configuration; record accepted risks. | Joint |
| **R-02** | COD product money has no clear payout or cash-handling policy. | High | High | Decide `Q-CONF-03` before COD build; keep payout manual and documented. | Client |
| **R-03** | Refund policy is undefined. | High | High | Define `Q-CONF-04` before paid cancellations; record manual refunds. | Client |
| **R-04** | Payment callback manipulation or replay causes free parcels. | Medium | High | Server-to-server validation, idempotency, amount/currency checks, negative tests. | Delivery |
| **R-05** | Branch isolation is bypassed through a missed query filter. | Medium | High | Central scope guard, deny-by-default, endpoint-by-endpoint negative tests. | Delivery |
| **R-06** | Suspended users keep access through a valid session. | Medium | High | Per-request status check or immediate session revocation; test mid-session. | Delivery |
| **R-07** | Verified weight differs from declared weight after prepaid payment. | High | Medium | Resolve price difference before dispatch (`Q-CONF-01`); store both weights and an audit trail. | Joint |
| **R-08** | Scope creep from pickup, returns, notifications, map or claims. | High | Medium | Written change control; explicit out-of-scope list. | Joint |
| **R-09** | External credentials, domain or accounts arrive late. | Medium | High | Dependency checklist with owners and dates (`Q-CONF-06`). | Client |
| **R-10** | Timeline or budget is insufficient for the Must scope. | Medium | High | Agree dates/budget early (`Q-CONF-07`); reduce scope explicitly if needed. | Joint |
| **R-11** | Current scaffold’s insecure patterns leak into new modules. | High | High | Refactor before features; rotate exposed credentials; security baseline in Phase 1. | Delivery |
| **R-12** | COD insider fraud: operator records less cash than collected. | Medium | High | Full-amount delivery guard, collected-vs-expected records, audit and Admin review. | Delivery |
| **R-13** | Duplicate parcels or payments under concurrency. | Medium | High | Unique constraints, idempotency keys, concurrency tests. | Delivery |
| **R-14** | Backups exist but cannot be restored. | Medium | High | Restore drill as a launch gate. | Joint |
| **R-15** | Privacy/legal pages and retention rules are missing at launch. | Medium | High | Assign legal ownership; include policy pages and retention decisions (`Q-CONF-08`). | Client |
| **R-16** | No parcel notifications means the “fewer calls” goal fails. | Medium | Medium | Make tracking fast, discoverable and shareable; measure calls. | Joint |
| **R-17** | Staff adoption is low because the workflow is unfamiliar. | Medium | Medium | Involve operators in UAT; simple UI; task-based guide. | Joint |

---

## 14. Governance and change control

### 14.1 Decision log

Every client decision is recorded with the question ID, decision, decision-maker, date and effective phase. The decision log lives in `docs/open-questions.md` §4. A decision is not “approved” until it is written there and reflected in the affected rule.

### 14.2 Change control

| Change type | Process |
| --- | --- |
| Answer a `Q-CONF-*` item | Record in the decision log; update rules, requirements and scope. |
| Add a Must feature | Written change request; estimate; timeline/budget impact; client approval. |
| Move a Must to optional | Written client approval; recorded as an accepted scope reduction. |
| Change a confirmed or default rule | State old rule, new rule, effective date and historical treatment. |
| Technical implementation detail | Delivery team decides, provided it does not change a business rule or cost. |

### 14.3 Review cadence

- One requirements and decisions review before Phase 1 build.
- A short demo at the end of each milestone.
- A written decision log updated after every review.
- UAT before production cutover.

The client has stated it will respond to questions within two working days. This is a project dependency.

---

## 15. Success measurement

| Goal | Proposed metric | Baseline needed | Data source |
| --- | --- | --- | --- |
| 60% fewer status calls | Count of status-enquiry calls per 100 parcels, before vs after. | Current call volume. | Client’s phone records or a simple call log. |
| 40% online bookings | Online bookings ÷ total bookings, by month. | Current online share (assumed 0%). | Platform booking records. |
| Accurate COD accounting | COD expected vs collected vs remitted, reviewed daily. | Current discrepancy rate. | COD records and Admin review. |
| Live management visibility | Dashboard available with fresh data and agreed definitions. | None. | Admin dashboard. |
| Transparent tracking | Tracking lookups per parcel and repeat-call reduction. | Current call reasons. | Tracking logs and call logs. |

The client must approve the measurement method and provide the baseline.

---

## 16. Definition of ready to start development

Development should not start until:

- [ ] This document set is reviewed with the client.
- [ ] The eight `Q-CONF-*` items are answered or explicitly accepted as launch risks.
- [ ] The Must scope is signed off.
- [ ] The parcel state machine is approved.
- [ ] The conceptual ERD and data-retention approach are approved.
- [ ] The API contract and authentication pattern are approved.
- [ ] Branch, pricing, COD, refund and privacy policies are recorded.
- [ ] Credentials and external accounts have named owners and target dates.
- [ ] Timeline, budget and acceptance process are agreed.
- [ ] The existing database credential has been rotated and the repository secured.
- [ ] The test and deployment strategy is agreed.

---

## 17. Approval

| Role | Name | Decision | Date |
| --- | --- | --- | --- |
| Managing Director (project owner) |  |  |  |
| Operations Manager (day-to-day) |  |  |  |
| Technical lead (delivery) |  |  |  |

**Scope baseline:** this document, together with `docs/requirements.md` and `docs/business-rules.md`, becomes the approved baseline only when signed above and when the eight `Q-CONF-*` decisions are recorded in `docs/open-questions.md`.

---

*End of project scope.*
