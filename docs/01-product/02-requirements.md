# 02 — Requirements Specification: Railway Ticket Booking System

| Field | Value |
| --- | --- |
| Document | Requirements Specification |
| Project | Railway Ticket Booking System |
| Stage | 02 — Requirements (post-discovery, pre-architecture) |
| Status | **Draft — provisional pending decision closure** |
| Inputs | `AGENTS.md`, `docs/01-product-discovery.md`, `docs/03-business-rules.md` |
| Audience | Product owner, engineering, QA, security, operations |
| Last updated | 2026-11-29 |

> **Status warning — read before using these requirements.**
> `docs/01` is marked **Draft — awaiting stakeholder review**, not approved, and **9 blocking questions** (Q-01, Q-02, Q-03, Q-06, Q-07, Q-12, Q-14, Q-18, Q-21) remain open. `docs/03` adds **14 blocking decisions** (D-01 … D-41, excluding the closed D-22, D-23, D-35, D-36).
>
> Therefore:
> - Requirements that depend on an open decision are marked **🟡 Provisional** and reference that decision.
> - Requirements that follow from a domain invariant are marked **✅ Confirmed** — they hold under any business answer.
> - **No business value is invented.** Where a number, fee, window, or policy is required, the requirement specifies *that it must be configurable and enforced*, and names the decision that supplies the value.
> - Unresolved questions are listed **separately** in §8.

---

## 0. How to read this document

### 0.1 Requirement language

| Keyword | Meaning |
| --- | --- |
| **SHALL** | Mandatory. Non-compliance is a defect. |
| **SHOULD** | Recommended. Deviation requires a recorded reason. |
| **MAY** | Optional. |

### 0.2 Status tags

| Tag | Meaning |
| --- | --- |
| ✅ **Confirmed** | Derives from a domain invariant or `AGENTS.md`. Not contingent on an open decision. |
| 🟡 **Provisional** | Behaviour is specified; a parameter or policy is pending a decision. Implementable behind configuration, not shippable as final. |
| 🔴 **Blocked** | Cannot be specified or built until a decision is made. |

### 0.3 ID scheme

| Prefix | Meaning |
| --- | --- |
| `FR-nnn` | Functional requirement |
| `NFR-nnn` | Non-functional requirement |
| `AC-nn` | Acceptance criterion |
| `C-nn` | Constraint |
| `DEP-nn` | External dependency |
| `A-nn` | Business assumption |
| `Q-nn` | Open question (continues numbering from `docs/01`) |

### 0.4 Traceability

Every requirement carries a **Depends on** column referencing a decision (`D-xx` from `docs/03`) or question (`Q-xx` from `docs/01`). A requirement with no dependency is an invariant-derived requirement.

---

## 1. Functional requirements

Grouped by capability. Each row is atomic and testable.

### 1.1 Search and discovery (`FR-1xx`)

| ID | Requirement | Status | Depends on |
| --- | --- | --- | --- |
| FR-101 | The system SHALL accept a journey search with origin station, destination station, service date, and passenger count. | ✅ | — |
| FR-102 | The system SHALL reject a search where origin and destination are the same station, with a specific validation message. | ✅ | — |
| FR-103 | The system SHALL reject a service date that is in the past relative to the authoritative clock. | ✅ | — |
| FR-104 | The system SHALL reject a service date beyond the configured advance booking window. | 🟡 | D-10 |
| FR-105 | The system SHALL return every run whose schedule is valid on the requested date and whose operating-day rule matches that date. | ✅ | D-08 |
| FR-106 | Each result SHALL include: origin departure time, destination arrival time **with day offset**, journey duration, available travel classes, per-class availability, and total price for the party. | ✅ | — |
| FR-107 | The system SHALL display availability as advisory and time-sensitive, and SHALL NOT present it as a guarantee. | ✅ | — |
| FR-108 | When no results exist, the system SHALL distinguish "no service on this date" from "service exists but is sold out". | 🟡 | Q-22 |
| FR-109 | Station lookup SHALL match on exact code and on name, with alias matching per the configured rule. | 🟡 | D-05 |
| FR-110 | The system SHOULD support sorting results by departure time and by total price. | 🟡 | — |

### 1.2 Journey selection and availability (`FR-2xx`)

| ID | Requirement | Status | Depends on |
| --- | --- | --- | --- |
| FR-201 | The system SHALL let the user select one run and one travel class. | ✅ | — |
| FR-202 | Availability for a seat SHALL be computed per segment, not per whole run. | ✅ | INV-04 |
| FR-203 | A seat SHALL be offered for journey `(i, j)` only if it has no occupancy or active hold on any segment in `[i, j)`. | ✅ | INV-04 |
| FR-204 | Where seat selection is enabled, the system SHALL present only seats free for the entire requested journey. | 🟡 | D-15 |
| FR-205 | A multi-passenger booking SHALL be all-or-nothing: if any required seat is unavailable on any required segment, the selection SHALL fail as a whole. | ✅ | INV-05 |
| FR-206 | The system SHALL show an itemised price breakdown (fare per passenger, fees, taxes) before any hold is created. | 🟡 | Q-23 |
| FR-207 | A class with zero availability for the requested journey SHALL be shown as unavailable and SHALL NOT be selectable. | ✅ | — |
| FR-208 | Where contiguous seating is required by policy, the system SHALL only offer contiguous seat sets. | 🟡 | D-16 |

