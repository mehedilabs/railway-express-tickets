# 01 — Product Discovery: Railway Ticket Booking System

| Field | Value |
| --- | --- |
| Document | Product Discovery |
| Project | Railway Ticket Booking System |
| Stage | 01 — Discovery (pre-architecture, pre-technology) |
| Status | Draft — awaiting stakeholder review |
| Audience | Product owner, stakeholders, engineering leads |
| Supersedes | — |
| Last updated | 2026-11-29 |

> This document deliberately contains **no technology choices, no architecture, and no implementation detail**. It defines *what* the product is for and *what is still unknown*, so that architecture and delivery decisions rest on agreed facts rather than guesses.

---

## 0. How to read this document

Every material statement is tagged so that speculation is never mistaken for a decision.

| Tag | Meaning |
| --- | --- |
| ✅ **Fact** | Confirmed by the project brief or the repository itself. Safe to build on. |
| 🟡 **Assumption** | A working belief needed to make progress. **Must be confirmed or corrected** before it hardens into architecture. |
| ❓ **Open question** | A decision that is genuinely missing. Must be answered by the named owner; some block architecture. |

**Rules of this document**

1. An assumption is not a requirement. If an assumption is wrong, dependent plans change.
2. A question marked **Blocking = Yes** must be resolved before architecture or technology selection begins.
3. Nothing here invents a railway integration, a partner, a payment provider, or an operational capability. Where such a thing would be needed, it appears as an open question instead.

---

## 1. Confirmed facts

These are the only statements currently established. Everything else in this document is proposed.

| ID | Fact | Source |
| --- | --- | --- |
| F-01 | The project is a **Railway Ticket Booking System**. | Project brief |
| F-02 | It is intended as a **serious full-stack software engineering project**, not a throwaway demo. | Project brief |
| F-03 | Work proceeds in **stages**, and future stages must not be implemented prematurely. | `AGENTS.md` |
| F-04 | The repository currently contains **no application code, no stack selection, and no architecture**. Only project rules and this document exist. | Repository inspection |
| F-05 | **Product discovery precedes technology selection.** | Project brief |

**Explicit non-facts.** It is *not* yet established that the system will:

- connect to any real railway operator, reservation system, or inventory source;
- process real payments;
- serve real passengers in production;
- support any specific country, operator, currency, or language;
- include mobile apps, admin tooling, or analytics beyond what is described below.

---

## 2. Product vision and objectives

### 2.1 Vision statement (draft 🟡)

> **Enable a passenger to find a suitable train journey and secure a confirmed, trustworthy ticket in a few clear steps — while giving the operator a reliable, auditable view of every seat sold.**

This is a *draft* vision. It is intentionally operator-neutral and integration-neutral. It will be revised once the business model question (**Q-01**) is answered.

### 2.2 Product objectives (proposed 🟡)

| ID | Objective | Proposed success signal | Status |
| --- | --- | --- | --- |
| O-01 | Make journey search fast and understandable. | A first-time user can find a relevant journey without instructions. | 🟡 Proposed |
| O-02 | Make booking reliable: no double-sold seats, no lost bookings. | Zero confirmed double-bookings; every paid booking is retrievable. | 🟡 Proposed |
| O-03 | Make fares and rules transparent before payment. | Total price, cancellation terms, and restrictions shown before commitment. | 🟡 Proposed |
| O-04 | Make post-booking changes self-service where rules allow. | Users can view/cancel eligible bookings without contacting support. | 🟡 Proposed |
| O-05 | Give operators accurate inventory and sales visibility. | Inventory reflects every sale/cancellation consistently. | 🟡 Proposed |
| O-06 | Be demonstrably correct and testable. | Critical journeys covered by automated tests; failures are observable. | 🟡 Proposed |

> **Note:** These objectives describe *qualities of the product*, not metrics with targets. Quantitative targets (conversion, latency, uptime) are open — see **Q-18**.

---

## 3. Problem statement and proposed solution

### 3.1 Problem statement (draft 🟡)

Booking a train ticket is deceptively complex. Behind a simple "search → select → pay" flow sit hard problems:

- **Inventory is finite and contested.** A seat can be sold once. Concurrent buyers, holds, cancellations, and waitlists all compete for the same unit of inventory.
- **Fares are not a single number.** Price can depend on class, time, demand, passenger category, and booking window — and the rules change the price *after* the user has committed attention.
- **Commitment is irreversible in practice.** Money moves, a ticket is issued, and later changes or refunds must respect policy, not convenience.
- **Trust is fragile.** A lost booking, a double charge, or an unclear refund erodes confidence permanently.

Most naive implementations model "a booking" as a row insert. The real difficulty is **consistency under concurrency, clarity of rules, and safe handling of money and identity**.

### 3.2 Proposed solution (conceptual 🟡)

A full-stack web product with three conceptual surfaces:

1. **Passenger surface** — search journeys, compare options, select seats/class, enter passenger details, pay, and receive a booking confirmation that can be retrieved later.
2. **Booking management surface** — view, and where policy allows, cancel or change an existing booking; see refund status.
3. **Operator/administration surface** — define trains, routes, schedules, fares, and seat inventory; observe bookings and resolve exceptions.

The system's **source of truth for inventory** and its **relationship to real railway operations** are *not yet decided* and are the single most consequential open questions (**Q-01**, **Q-02**).

### 3.3 Value proposition by audience (draft 🟡)

| Audience | Value if the product works |
| --- | --- |
| Passenger | A clear, fast, trustworthy way to secure a seat and manage it afterwards. |
| Operator | Accurate, auditable inventory and sales records without manual reconciliation. |
| Support staff | A single view of a booking's full lifecycle to resolve issues quickly. |
| Business owner | A defensible, extensible platform rather than a one-off script. |

---

## 4. Target users and stakeholders

### 4.1 Primary users (proposed 🟡)

| User | Description | Primary need |
| --- | --- | --- |
| **Individual passenger** | A person booking travel for themselves. | Find and book quickly; trust the confirmation. |
| **Group/family booker** | One person booking for several passengers on one journey. | Enter multiple passengers without error; one payment, one booking reference. |
| **Returning passenger** | A user with an account and booking history. | Retrieve, change, or cancel past/upcoming bookings. |

### 4.2 Secondary users (proposed 🟡)

| User | Description | Primary need |
| --- | --- | --- |
| **Operations administrator** | Maintains trains, routes, schedules, fares, and inventory. | Safe, auditable control of what is sellable. |
| **Customer support agent** | Handles booking, payment, and refund exceptions. | A complete, reliable view of any booking. |
| **Finance/accounting** | Reconciles payments, refunds, and revenue. | Accurate financial records and exportable reports. |

### 4.3 Non-user stakeholders (proposed 🟡)

| Stakeholder | Interest | Influence |
| --- | --- | --- |
| Product owner / business owner | Scope, priorities, business rules, success. | High — owns unresolved decisions. |
| Engineering team | Feasibility, quality, maintainability. | High. |
| Railway operator or data provider (if any) | Correct representation of schedules, inventory, fares. | High — **existence unconfirmed, see Q-01**. |
| Payment provider | Compliant, reliable payment handling. | Medium — **SSLCOMMERZ sandbox only (Q-11 resolved)**. |
| Regulators / compliance | Consumer protection, data protection, e-ticket rules. | Medium–High — **jurisdiction unknown, see Q-14**. |
| Security/audit reviewers | Protection of personal and payment data. | Medium. |

---

## 5. User roles and responsibilities

Roles below are **proposed**. The permission model is a design concern for the architecture stage; here it records *who is responsible for what*.