### 1.3 Temporary holds (`FR-3xx`)

| ID | Requirement | Status | Depends on |
| --- | --- | --- | --- |
| FR-301 | The system SHALL create a hold atomically for all selected seats across all required segments, or create none. | ✅ | INV-12 |
| FR-302 | A hold SHALL expire **10 minutes** after creation. The duration SHALL be configurable, but the approved value for this release is 10 minutes. | ✅ | D-22 |
| FR-303 | Hold expiry SHALL be evaluated against a single authoritative server clock, never a client clock. | ✅ | INV-15 |
| FR-304 | An expired hold SHALL be treated as reclaimable at the expiry instant. A conflicting reservation attempt SHALL succeed after at most one bounded reclaim retry, regardless of when cleanup runs. | ✅ | INV-04 |
| FR-305 | A hold SHALL be consumed exactly once, atomically with booking confirmation. | ✅ | — |
| FR-306 | The system SHALL enforce a configurable maximum number of concurrent active holds per user. | 🟡 | D-24 |
| FR-307 | When a hold cannot be created because inventory changed, the system SHALL return a conflict outcome identifying the affected seats and SHALL NOT create a partial hold. | ✅ | INV-05 |
| FR-308 | Initiating payment SHALL NOT extend the hold. The 10-minute TTL is fixed from hold creation. | ✅ | D-23 |
| FR-309 | If payment is captured after the hold expired and the seat was reassigned, the system SHALL record a reconciliation case and a **manual refund obligation**, and SHALL NOT issue a ticket or auto-refund. | ✅ | D-23, D-36 |
| FR-310 | The system SHALL expose the reconciliation case and its refund obligation to support, with an owner and an age, until the manual refund is completed. | ✅ | D-36 |
| FR-311 | If payment is captured after the hold expired but the seat is still free, the system SHALL confirm the booking normally. | ✅ | ADR-0015 |

### 1.4 Passenger information (`FR-4xx`)

| ID | Requirement | Status | Depends on |
| --- | --- | --- | --- |
| FR-401 | The system SHALL capture, per passenger, full name, age or date of birth, and passenger category. | 🟡 | D-27 |
| FR-402 | The system SHALL validate passenger data and reject missing or out-of-range values with field-specific messages. | ✅ | — |
| FR-403 | The system SHALL collect gender only if a business rule requires it. | 🟡 | D-28 |
| FR-404 | The system SHALL collect government identity only if a business rule requires it. | 🟡 | D-29 |
| FR-405 | The number of passengers SHALL equal the number of seats held. | ✅ | — |
| FR-406 | The system SHALL capture a contact channel sufficient to deliver the confirmation. | 🟡 | D-33 |

### 1.5 Payment (`FR-5xx`)

| ID | Requirement | Status | Depends on |
| --- | --- | --- | --- |
| FR-501 | Every booking attempt SHALL carry a client-supplied idempotency key that is reused across retries of that attempt. | ✅ | INV-09 |
| FR-502 | Replaying a request with the same idempotency key SHALL return the original outcome and SHALL NOT create a second booking or charge. | ✅ | INV-09 |
| FR-503 | Provider callbacks SHALL be deduplicated by the provider event identifier. | ✅ | INV-10 |
| FR-504 | Payment state transitions SHALL be monotonic: a later-stage event SHALL NOT be overwritten by an earlier-stage event. | ✅ | — |
| FR-505 | A definitive payment failure SHALL move the booking to `FAILED` and release its hold. | ✅ | — |
| FR-506 | If payment is captured but confirmation cannot complete, the system SHALL create a reconciliation case and a manual refund obligation. It SHALL NOT issue a ticket and SHALL NOT auto-refund. | ✅ | D-36 |
| FR-507 | The system SHALL NOT store raw card data. | ✅ | PCI constraint |
| FR-508 | The user SHALL be able to see the current payment status of their attempt. | ✅ | — |
| FR-509 | The system SHALL support only SSLCOMMERZ in sandbox mode. No other provider and no live credentials are permitted in this release. | ✅ | ADR-0005 |
| FR-510 | The system SHALL validate every payment server-side before confirming a booking; a browser redirect alone SHALL never confirm. | ✅ | ADR-0005 |

### 1.6 Confirmation and tickets (`FR-6xx`)

| ID | Requirement | Status | Depends on |
| --- | --- | --- | --- |
| FR-601 | A booking SHALL become `CONFIRMED` only when payment is captured, occupancy is recorded for every passenger and segment, and a ticket exists for every passenger. | ✅ | INV-08 |
| FR-602 | The system SHALL generate exactly one ticket per passenger for a confirmed booking, idempotently. | ✅ | — |
| FR-603 | Each ticket SHALL encode booking reference, passenger identity, run, journey, coach, seat, class, and service date. | ✅ | — |
| FR-604 | The system SHALL issue a unique, human-usable booking reference. | ✅ | — |
| FR-605 | The system SHALL present the confirmation on screen and deliver it through the approved channel(s). | 🟡 | D-33 |
| FR-606 | A confirmed booking SHALL remain retrievable for the life of the booking record. | ✅ | — |

### 1.7 Booking management (`FR-7xx`)

| ID | Requirement | Status | Depends on |
| --- | --- | --- | --- |
| FR-701 | A user SHALL retrieve a booking by reference plus the configured verification factor. | 🟡 | Q-08 |
| FR-702 | The booking view SHALL show status, journey, passengers, seats, payment state, and refund state. | ✅ | — |
| FR-703 | A user SHALL cancel a booking before the configured cut-off. | 🟡 | D-37 |
| FR-704 | Where partial cancellation is enabled, the user SHALL cancel individual passengers. | 🟡 | D-38 |
| FR-705 | Cancellation SHALL release exactly the cancelled passengers' seats on exactly their segments. | ✅ | BR-11.3 |
| FR-706 | Before confirming a cancellation, the system SHALL show the applicable fee and the resulting refund amount. | ✅ | D-39 |
| FR-707 | The system SHALL support post-booking changes only to the extent approved; otherwise it SHALL state that changes are unsupported. | 🟡 | D-25 |
| FR-708 | After the cut-off, cancellation SHALL be refused with an explicit reason. | 🟡 | D-37 |

### 1.8 Refunds (`FR-8xx`)

| ID | Requirement | Status | Depends on |
| --- | --- | --- | --- |
| FR-801 | Each cancellation SHALL produce a refund record, created idempotently. | ✅ | INV-09 |
| FR-802 | Refund amount SHALL equal the amount paid for the cancelled portion minus the applicable fee, floored at zero. | ✅ | D-39 |
| FR-803 | Refunds SHALL follow an explicit lifecycle with terminal success or failure. | ✅ | — |
| FR-804 | Total refunded for a booking SHALL never exceed total captured. | ✅ | INV-11 |
| FR-805 | Refund status SHALL be visible to the user and to support. | ✅ | — |
| FR-806 | An operator-initiated run cancellation SHALL produce a full refund under a distinct reason code. | 🟡 | D-13 |
| FR-807 | Refunds SHALL be idempotent under retry. | ✅ | INV-09 |
| FR-808 | Refunds arising from a payment-confirmation conflict SHALL be processed **manually** by support through the SSLCOMMERZ refund API; no automatic refund SHALL be issued. | ✅ | D-36 |
| FR-809 | A manual refund SHALL be recorded against the reconciliation case, with actor, amount, provider reference, and completion time. | ✅ | INV-14 |

### 1.9 Accounts and access (`FR-9xx`)

| ID | Requirement | Status | Depends on |
| --- | --- | --- | --- |
| FR-901 | The system SHALL support guest booking, account booking, or both, as approved. | 🟡 | Q-08 |
| FR-902 | Where accounts exist, credentials SHALL be stored using an approved password-hashing scheme. | ✅ | — |
| FR-903 | Sessions SHALL be server-validated, expire, and be revocable. | ✅ | — |
| FR-904 | Where accounts exist, the system SHALL support secure credential recovery. | 🟡 | Q-08 |
| FR-905 | A user SHALL access only their own bookings; support roles may access any booking under audit. | ✅ | — |

### 1.10 Administration (`FR-10xx`)

| ID | Requirement | Status | Depends on |
| --- | --- | --- | --- |
| FR-1001 | Administrators SHALL create and maintain stations; deactivation SHALL NOT delete referenced stations. | 🟡 | D-04 |
| FR-1002 | Administrators SHALL create and maintain trains. | ✅ | — |
| FR-1003 | Administrators SHALL create and maintain routes as ordered, duplicate-free stop sequences. | ✅ | D-06 |
| FR-1004 | Administrators SHALL create and maintain schedules with validity window, operating days, per-stop times, and day offsets. | ✅ | D-08 |
| FR-1005 | The system SHALL materialise runs for a schedule according to its operating-day rule. | ✅ | — |
| FR-1006 | Administrators SHALL define coach composition and seat layouts per run. | ✅ | — |
| FR-1007 | Administrators SHALL define fares per class according to the approved fare model. | 🟡 | D-12 |
| FR-1008 | Administrators SHALL open and close sales for a run. | ✅ | — |
| FR-1009 | The system SHALL reject any capacity reduction below current confirmed occupancy. | ✅ | INV-06 |
| FR-1010 | Schedule or composition changes affecting a run with live bookings SHALL be blocked or migrated under an explicit policy. | 🟡 | D-09, D-14 |
| FR-1011 | An administrator SHALL cancel a run, which SHALL trigger the operator-cancellation refund path. | 🟡 | D-13 |
| FR-1012 | Publishing a schedule whose validity overlaps an existing schedule for the same train SHALL be rejected. | 🟡 | D-09 |

### 1.11 Support operations (`FR-11xx`)