| Role | Responsibilities | Key permissions (proposed) | Notes |
| --- | --- | --- | --- |
| **Guest** | Search journeys and view fares. | Search, view availability/prices. | May or may not be able to book without an account — **Q-08**. |
| **Registered passenger** | Book, view, and manage own bookings. | Create booking, view own bookings, request eligible cancellation/change. | Identity verification approach is open — **Q-09**. |
| **Group booker** | Book on behalf of multiple passengers. | Same as passenger, scoped to the booking they created. | Relationship to "account holder" vs "traveller" is open — **Q-10**. |
| **Support agent** | Resolve booking/payment/refund exceptions. | View any booking, initiate permitted refunds/overrides (audited). | Override limits are policy — **Q-13**. |
| **Operations administrator** | Maintain catalogue and inventory. | Create/edit trains, routes, schedules, fares, seat maps; open/close sales. | Must not silently alter already-sold inventory. |
| **Finance user** | Reconcile money movement. | View/export transactions, refunds, reports. | Read-mostly; no booking mutation. |
| **System administrator** | Manage users, roles, configuration. | Role assignment, configuration, audit access. | Separation from operations admin is proposed. |
| **Auditor** (optional) | Review actions and records. | Read-only access to audit trails. | May be out of scope — **Q-20**. |

**Cross-cutting responsibility:** every role that can change money or inventory must produce an **audit record**. The audit model itself is an architecture concern.

---

## 6. Core user journeys

Journeys are described at the level of **intent and outcome**, not screens. Each lists the happy path plus the failure/alternate paths that the product must eventually handle. Screen-level design is out of scope for this stage.

### J-01 — Search and compare journeys

- **Actor:** Guest or passenger.
- **Goal:** See viable train options for an origin, destination, date, and party size.
- **Happy path:** Enter criteria → system returns matching journeys with departure/arrival, duration, class options, availability, and total price → user compares.
- **Alternate/failure paths:** No journeys found; invalid station/date; date in the past; ambiguous station names; partial results unavailable.
- **Open dependencies:** Which stations/routes exist (**Q-03**); whether fares include all fees upfront (**Q-12**).

### J-02 — Select a journey, class, and seats

- **Actor:** Passenger.
- **Goal:** Choose a specific journey and seat/class allocation.
- **Happy path:** Select journey → choose class → choose seats (or accept automatic allocation) → see itemised price.
- **Alternate/failure paths:** Seats taken between search and selection; class sold out; seat-map unavailable; party larger than remaining contiguous seats.
- **Open dependencies:** Is seat selection required or optional (**Q-04**)? How long is a selection held before payment (**Q-05 — resolved: 10 minutes**)?

### J-03 — Enter passenger details

- **Actor:** Passenger or group booker.
- **Goal:** Provide accurate traveller information for the booking.
- **Happy path:** Enter one or more passengers (name, age/category, contact, identity where required) → validation → proceed.
- **Alternate/failure paths:** Missing/invalid data; duplicate passenger; concession eligibility mismatch; identity requirement unmet.
- **Open dependencies:** Required fields and identity rules (**Q-09**); concession categories (**Q-15**).

### J-04 — Pay and receive confirmation

- **Actor:** Passenger.
- **Goal:** Pay the total and obtain a confirmed, retrievable ticket.
- **Happy path:** Review → pay → payment succeeds → booking confirmed → reference/ticket issued and delivered (on-screen and/or by chosen channel).
- **Alternate/failure paths:** Payment declined; payment times out; payment succeeds but confirmation fails (must not lose money or seat); duplicate submission; user abandons mid-payment.
- **Open dependencies:** Payment methods and provider (**Q-11 — resolved: SSLCOMMERZ sandbox**); ticket delivery channel (**Q-16**); what happens to a hold on payment failure (**Q-05 — resolved**).

### J-05 — View and manage an existing booking