| ID | Requirement | Status | Depends on |
| --- | --- | --- | --- |
| FR-1101 | Support SHALL locate a booking by reference, and by the configured secondary identifiers. | ✅ | — |
| FR-1102 | Support SHALL see the full lifecycle timeline of a booking, including payment and refund events. | ✅ | — |
| FR-1103 | Support SHALL perform only the corrective actions explicitly approved, each producing an audit record. | 🟡 | Q-13 |
| FR-1104 | No support action SHALL be able to violate `INV-06`, `INV-08`, or `INV-11`. | ✅ | — |

### 1.12 Audit and reporting (`FR-12xx`)

| ID | Requirement | Status | Depends on |
| --- | --- | --- | --- |
| FR-1201 | Every money or inventory mutation SHALL produce an audit record identifying actor, action, subject, and time. | ✅ | INV-14 |
| FR-1202 | Audit records SHALL be immutable. | ✅ | INV-14 |
| FR-1203 | The system SHALL report sales and occupancy per run and service date. | 🟡 | Q-17 |
| FR-1204 | The system SHALL export reports in the approved format. | 🟡 | Q-17 |

### 1.13 Notifications (`FR-13xx`)

| ID | Requirement | Status | Depends on |
| --- | --- | --- | --- |
| FR-1301 | The system SHALL notify the user of booking confirmation through the approved channel. | 🟡 | D-33 |
| FR-1302 | The system SHALL notify the user of cancellation and refund outcomes. | 🟡 | D-33 |
| FR-1303 | A notification failure SHALL NOT roll back or invalidate a confirmed booking. | ✅ | — |

---

## 2. Non-functional requirements

Numeric targets that are still undecided are marked **❓ pending**; the *measurement method* is defined so the requirement becomes testable the moment the target is set.

### 2.1 Performance and scalability

| ID | Requirement | Measurement | Target |
| --- | --- | --- | --- |
| NFR-101 | Journey search SHALL respond within the agreed latency budget at expected peak concurrency. | p95 and p99 latency under load test | ❓ Q-18 |
| NFR-102 | Seat selection and hold creation SHALL respond within the agreed latency budget. | p95 under load test | ❓ Q-18 |
| NFR-103 | The system SHALL sustain the agreed concurrent-booking load without violating `INV-04`. | Load test at target concurrency; zero double-sales | ❓ Q-18 |
| NFR-104 | The system SHALL degrade safely under overload: refuse new holds rather than accept unconfirmable ones. | Chaos/overload test | ✅ |
| NFR-105 | Search SHALL NOT perform work proportional to all historical bookings. | Query plan review; latency at scale | ✅ |

### 2.2 Reliability and consistency

| ID | Requirement | Measurement | Target |
| --- | --- | --- | --- |
| NFR-201 | No confirmed booking, payment, or occupancy record SHALL be lost on process failure. | Fault-injection test | ✅ |
| NFR-202 | Inventory decisions SHALL behave as if serialised per seat and segment. | Concurrency test; invariant check | ✅ |
| NFR-203 | The system SHALL reconcile booking, payment, and ticket states and detect divergence. | Reconciliation job reports zero unresolved divergence | ✅ |
| NFR-204 | Recovery point and recovery time objectives SHALL meet the agreed targets. | DR test | ❓ Q-18 |
| NFR-205 | All state-changing operations SHALL be safe to retry. | Idempotency test suite | ✅ |

### 2.3 Security

| ID | Requirement | Measurement | Target |
| --- | --- | --- | --- |
| NFR-301 | All traffic SHALL be encrypted in transit. | Configuration audit | ✅ |
| NFR-302 | Sensitive data at rest SHALL be encrypted. | Configuration audit | ✅ |
| NFR-303 | Access control SHALL be enforced server-side and deny by default. | Authorization test matrix | ✅ |
| NFR-304 | Raw card data SHALL NOT be stored, logged, or transmitted through the application. | Code and log audit | ✅ |
| NFR-305 | Authentication SHALL resist credential stuffing and brute force. | Rate-limit and lockout tests | ✅ |
| NFR-306 | The application SHALL be resilient to the OWASP Top 10 class of defects. | Security review; automated scanning | ✅ |
| NFR-307 | Booking references SHALL NOT be guessable from sequential identifiers. | Reference entropy review | ✅ |
| NFR-308 | Secrets SHALL be managed outside source control. | Repository scan | ✅ |

### 2.4 Privacy and compliance

| ID | Requirement | Measurement | Target |
| --- | --- | --- | --- |
| NFR-401 | The system SHALL collect only personal data required by an approved rule. | Data inventory review | ✅ |
| NFR-402 | Retention and deletion SHALL follow the applicable jurisdiction's rules. | Policy review | ❓ Q-14 |
| NFR-403 | Users SHALL be able to exercise applicable data rights. | Process test | ❓ Q-14 |
| NFR-404 | Audit records SHALL be retained for the approved period. | Retention configuration | ❓ Q-14 |

### 2.5 Accessibility and usability

| ID | Requirement | Measurement | Target |
| --- | --- | --- | --- |
| NFR-501 | Core journeys SHALL meet WCAG 2.2 AA. | Automated + manual audit | 🟡 proposed |
| NFR-502 | Core journeys SHALL be fully operable by keyboard. | Manual test | ✅ |
| NFR-503 | Errors SHALL identify the field and the corrective action. | Usability review | ✅ |
| NFR-504 | All times SHALL display the station's local time and an explicit day indicator where the date differs. | UI review | ✅ |

### 2.6 Observability and maintainability

| ID | Requirement | Measurement | Target |
| --- | --- | --- | --- |
| NFR-601 | Every request SHALL be traceable end to end. | Trace sampling review | ✅ |
| NFR-602 | Failures in money or inventory paths SHALL raise alerts. | Alert rule review | ✅ |
| NFR-603 | Critical invariants SHALL be covered by automated tests. | Coverage report | ✅ |
| NFR-604 | The codebase SHALL remain type-safe with no unapproved dependencies. | CI checks | ✅ |
| NFR-605 | Schema/data migrations SHALL be reversible or forward-recoverable. | Migration test | ✅ |

---

## 3. User roles and permissions

Permissions are **capabilities**, not UI elements. All enforcement is server-side and deny-by-default (`NFR-303`).

| Capability | Guest | Passenger | Support | Ops Admin | Finance | Sys Admin | Auditor |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Search journeys | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — |
| Create hold | 🟡 Q-08 | ✓ | — | — | — | — | — |
| Create booking | 🟡 Q-08 | ✓ | — | — | — | — | — |
| View own booking | 🟡 Q-08 | ✓ | — | — | — | — | — |
| Cancel own booking | 🟡 Q-08 | ✓ | — | — | — | — | — |
| View any booking | — | — | ✓ | ✓ | ✓ | ✓ | ✓ |
| Cancel any booking | — | — | 🟡 Q-13 | 🟡 Q-13 | — | — | — |
| Issue refund | — | — | 🟡 Q-13 | — | 🟡 Q-13 | — | — |
| Manage stations/trains/routes | — | — | — | ✓ | — | — | — |
| Manage schedules/composition | — | — | — | ✓ | — | — | — |
| Open/close sales | — | — | — | ✓ | — | — | — |
| Cancel a run | — | — | — | 🟡 D-13 | — | — | — |
| View reports | — | — | — | ✓ | ✓ | ✓ | ✓ |
| Export reports | — | — | — | 🟡 Q-17 | 🟡 Q-17 | — | 🟡 Q-17 |
| Manage users/roles | — | — | — | — | — | ✓ | — |
| View audit trail | — | — | 🟡 Q-20 | 🟡 Q-20 | — | ✓ | ✓ |

**Role rules**

- **R-01** ✅ A user SHALL NOT access another user's booking, except support/ops/finance/audit roles under audit.
- **R-02** ✅ Ops Admin SHALL NOT be able to alter confirmed occupancy without an audited corrective action.
- **R-03** 🟡 Separation of duties between Ops Admin and Finance is proposed but unconfirmed (`Q-13`).
- **R-04** ✅ Role assignment SHALL itself be audited.
- **R-05** 🟡 Whether an Auditor role is required at all is undecided (`Q-20`).

---

## 4. System constraints and dependencies

### 4.1 Constraints

| ID | Constraint | Consequence |
| --- | --- | --- |
| C-01 | No real railway integration is assumed (`Q-01`, `Q-02`). | Catalogue and inventory are self-contained or seeded; no external reservation API is implied. |
| C-02 | No raw card data may enter the application (`NFR-304`). | Payment is delegated to an approved provider; PCI scope stays minimal. |
| C-03 | Delivery is staged; future stages must not be implemented early (`AGENTS.md`). | Requirements are split into MVP and future in §6. |
| C-04 | No technology has been selected. | These requirements are technology-neutral by design. |
| C-05 | Single currency and single language until decided (`Q-19`). | Money formatting and copy assume one locale. |
| C-06 | A single authoritative time source is mandatory (`INV-15`). | Expiry, cut-offs, and operating days depend on it. |
| C-07 | Inventory mutations must behave as serialised (`INV-12`). | Any design must provide this guarantee. |
| C-08 | Requirements must be traceable and testable (`AGENTS.md`). | Every FR has an ID, status, and dependency. |
| C-09 | Data minimisation applies (`NFR-401`). | Gender, ID, and profiles are opt-in by rule only. |
| C-10 | No unapproved dependencies (`AGENTS.md`). | Any library requires explicit approval. |

### 4.2 External dependencies

| ID | Dependency | Needed for | Status |
| --- | --- | --- | --- |
| DEP-01 | Payment provider | `FR-5xx`, `FR-8xx` | ❓ Q-11 |
| DEP-02 | Notification channel (email/SMS) | `FR-13xx`, `FR-605` | ❓ D-33 |
| DEP-03 | Hosting and runtime environment | All | ❓ later stage |
| DEP-04 | Authoritative time source (NTP) | `FR-303`, `FR-703` | ✅ |
| DEP-05 | Catalogue data source | `FR-1001`–`FR-1005` | ❓ Q-03 |
| DEP-06 | Legal/compliance guidance | `NFR-4xx` | ❓ Q-14 |
| DEP-07 | Identity provider (only if ID verification is approved) | `FR-404` | ❓ D-29 |
| DEP-08 | Backup and disaster-recovery infrastructure | `NFR-204` | ❓ Q-18 |