- **Actor:** Registered passenger.
- **Goal:** Retrieve a booking and, if policy allows, change or cancel it.
- **Happy path:** Sign in or provide booking reference → view booking → request cancellation/change → see applicable charges → confirm → receive updated status and refund estimate.
- **Alternate/failure paths:** Booking not found; not the owner; cancellation window closed; partial cancellation of a multi-passenger booking; refund pending/failed.
- **Open dependencies:** Change vs cancel scope (**Q-06**); refund policy and timing (**Q-07**); guest booking retrieval (**Q-08**).

### J-06 — Resolve a payment or refund exception

- **Actor:** Support agent.
- **Goal:** Reconcile a booking whose money and ticket state disagree.
- **Happy path:** Locate booking by reference/email → inspect payment and booking events → take a permitted corrective action → record the action.
- **Alternate/failure paths:** Duplicate charge; paid-but-unconfirmed; refund stuck; chargeback.
- **Open dependencies:** Agent authority limits (**Q-13**); escalation path; financial reconciliation ownership.

### J-07 — Publish a schedule and fares

- **Actor:** Operations administrator.
- **Goal:** Make a journey sellable with correct inventory and pricing.
- **Happy path:** Define train/route/schedule → set classes, seat inventory, fares and rules → validate → publish.
- **Alternate/failure paths:** Overlapping schedule; inventory mismatch with seat map; fare rule conflict; publishing a change that affects existing bookings.
- **Open dependencies:** Whether the system owns inventory or mirrors an external source (**Q-02**); fare rule complexity (**Q-12**).

### J-08 — Monitor sales and inventory

- **Actor:** Operations administrator or finance.
- **Goal:** Understand what has sold and what remains.
- **Happy path:** View bookings, occupancy, and revenue for a journey/date → export if needed.
- **Alternate/failure paths:** Stale data; reconciliation mismatch; unauthorised access.
- **Open dependencies:** Reporting requirements (**Q-17**); data retention (**Q-14**).

### J-09 — Account lifecycle (proposed)

- **Actor:** Any user with an account.
- **Goal:** Register, sign in, recover access, and manage profile.
- **Happy path:** Register → verify → sign in → manage profile.
- **Alternate/failure paths:** Duplicate account; forgotten password; compromised account; account deletion request.
- **Open dependencies:** Whether accounts are required at all (**Q-08**); identity verification (**Q-09**); data deletion obligations (**Q-14**).

---

## 7. Product boundaries and assumptions

### 7.1 In scope — proposed, pending confirmation 🟡

| Area | Proposed scope |
| --- | --- |
| Journey search | Search by origin, destination, date, and party size; compare options. |
| Booking | Select journey/class/seat, capture passengers, confirm and issue a booking. |
| Payment | Collect payment for a booking (mechanism undecided). |
| Booking management | Retrieve bookings; cancel/change where policy allows; show refund status. |
| Inventory | Maintain sellable seat inventory per journey/class with no double-sale. |
| Administration | Manage trains, routes, schedules, fares, and sales windows. |
| Support | Look up and correct booking/payment exceptions with audit trail. |
| Accounts | Registration and authentication (if accounts are confirmed necessary). |
| Audit | Record money- and inventory-affecting actions. |

### 7.2 Out of scope — proposed, pending confirmation 🟡

| Area | Rationale |
| --- | --- |
| Train operations (dispatch, signalling, crew, rolling stock maintenance) | Not a booking-system concern. |
| Real-time train tracking / live delay feeds | Requires external operational data; not confirmed. |
| Physical ticketing hardware / station gates | Separate operational domain. |
| Loyalty, referrals, and marketing automation | Not part of a first credible release unless confirmed. |
| Multi-currency and multi-language | Valuable but not assumed; see **Q-19**. |
| Native mobile applications | Web-first is assumed; see **Q-19**. |
| Third-party reseller/affiliate program | Business-model dependent; see **Q-01**. |
| Dynamic/AI-driven pricing | Not assumed; see **Q-12**. |

> **Boundary rule:** anything listed as out of scope requires an explicit decision to bring in. It must not appear "helpfully" in a later stage.

### 7.3 Assumptions register 🟡

Each assumption is a bet. If it fails, dependent design changes.

| ID | Assumption | Impact if wrong | Confirm with |
| --- | --- | --- | --- |
| A-01 | The system is a **self-contained booking platform**, not a thin front-end over an external reservation API. | Architecture, inventory ownership, and integration scope change completely. | Product owner (**Q-01/Q-02**) |
| A-02 | The system **owns seat inventory** for the journeys it sells. | If inventory is external, concurrency and consistency design move to an integration boundary. | Product owner |
| A-03 | Journeys are **scheduled trains on fixed routes**, not on-demand services. | Search, inventory, and pricing models change. | Product owner |
| A-04 | A booking is **per journey per date**, with one or more passengers. | Group/round-trip modelling changes. | Product owner |
| A-05 | Users may book **without an account** but need a retrievable reference. | Account model and retrieval flow change. | Product owner (**Q-08**) |
| A-06 | Payment is **out of the core domain** and delegated to a provider. | PCI scope and money-handling design change. | Product owner (**Q-11**) |
| A-07 | Fares are **deterministic per journey/class/category**, not dynamically priced. | Pricing engine complexity changes. | Product owner (**Q-12**) |
| A-08 | A single deployment serves **one operator's catalogue** (or a curated dataset). | Multi-operator/marketplace design changes. | Product owner (**Q-01**) |
| A-09 | The primary language and currency are **single and fixed**. | Localisation and money formatting change. | Product owner (**Q-19**) |
| A-10 | Bookings are **immutable once travelled**; changes apply only before departure. | Refund/retro-adjustment rules change. | Product owner (**Q-06**) |

---

## 8. Similar existing solutions worth studying

These are **public reference products**, named to study patterns — **not integrations, partners, or endorsements**. No claim is made that this project will connect to any of them.

| Solution | Category | What is worth studying | Caution |
| --- | --- | --- | --- |
| **IRCTC** (India) | National operator e-ticketing | Quota systems, waitlists/RAC, identity-linked booking, behaviour under extreme peak load. | Deeply tied to one operator's rules; not a generic model. |
| **Amtrak** | National operator | Fare buckets, sleeper accommodation, change/refund policy clarity, accessibility. | Operator-specific policy complexity. |
| **Trainline** (UK/Europe) | Multi-operator retailer | Multi-operator journey planning, split ticketing, fee transparency, mobile tickets. | Retailer economics differ from operator-owned systems. |
| **SNCF Connect** (France) | Operator | Branded fare families, exchange fees, seat selection UX. | Heavy brand/policy coupling. |
| **DB Navigator** (Germany) | Operator | Discount cards, delay compensation, platform/real-time info. | Requires operational data we do not have. |
| **Rail Europe** | Cross-border reseller | Assembling journeys across operators; distribution complexity. | Cross-border rules are a specialist domain. |
| **Omio / 12Go / Wanderu** | Multi-modal aggregators | Comparison UX, partner-fed inventory, localisation. | Aggregator model assumes external inventory. |
| **JR East / SmartEX** (Japan) | Operator | Reserved-seat logic, IC-card integration, precise seat assignment. | Hardware/IC integration out of scope here. |
| **Amadeus / Sabre** (GDS pattern) | Distribution architecture | PNR-style records, segment/inventory modelling, hold-and-confirm lifecycles. | Enterprise-scale complexity; study concepts, not scope. |
| **Booking.com / Expedia** | General travel retail | Cancellation-policy modelling, inventory holds, fraud handling, support tooling. | Not rail-specific; adapt patterns carefully. |

**What to extract, not copy:** hold/confirm lifecycle, policy-driven cancellation, fare transparency, audit trails, and graceful behaviour under contention.

---

## 9. Major product risks