**Dependency risk:** `DEP-01`, `DEP-02`, and `DEP-05` are all unresolved. No requirement in §1.5, §1.13, or §1.10 should be scheduled as "ready" until they are.

---

## 5. Business assumptions

Carried from `docs/01` §7.3 and extended. **Assumptions are not requirements.**

| ID | Assumption | If wrong | Source |
| --- | --- | --- | --- |
| A-01 | The system is a self-contained booking platform, not a thin front-end over an external reservation API. | Inventory ownership and integration scope change. | docs/01 A-01 |
| A-02 | The system owns seat inventory. | Consistency design moves to an integration boundary. | docs/01 A-02 |
| A-03 | Journeys are scheduled trains on fixed routes. | Search and inventory models change. | docs/01 A-03 |
| A-04 | One booking covers one journey for one or more passengers. | Group/round-trip modelling changes. | docs/01 A-04 |
| A-05 | Users may book without an account but need a retrievable reference. | Account and retrieval flows change. | docs/01 A-05 |
| A-06 | Payment is delegated to a provider. | PCI scope and money handling change. | docs/01 A-06 |
| A-07 | Fares are deterministic per journey, class, and category. | Pricing engine complexity changes. | docs/01 A-07 |
| A-08 | A single operator's catalogue (or a curated dataset) is served. | Multi-operator design changes. | docs/01 A-08 |
| A-09 | One language and one currency. | Localisation work appears. | docs/01 A-09 |
| A-10 | Bookings are immutable once travelled. | Retro-adjustment rules change. | docs/01 A-10 |
| A-11 | Passengers book for themselves or others without identity verification. | Fraud controls and ticket transferability change. | New |
| A-12 | Fares are quoted per passenger and scale linearly with party size. | Group discounts or occupancy pricing needed. | New |
| A-13 | Taxes and fees are known at booking time and do not change afterwards. | Price-lock and re-pricing rules needed. | New |
| A-14 | A ticket is valid only for its encoded journey. | Stop-over and break-of-journey support needed. | New |
| A-15 | Runs are materialised ahead of sale and are not created on demand at search time. | Search and inventory design change. | New |
| A-16 | Availability shown in search is refreshed at request time and is not cached beyond a short, configured window. | Stale-availability defects and cache design change. | New |

---

## 6. MVP requirements versus future enhancements

**MVP definition (proposed 🟡):** a coherent end-to-end slice — *search → select → hold → passengers → pay → confirm → ticket → view → cancel → refund*, plus the administration needed to make inventory sellable and the support tooling needed to resolve money exceptions.

| Capability | MVP | Future | Not planned |
| --- | --- | --- | --- |
| Journey search and comparison | ✓ `FR-101`–`FR-110` | Richer ranking, filters | — |
| Seat-level selection | 🟡 `D-15` | — | — |
| Segment-aware availability | ✓ `FR-202`–`FR-205` | — | — |
| Temporary holds | ✓ `FR-301`–`FR-311` | — | — |
| Passenger capture | ✓ `FR-401`–`FR-406` | Traveller profiles (`D-30`) | — |
| Payment | ✓ `FR-501`–`FR-510` | Additional methods | — |
| Confirmation and tickets | ✓ `FR-601`–`FR-606` | Wallet passes, QR validation | — |
| View booking | ✓ `FR-701`, `FR-702` | — | — |
| Cancel booking | ✓ `FR-703`, `FR-705`, `FR-706` | Partial cancel (`D-38`) | — |
| Refunds | ✓ `FR-801`–`FR-809` | Automated refunds, reconciliation dashboards | — |
| Accounts | 🟡 `Q-08` | Profiles, SSO | — |
| Admin catalogue | ✓ `FR-1001`–`FR-1008` | Bulk import | — |
| Support console | ✓ `FR-1101`–`FR-1104` | Workflow automation | — |
| Audit | ✓ `FR-1201`, `FR-1202` | — | — |
| Reporting | 🟡 `FR-1203`, `FR-1204` | BI integration | — |
| Notifications | ✓ `FR-1301`–`FR-1303` | — | — |
| **Waitlist / RAC** | — | `D-19` if approved | — |
| **Quotas** (ladies/senior/concession) | — | `D-18` if approved | — |
| **Charting / final allocation** | — | `D-20` if approved | — |
| **Reschedule / change** | — | `D-25` if approved | — |
| **Operator integration** | — | `Q-01`/`Q-02` if approved | — |
| **Multi-currency / multi-language** | — | `Q-19` if approved | — |
| **Native mobile apps** | — | `Q-19` if approved | — |
| **Loyalty / referrals** | — | — | ✓ |
| **Dynamic/AI pricing** | — | — | ✓ (unless approved) |
| **Train operations / tracking** | — | — | ✓ |
| **Physical ticketing hardware** | — | — | ✓ |

> **MVP boundary rule:** anything in the *Future* column requires an explicit scope decision before work begins (`AGENTS.md`).

---

## 7. Acceptance criteria

Written as Given/When/Then. Each maps to one or more `FR`/`INV` items and is directly automatable.

### AC-01 — Journey search returns correct runs (`FR-105`, `FR-106`)