| ID | Risk | Impact | Likelihood | Mitigation direction |
| --- | --- | --- | --- | --- |
| R-01 | **Business model ambiguity** (operator-owned vs reseller vs simulation) invalidates scope. | Critical | High | Resolve **Q-01/Q-02** before architecture. |
| R-02 | **Double-selling inventory** under concurrency. | Critical | Medium | Explicit inventory ownership, holds, transactional guarantees, contention tests. |
| R-03 | **Paid-but-unconfirmed** or **confirmed-but-unpaid** states. | High | Medium | Model booking/payment as separate state machines with reconciliation. |
| R-04 | **Refund/chargeback complexity** exceeds policy clarity. | High | Medium | Define refund policy (**Q-07**) and support authority (**Q-13**) early. |
| R-05 | **Fare-rule creep** (quotas, concessions, dynamic pricing) balloons scope. | High | High | Freeze fare model for v1 (**Q-12**); treat extensions as later stages. |
| R-06 | **Regulatory/compliance exposure** (payments, personal data, consumer law). | High | Medium | Identify jurisdiction and obligations (**Q-14**) before handling real data. |
| R-07 | **Fraud and abuse** (card testing, bulk/scalping, fake accounts). | Medium–High | Medium | Rate limiting, verification, monitoring — designed in, not bolted on. |
| R-08 | **Peak-load failure** during popular sale windows. | High | Medium | Define load expectations (**Q-18**); design for contention from the start. |
| R-09 | **Data inconsistency** across booking, inventory, and payment records. | High | Medium | Single source of truth per concern; reconciliation jobs; audit log. |
| R-10 | **No credible data source** → demo data looks fake or contradicts itself. | Medium | High | Decide data provenance (**Q-03**); curate a consistent seed dataset. |
| R-11 | **Scope creep** from adjacent travel features (hotels, cabs, insurance). | Medium | High | Enforce section 7.2 boundaries; require explicit approval. |
| R-12 | **Accessibility and clarity gaps** exclude users or cause booking errors. | Medium | Medium | Treat accessibility and clear error messaging as acceptance criteria. |
| R-13 | **Time-zone/date-boundary bugs** (overnight trains, DST, "today" definitions). | Medium | High | Model time explicitly; test boundary cases. |
| R-14 | **Support load** from avoidable exceptions. | Medium | Medium | Self-service where safe; clear status communication; good audit trail. |

---

## 10. Unanswered questions

Grouped by theme. **Blocking = Yes** means architecture/technology work should not start until answered.

### 10.1 Business model and scope

| ID | Question | Why it matters | Blocking |
| --- | --- | --- | --- |
| Q-01 | Is this an **operator-owned** booking channel, a **third-party reseller/aggregator**, or a **simulation/training** system? | Determines inventory ownership, integrations, compliance, and economics. | **Yes** |
| Q-02 | Does the system **own seat inventory**, or **mirror an external source of truth**? | Core consistency and concurrency design. | **Yes** |
| Q-03 | Where do trains, routes, schedules, and stations come from — curated seed data, an operator feed, or manual admin entry? | Feasibility, realism, and data model. | **Yes** |
| Q-04 | Is **seat-level selection** required, or is class-level allocation sufficient? | Inventory granularity and UX complexity. | No |
| Q-05 | How long is a **seat hold** during checkout, and what releases it? | Concurrency, abandonment handling, fairness. | No — **resolved: 10 minutes, not extended by payment** |

### 10.2 Booking rules

| ID | Question | Why it matters | Blocking |
| --- | --- | --- | --- |
| Q-06 | What changes are allowed after booking — **cancel only**, or also **date/class/passenger changes**? | Booking state model and refund logic. | **Yes** |
| Q-07 | What is the **cancellation/refund policy** (windows, fees, partial refunds, timing)? | Money handling and user trust. | **Yes** |
| Q-08 | Can users book as **guests**, or is an **account mandatory**? How are guest bookings retrieved? | Identity, security, and support flows. | No |
| Q-09 | Is **identity verification** required for travellers (e.g. ID at boarding)? | Data collection, privacy, validation rules. | No |
| Q-10 | How are **group bookings** modelled — one booking with many passengers, or many linked bookings? | Data model and partial cancellation. | No |

### 10.3 Payments and money

| ID | Question | Why it matters | Blocking |
| --- | --- | --- | --- |
| Q-11 | Will the system process **real payments**, and through which **provider/methods**? Or is payment simulated? | PCI scope, integration, testing strategy. | No — **resolved: SSLCOMMERZ sandbox only, no real money** |
| Q-12 | How complex are **fares** — flat per class, category-based, quotas, or dynamic? Are fees shown upfront? | Pricing engine scope and transparency. | **Yes** |
| Q-13 | What can **support agents** do directly (refund, override, reissue), and what needs approval? | Authority model and audit requirements. | No |

### 10.4 Compliance, data, and operations

| ID | Question | Why it matters | Blocking |
| --- | --- | --- | --- |
| Q-14 | Which **jurisdiction(s)** and regulations apply (consumer law, data protection, e-ticket rules)? How long is data retained? | Legal obligations, data model, deletion flows. | **Yes** |
| Q-15 | Are there **concessions** (child/senior/student/disabled) with eligibility proof? | Fare model and validation. | No |
| Q-16 | How is a ticket **delivered** — on-screen, email, PDF, wallet pass, SMS? | Notification and artefact design. | No |
| Q-17 | What **reporting/export** do finance and operations need? | Data model and admin scope. | No |

### 10.5 Non-functional and delivery

| ID | Question | Why it matters | Blocking |
| --- | --- | --- | --- |
| Q-18 | What are the **expected scale and performance targets** (concurrent users, peak windows, latency)? | Architecture and test strategy. | **Yes** |
| Q-19 | What **languages, currencies, and platforms** (web only vs mobile) are required? | Scope and localisation. | No |
| Q-20 | Is a dedicated **auditor role / immutable audit trail** required, or is a standard activity log enough? | Compliance and data design. | No |
| Q-21 | What is the **stage plan** after discovery, and what is the definition of "done" for the first release? | Prevents premature implementation. | **Yes** |

---

## 11. Decision log

Decisions taken as a result of this document are recorded here. Later-stage technology and policy decisions are also listed for traceability; the body of this document remains deliberately technology-neutral.

| ID | Date | Decision | Decided by | Affects |
| --- | --- | --- | --- | --- |
| Q-05 | 2026-11-29 | Seat holds last **10 minutes**, evaluated on server time, and are **not extended** by payment initiation. | Product Owner | `docs/03` §7, `docs/04` §12, ADR-0015 |
| Q-11 | 2026-11-29 | Payments use **SSLCOMMERZ sandbox only**. No live credentials and no real money. | Product Owner | `docs/03` §10, `docs/04` §10, ADR-0005 |
| — | 2026-11-29 | A captured payment that cannot be confirmed creates a reconciliation case and a **manual refund** obligation (recorded as D-36 in `docs/03`). No automatic refund in this iteration. | Product Owner | `docs/03` §10, `docs/05` §7, ADR-0015 |
| — | 2026-11-29 | **MongoDB** is the primary datastore (replica set required in every environment). | Product Owner | `docs/04` §7, `docs/05`, ADR-0013 |

---

## 12. Next steps

1. **Resolve all remaining Blocking questions** (Q-01, Q-02, Q-03, Q-06, Q-07, Q-12, Q-14, Q-18, Q-21). These gate architecture. **Q-05 and Q-11 are resolved** (10-minute hold; SSLCOMMERZ sandbox only).
2. **Confirm or correct every assumption** in section 7.3; update this document rather than leaving stale beliefs.
3. **Agree the stage plan** and the first release's boundaries before any technology is selected.
4. Only then proceed to architecture and technology selection in a subsequent document.

> **Reminder:** no railway integration, payment provider, or operational capability is assumed anywhere in this document. Each appears only as an explicit open question awaiting a decision.