- **Given** a schedule valid on 4 March running Mon/Wed/Fri, and 4 March is a Wednesday
- **When** a user searches that route on 4 March
- **Then** the run is returned
- **And** each result shows origin departure, destination arrival **with day offset**, duration, classes, and total price

### AC-02 — Availability respects segments (`FR-202`, `FR-203`)

- **Given** run R with stops A→B→C→D and seat 3 occupied for A→C
- **When** a user searches A→D
- **Then** seat 3 is not offered
- **And when** the user searches C→D
- **Then** seat 3 is offered
- **And when** the user searches B→C
- **Then** seat 3 is not offered

### AC-03 — Multi-passenger booking is all-or-nothing (`FR-205`, `INV-05`)

- **Given** a party of 3 and only 2 seats free on A→D
- **When** the user attempts to hold 3 seats
- **Then** the hold is rejected as a whole
- **And** no seat is held
- **And** the user receives an explicit unavailability message

### AC-04 — Concurrent last-seat conflict (`FR-301`, `FR-307`, `INV-12`)

- **Given** exactly one seat free on A→D
- **When** two users commit holds at the same instant
- **Then** exactly one hold succeeds
- **And** the other receives a conflict identifying the seat
- **And** inventory records exactly one active lock for that seat on each segment

### AC-05 — Hold expiry releases inventory (`FR-302`–`FR-304`)

- **Given** a hold with TTL T created at t₀
- **When** the authoritative clock passes t₀ + T
- **Then** a new reservation attempt for the seat succeeds after at most one bounded reclaim retry
- **And** the hold is no longer extended by any payment action
- **And** a payment that completes afterwards is handled by AC-15

### AC-06 — Idempotent booking retry (`FR-501`, `FR-502`, `INV-09`)

- **Given** a booking request with key K1 that succeeded but whose response was lost
- **When** the client retries with K1
- **Then** the same booking reference is returned
- **And** exactly one booking and one charge exist

### AC-07 — Confirmation requires three-way consistency (`FR-601`, `INV-08`)

- **Given** payment captured and occupancy recorded
- **When** ticket generation fails
- **Then** the booking is not `CONFIRMED`
- **And** reconciliation creates a case and a manual refund obligation per `D-36`
- **And** no automatic refund is issued
- **And** the user is never left charged without a ticket **or a tracked refund obligation**

### AC-08 — Ticket generation (`FR-602`, `FR-603`)

- **Given** a confirmed booking with 2 passengers
- **When** tickets are generated twice
- **Then** exactly 2 tickets exist
- **And** each encodes reference, passenger, run, journey, coach, seat, class, and service date

### AC-09 — Cancellation releases exact segments (`FR-705`, `BR-11.3`)

- **Given** 2 passengers on A→D, seats 3 and 4
- **When** passenger 1 cancels
- **Then** seat 3 is released for all segments of the journey
- **And** seat 4 remains occupied
- **And** the booking becomes `PARTIALLY_CANCELLED` (if `D-38` allows)

### AC-10 — Refund never exceeds capture (`FR-802`, `FR-804`, `INV-11`)

- **Given** a captured amount C
- **When** any sequence of refunds occurs
- **Then** total refunded ≤ C at all times
- **And** the refund record is idempotent under retry

### AC-11 — Duplicate submission (`FR-502`, `FR-807`)

- **Given** a user double-submits payment
- **When** both requests carry the same idempotency key
- **Then** one booking and one charge result
- **And** the second response equals the first

### AC-12 — Admin cannot overbook (`FR-1009`, `INV-06`)

- **Given** a class with 10 confirmed seats
- **When** an admin attempts to reduce capacity to 8
- **Then** the change is rejected
- **And** existing bookings are unaffected

### AC-13 — Support actions are audited (`FR-1103`, `FR-1201`)

- **Given** a support agent issues a refund
- **When** the action completes
- **Then** an immutable audit record identifies actor, action, booking, amount, and time

### AC-14 — Post-cut-off cancellation refused (`FR-708`)

- **Given** the booking cut-off has passed
- **When** a user requests cancellation
- **Then** the request is refused
- **And** the reason states that the cut-off has passed

### AC-15 — Payment succeeds after hold expiry (`FR-308`–`FR-310`, `FR-506`, `FR-808`)

- **Given** a 10-minute hold that expired at 10:10:00
- **And** the seat was reassigned to another confirmed booking
- **When** payment completes at 10:10:20 and validates server-side
- **Then** the booking enters `PAYMENT_CONFLICT`
- **And** no ticket is issued
- **And** a reconciliation case with reason `HOLD_EXPIRED_SEAT_REASSIGNED` is created
- **And** a manual refund obligation is created and visible to support
- **And** no automatic refund is issued
- **And** the second booking that already owns the seat is unaffected

### AC-16 — Payment succeeds after expiry but seat is still free (`FR-311`)

- **Given** a 10-minute hold that expired at 10:10:00
- **And** the seat has not been reassigned
- **When** payment completes at 10:10:20 and validates server-side
- **Then** the booking is `CONFIRMED`
- **And** tickets are issued
- **And** no reconciliation case is created
- **And** no refund obligation is created

---

## 8. Unresolved questions

These are **not decided here**. They block or shape the requirements above.

### 8.1 Carried from `docs/01` (blocking)

| ID | Question | Blocks |
| --- | --- | --- |
| Q-01 | Operator-owned, reseller, or simulation? | `FR-1001`–`FR-1011`, entire inventory model |
| Q-02 | Does the system own inventory or mirror an external source? | `FR-202`–`FR-205`, `FR-1009` |
| Q-03 | Where does catalogue data come from? | `FR-1001`–`FR-1005` |
| Q-06 | Cancel only, or also change? | `FR-707` |
| Q-07 | Refund policy? | `FR-802`, `FR-806` |
| Q-11 | Real payments, and which provider/methods? | **Resolved:** SSLCOMMERZ sandbox only; no real money. Retained for traceability. |
| Q-12 | Fare complexity? | `FR-206`, `FR-1007` |
| Q-14 | Jurisdiction, retention, deletion? | `NFR-4xx` |
| Q-18 | Scale and performance targets? | `NFR-101`–`NFR-104`, `NFR-204` |
| Q-21 | Stage plan and first-release definition? | §6 MVP boundary |

### 8.2 New questions raised by these requirements

| ID | Question | Why it matters | Blocks |
| --- | --- | --- | --- |
| Q-22 | Should search show sold-out runs, or only runs with availability? | `FR-108` empty-state semantics | `FR-108` |
| Q-23 | Are fares tax-inclusive, and how are fees itemised? | `FR-206` price transparency; accounting | `FR-206` |
| Q-24 | What is the maximum passengers per booking? | Validation bounds, `FR-405` | `FR-405` |
| Q-25 | What is the maximum seats per hold? | Hold sizing, `FR-301` | `FR-301` |
| Q-26 | Which notification channels are approved, and is delivery guaranteed or best-effort? | `FR-605`, `FR-1301`–`FR-1303` | `FR-605` |
| Q-27 | How should day-offset journeys be displayed when arrival is next day? | `NFR-504` | `NFR-504` |
| Q-28 | Is guest booking retrieval by reference alone, or reference plus contact verification? | `FR-701` security | `FR-701` |
| Q-29 | What secondary identifiers may support use to locate a booking? | `FR-1101` privacy | `FR-1101` |
| Q-30 | What is the audit retention period? | `NFR-404` | `NFR-404` |
| Q-31 | Are operator-cancelled runs refunded in full with no fee? | `FR-806` | `FR-806` |
| Q-32 | Is there a separation-of-duties requirement between Ops Admin and Finance? | Role matrix, `R-03` | §3 |

### 8.3 Decisions carried from `docs/03` that gate requirements

`D-01`, `D-02`, `D-03`, `D-09`, `D-10`, `D-11`, `D-13`, `D-15`, `D-18`, `D-19`, `D-25`, `D-37`, `D-39`, `D-41` — 14 blocking decisions. Each is referenced inline in §1. **D-22, D-23, D-35, and D-36 are closed** by product-owner decision and no longer gate requirements.

---

## 9. Traceability summary

| Requirement group | Source |
| --- | --- |
| `FR-1xx` Search | docs/01 J-01; docs/03 §3–§4 |
| `FR-2xx` Availability | docs/03 §4, §6; `INV-04`, `INV-05` |
| `FR-3xx` Holds | docs/03 §7; `INV-12`, `INV-15` |
| `FR-4xx` Passengers | docs/01 J-03; docs/03 §9 |
| `FR-5xx` Payment | docs/01 J-04; docs/03 §10; `INV-09`, `INV-10` |
| `FR-6xx` Confirmation | docs/03 §8.3, §9.2; `INV-08` |
| `FR-7xx` Management | docs/01 J-05; docs/03 §11 |
| `FR-8xx` Refunds | docs/03 §11.3; `INV-11` |
| `FR-9xx` Accounts | docs/01 J-09; docs/03 §9.1 |
| `FR-10xx` Administration | docs/01 J-07; docs/03 §2–§5 |
| `FR-11xx` Support | docs/01 J-06; docs/03 §14 |
| `FR-12xx` Audit | docs/03 `INV-14` |
| `FR-13xx` Notifications | docs/01 J-04; docs/03 §9.2 |
| `NFR-1xx`–`NFR-6xx` | docs/01 §2.2, §9; docs/03 `INV-*` |

---

## 10. Next steps

1. **Close the blocking questions** in §8.1 and §8.3, and record decisions.
2. **Answer §8.2** so that `FR-108`, `FR-206`, `FR-405`, `FR-605`, `FR-701`, and `FR-1101` become fully testable.
3. **Promote 🟡 Provisional requirements to ✅ Confirmed** as decisions land, updating the status column — not silently.
4. **Freeze the MVP boundary** in §6 before architecture begins.
5. **Only then** proceed to architecture and technology selection, treating §2 and §7 as design constraints and the acceptance suite as the definition of done.

> **Standing rule (`AGENTS.md`):** a provisional requirement must not be implemented as though it were final. Configuration and feature flags are acceptable; hard-coded policy is not.
