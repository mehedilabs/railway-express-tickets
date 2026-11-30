# 03 — Business Rules: Railway Booking Domain

| Field | Value |
| --- | --- |
| Document | Business Rules & Domain Model |
| Project | Railway Ticket Booking System |
| Stage | 03 — Domain definition (pre-architecture, pre-technology) |
| Status | Draft — domain analysis, pending business approval |
| Inputs studied | `AGENTS.md`, `docs/01-product-discovery.md` |
| Audience | Product owner, backend architects, domain engineers, QA |
| Last updated | 2026-11-29 |

> **Prerequisite status (read first).**
> `docs/02-requirements.md` now exists and derives its requirements from this document. The **blocking decisions from `docs/01` (Q-01, Q-02, Q-03, Q-06, Q-07, Q-12, Q-14, Q-18, Q-21) remain open**; **Q-05 (10-minute hold)** and **Q-11 (SSLCOMMERZ sandbox)** are resolved.
>
> This document does **not** assume answers to the open questions. It does two things:
> 1. States the **domain invariants** that must hold under *any* valid answer to those questions.
> 2. Enumerates the **business policies that must be decided**, with the consequences of each choice.
>
> No technology, framework, storage engine, API shape, or database schema is chosen here. Where a mechanism is described, it is described as a *behavioural guarantee*, not an implementation.

---

## 0. Purpose and reading guide

### 0.1 What this document is for

It defines the railway booking domain precisely enough that:

- engineers can reason about correctness **before** choosing a stack;
- product owners can see exactly which decisions they still owe;
- QA can derive test cases from invariants rather than from screens.

### 0.2 Tags

| Tag | Meaning |
| --- | --- |
| ✅ **Confirmed** | Traceable to an approved source (`AGENTS.md` / `docs/01` facts). Very few items qualify. |
| 🟡 **Proposed default** | A defensible convention, offered to speed decisions. **Not approved.** Must be accepted or overridden. |
| ❓ **Open decision** | A genuine business decision that cannot be derived. Recorded, not invented. |

### 0.3 Two different kinds of rule

This distinction is the backbone of the document:

| Kind | Definition | Who decides | Can it be deferred? |
| --- | --- | --- | --- |
| **Invariant** (`INV-xx`) | A correctness property of the domain. If violated, the system is broken regardless of business policy. | Engineering — non-negotiable | No |
| **Business policy** (`BR-xx` / `D-xx`) | A commercial or operational choice. Several answers may be legitimate. | Product owner | Temporarily, but blocks the affected feature |

> Example: *"A seat may not be sold twice for the same segment"* is an **invariant**. *"Cancellation before 48 hours refunds 75%"* is a **policy**.

### 0.4 Numbering

`INV` invariants · `BR` business rules · `E` worked examples · `F` failure scenarios · `D` decisions required.

---

## 1. Ubiquitous language

Ambiguity here causes most booking-system defects, so terms are fixed.

| Term | Definition |
| --- | --- |
| **Station** | A physical location where trains stop and passengers may board or alight. Has a stable code and a timezone. |
| **Stop** | An occurrence of a station within a specific route/schedule, with an order position. |
| **Route** | The ordered sequence of stations a service traverses, with distances. Geography only — no times. |
| **Train** | The commercial identity of a service (number, name, category). Not a dated object. |
| **Schedule** | A timetable pattern for a train over a validity period: stop times, operating days, coach composition. |
| **Run** (service instance) | One concrete dated departure of a schedule. The unit that actually gets sold. Also called *train run* or *service date instance*. |
| **Service date** | The calendar date on which a run departs its **origin**. Boarding at a later stop may fall on a later calendar date. |
| **Segment** | The atomic unit of inventory: the stretch between two *consecutive* stops of a run. A run with `n` stops has `n-1` segments. |
| **Journey** | A contiguous range of segments from a boarding stop to an alighting stop. |
| **Coach** | A physical vehicle in a run's composition, belonging to exactly one travel class. |
| **Travel class** | A service level (e.g. sleeper, chair car, first class). Determines coach type and fare basis. |
| **Seat** | A numbered place (seat or berth) within a coach. The finest unit of allocation. |
| **Occupancy** | A claim by a booking or hold on a specific seat for a specific set of segments. |
| **Hold** | A temporary, expiring reservation of inventory that is not yet a confirmed booking. |
| **Booking** | The commercial record of a purchase: one journey, one or more passengers, one payment. |
| **Passenger** | A traveller within a booking, with their own seat assignment and ticket. |
| **Ticket** | The per-passenger travel entitlement derived from a confirmed booking. |
| **PNR / booking reference** | The human-usable identifier for a booking. |
| **Chart** | The final passenger-to-seat allocation published before departure (railway convention; see D-15). |

---

## 2. Stations, routes, stops, and schedules

### 2.1 Stations

**BR-2.1** 🟡 A station has a code that is unique and stable, a display name, a timezone, and a geographic position.

**BR-2.2** 🟡 Station codes are immutable once used in a published schedule. Renaming a station's display name must not change its code.

**BR-2.3** ❓ Whether a station can be deactivated while referenced by future schedules is undecided (D-04). Recommended default: deactivate for new schedules, preserve for historical ones.

**BR-2.4** ❓ Station name matching for search (exact, prefix, fuzzy, alias) is undecided (D-05). This affects search quality, not correctness.

### 2.2 Routes and stops

**BR-2.5** 🟡 A route is an ordered, duplicate-free sequence of at least two stations. Order is meaningful; reversing a route produces a different route (or a different direction of the same physical line).

**BR-2.6** 🟡 Distances between consecutive stops are cumulative and monotonic. Distance is used for fare computation only if the fare model requires it (see D-12).

**BR-2.7** ❓ Whether a route may contain the same station twice (loop/circular services) is undecided (D-06). **Recommended default: not supported in v1.** Supporting loops changes segment identity and must be decided before the inventory model is fixed.

**BR-2.8** ❓ Whether a passenger may break their journey at an intermediate stop and resume later (stop-over) is undecided (D-07). **Recommended default: not supported in v1.**

### 2.3 Schedules

**BR-2.9** 🟡 A schedule binds: a train, a route, per-stop arrival/departure times, a day-offset per stop, a validity window (from/to dates), a set of operating days, and a coach composition.

**BR-2.10** 🟡 Times are stored as **local time at the stop plus a day offset from the origin's service date**. This representation is mandatory because a run can cross midnight and multiple timezones.

> **E-01 — Day offset.**
> Train 101 departs A at 23:40 on 1 March and reaches C at 01:15.
> C's stop time is `01:15` with **day offset +1**. The journey's service date is **1 March**; C is reached on **2 March**.
> Any rule that says "departure date" must state *which* departure — origin service date or boarding-stop date. Conflating them is a classic defect.

**BR-2.11** ❓ Operating-day semantics are undecided (D-08): daily, explicit weekday sets, "except dates", or a pattern language. Recommended default: explicit weekday set plus a date-exception list.

**BR-2.12** 🟡 A schedule change must not silently rewrite already-published runs that have bookings. Changing a schedule after sales open requires an explicit migration policy (D-09).

**BR-2.13** ❓ Whether multiple schedules for the same train may overlap in validity is undecided (D-09). Recommended default: overlap is rejected at publication.

---

## 3. Trains, operating dates, and service instances

**BR-3.1** 🟡 A **train** is a template. A **run** is the sellable instance. Bookings always reference a run, never a train or schedule directly.

**BR-3.2** 🟡 A run exists for a service date if and only if the schedule is valid on that date **and** the date matches the operating-day rule **and** the date is not excepted.

**BR-3.3** 🟡 Runs are materialised (created) ahead of sale. A run has a lifecycle: *planned → open for sale → closed for sale → departed → completed / cancelled*.

**BR-3.4** ❓ How far ahead runs are materialised and sales open is undecided (D-10). This is the **advance booking window** and directly affects capacity planning.

**BR-3.5** ❓ The **booking cut-off** before departure is undecided (D-11). Recommended default: sales close at a fixed offset before departure from the boarding stop. The offset must be a configured policy, never hard-coded.

**BR-3.6** ❓ Whether a run can be cancelled by the operator after sales open is undecided (D-13). If yes, it requires a distinct refund path (see §12.6) and is **not** the same as a passenger cancellation.

**BR-3.7** 🟡 A run's coach composition is fixed once sales open. Composition changes after sales require a migration policy (D-14).

> **Why runs are separate from schedules:** a schedule says "this train runs Mon/Wed/Fri in March". A run says "the Wednesday 4 March departure, with these coaches, this inventory, and these bookings". Inventory, holds, and occupancy attach to the **run**.

---

## 4. Journey segments — the core abstraction

This is the single most important modelling idea in the domain. Everything about availability, holds, and cancellation depends on it.

### 4.1 Definition

Given a run with stops indexed `0 … n-1`:

- **Segment `k`** is the stretch from stop `k` to stop `k+1`, for `k = 0 … n-2`.
- A **journey** from stop `i` to stop `j` (with `i < j`) occupies the segment set `{ i, i+1, … , j-1 }`.

### 4.2 The overlap rule (INV-04)

Two journeys on the same run **overlap** if and only if their segment ranges intersect:

> journeys `(i₁, j₁)` and `(i₂, j₂)` overlap **⟺** `max(i₁, i₂) < min(j₁, j₂)`

They are **compatible** (may share a seat) when `j₁ ≤ i₂` or `j₂ ≤ i₁`.

**INV-04** ✅ *A seat may be occupied by at most one booking or active hold on any single segment.* This is the definition of "not double-selling" and is non-negotiable.

### 4.3 Why this matters

A naive model treats a seat as "sold or not sold" for a whole train. That **overbooks** and **under-sells** at the same time:

- **Overbooks**: it cannot express that a seat freed at C can be sold from C onward.
- **Under-sells**: it refuses valid partial-route bookings, wasting capacity.

Segment-level occupancy fixes both.

---

## 5. Coaches, classes, and seats

**BR-5.1** 🟡 A run has a coach composition: an ordered list of coaches, each with a travel class and a seat layout.

**BR-5.2** 🟡 A seat belongs to exactly one coach and therefore exactly one class. Seat labels (e.g. `S4-32`, `B2-14`) must be unique within a run.

**BR-5.3** ❓ Whether seat **selection** is mandatory, optional, or unavailable (class-level only) is undecided (D-15). This is a fundamental fork:
- **Seat-level**: availability is per seat per segment; assignment is immediate.
- **Class-level**: availability is a count per class per segment; seat assignment happens later (at charting). This changes the entire availability model.

**BR-5.4** ❓ Whether a group must be seated **contiguously** is undecided (D-16). Recommended default: no contiguity requirement in v1, but expose it as a preference.

**BR-5.5** ❓ Berth/seat **preference** rules (lower berth, window, facing) and their allocation priority are undecided (D-17). These are policy-heavy and must not be invented.

**BR-5.6** ❓ Whether **quotas** exist (e.g. general, ladies, senior, concession, emergency) is undecided (D-18). If quotas exist, availability is no longer one pool per class — it is **per quota per class per segment**, and a seat may belong to one quota for part of the journey. This is a major scope decision.

**BR-5.7** ❓ Whether **waitlist / RAC-style** overbooking exists is undecided (D-19). If it does, the booking lifecycle gains states (`WAITLISTED`, `RAC`, `CONFIRMED_ON_CHART`) and the availability model must allow negative inventory under policy. **Recommended default: not supported in v1.** This single decision reshapes §9 and §14.

**BR-5.8** ❓ Whether **chart preparation** exists is undecided (D-20). If yes, seat assignment may be provisional until charting, and post-chart changes follow stricter rules.

---

## 6. Seat availability across non-overlapping segments

### 6.1 The availability question

> "Is seat `s` free for journey `(i, j)` on run `r`?"

**Answer:** seat `s` is available **iff** it has **no occupancy or active hold** on **any** segment in `{ i … j-1 }`.

This is a conjunction over segments, not a single flag.

### 6.2 Worked example

> **E-02 — Partial-route reuse.**
> Run R has stops **A(0) → B(1) → C(2) → D(3)**, so segments **S0 = A–B**, **S1 = B–C**, **S2 = C–D**.
> Coach C1 has seats 1–4. Current occupancy:
>
> | Seat | Occupied segments | Held by |
> | --- | --- | --- |
> | 1 | S0, S1 | Booking P1 (A→C) |
> | 2 | S1, S2 | Booking P2 (B→D) |
> | 3 | — | free |
> | 4 | S2 | Booking P3 (C→D) |
>
> Availability by journey:
>
> | Journey | Segments needed | Free seats | Explanation |
> | --- | --- | --- | --- |
> | A→B | S0 | 2, 3, 4 | Seat 1 is busy on S0; seat 2 is free on S0 (it is only busy from B). |
> | B→C | S1 | 3, 4 | Seats 1 and 2 are both busy on S1. |
> | C→D | S2 | 1, 3 | Seats 2 and 4 are busy on S2; seat 1 became free at C. |
> | A→C | S0, S1 | 3, 4 | Seats 1 and 2 blocked. |
> | B→D | S1, S2 | 3 | Seats 1, 2, 4 blocked. |
> | A→D | S0, S1, S2 | 3 | Only seat 3 is free on every segment. |
>
> **Key insight:** seat 1 is *simultaneously sold (A→C) and available (C→D)*. Any model that stores a single boolean per seat cannot represent this.

### 6.3 Party bookings

**INV-05** ✅ A multi-passenger booking is **all-or-nothing**. If a party of three needs three seats on `(i, j)` and only two are free, the booking **fails as a whole**. Partial confirmation is forbidden — it produces stranded passengers and unreconcilable payments.

**BR-6.1** 🟡 All passengers in one booking share the **same journey** `(i, j)` in v1.

**BR-6.2** ❓ Whether passengers in one booking may have **different journeys** (e.g. one alights early) is undecided (D-21). Recommended default: no.

**BR-6.3** 🟡 Availability is evaluated **per segment**, and the binding constraint is the **worst segment** — the one with the fewest free seats in the party's range.

### 6.4 Capacity invariant

**INV-06** ✅ For every run, class, and segment:
`confirmed occupancy + active holds ≤ physical capacity of that class`
unless waitlisting is explicitly enabled by policy (D-19), in which case the overbooking bound is itself a policy.

### 6.5 Availability is not a promise

**BR-6.4** 🟡 Displayed availability is **advisory and time-sensitive**. It must never be treated as a guarantee. Only a successful hold or confirmed booking reserves inventory. This must be reflected in user-facing wording.

---

## 7. Temporary holds and expiration

### 7.1 Purpose

A hold prevents the seat from being sold to someone else while the passenger completes checkout. Without holds, users lose seats between selection and payment, which is both unfair and commercially damaging.

### 7.2 Rules

**BR-7.1** 🟡 A hold records: run, seats, segment range, owning session/user, creation time, expiry time, and state (`ACTIVE`, `EXPIRED`, `CONSUMED`, `RELEASED`).

**BR-7.2** ✅ A hold has a **10-minute TTL**, configurable, measured from creation. This is the approved value for this release (D-22).

**BR-7.3** 🟡 Expiry is evaluated against **server time**, never client time. Client clocks are untrusted.

**BR-7.4** ✅ An expired hold **must not prevent a new reservation**. It is treated as reclaimable at the expiry instant: a conflicting attempt reclaims the expired lock and retries once, so the seat becomes available without waiting for the sweeper. The sweeper is an optimisation, not the source of truth. See `docs/05` §10.3 and §11.4 for the storage-level mechanism.

**BR-7.5** 🟡 A hold is **consumed** exactly once, when it converts into a confirmed booking. Consuming a hold and confirming the booking must be **atomic**: either both happen or neither does.

**BR-7.6** ✅ The hold is **not extended** when payment is initiated (D-23). If payment completes after expiry:
- if the seat is still free, the booking confirms normally;
- if the seat was reassigned, the booking enters `PAYMENT_CONFLICT`, no ticket is issued, a reconciliation case is created, and a **manual refund obligation** is raised for support (D-36). No automatic refund is issued in this iteration.

**BR-7.7** ❓ Whether a user may hold multiple bookings concurrently, and any per-user cap, is undecided (D-24). Recommended default: cap concurrent active holds to prevent inventory hoarding.

> **E-03 — Hold expiry race.**
> 10:00:00 — User selects seat 3 (A→D). Hold created, TTL 10 min → expires 10:10:00.
> 10:09:40 — User submits payment. Provider is slow.
> 10:10:00 — Hold expires. Seat 3 becomes sellable to another user.
> 10:10:05 — Another user holds and confirms seat 3.
> 10:10:20 — The first payment succeeds and validates.
>
> The first booking cannot be confirmed: the seat is gone. It enters `PAYMENT_CONFLICT`; a reconciliation case and a manual refund obligation are created. The passenger is notified. **No ticket is issued and no automatic refund occurs.**
> **This race is guaranteed to occur in production and is handled by policy, not by luck.**

---

## 8. Booking lifecycle and status transitions

### 8.1 Separate state machines

Three lifecycles must be modelled **independently** and reconciled:

| Machine | States (proposed) |
| --- | --- |
| **Booking** | `DRAFT` → `PENDING_PAYMENT` → `CONFIRMED` → `COMPLETED` / `CANCELLED` / `EXPIRED` / `FAILED`; plus `PAYMENT_CONFLICT` |
| **Payment** | `INITIATED` → `PENDING` → `VALIDATED` → `CAPTURED`; plus `FAILED`, `CANCELLED`, `EXPIRED`. Immediate capture (`D-35`); refund is its own lifecycle (`BR-11.8`) tracked in `refunds`, so `REFUNDED` is not a payment state |
| **Ticket** | `NOT_ISSUED` → `ISSUED` → `VOIDED` / `REISSUED` |

**Why separate:** a booking can be confirmed while a refund is processing; a payment can be captured while confirmation is still retrying. Collapsing them into one status creates unresolvable "paid but not booked" ambiguity.

### 8.2 Transition table

| From | To | Guard / trigger |
| --- | --- | --- |
| `DRAFT` | `PENDING_PAYMENT` | All seats held successfully; passenger details valid. |
| `DRAFT` | `EXPIRED` | User abandons; no hold. |
| `PENDING_PAYMENT` | `CONFIRMED` | Payment captured **and** hold consumed **and** tickets issued. |
| `PENDING_PAYMENT` | `FAILED` | Payment definitively failed; hold released. |
| `PENDING_PAYMENT` | `EXPIRED` | Hold expired before payment was captured, and no payment attempt is in flight. |
| `PENDING_PAYMENT` | `PAYMENT_CONFLICT` | Payment captured after expiry, but the seat was reassigned. Reconciliation case and manual refund obligation created. |
| `PAYMENT_CONFLICT` | `CANCELLED` | Manual refund completed by support; no ticket was ever issued. |
| `CONFIRMED` | `COMPLETED` | Journey date passed (or arrival reached). |
| `CONFIRMED` | `CANCELLED` | Passenger cancellation within policy window. |
| `CONFIRMED` | `CANCELLED` | Operator cancels the run (separate reason code). |
| `CONFIRMED` | `PARTIALLY_CANCELLED` | Some passengers cancelled (if D-25 allows). |
| `CANCELLED` / `COMPLETED` / `EXPIRED` / `FAILED` | — | **Terminal.** No further transitions. |

**INV-07** ✅ Transitions occur only along the edges above. Terminal states are immutable. Any correction to a terminal record is a **new record** (e.g. a rebooking), never an edit.

### 8.3 Confirmation invariant

**INV-08** ✅ A booking may be `CONFIRMED` **only if all three hold simultaneously**:
1. payment is `CAPTURED` (or an explicitly approved pay-later policy applies — D-26);
2. occupancy for every passenger's seat and segment is recorded;
3. a ticket exists for every passenger.

Any violation is a **reconciliation incident**, not a normal state.

> **E-04 — Why three-way consistency matters.**
> A crash between "payment captured" and "tickets issued" leaves: payment `CAPTURED`, booking `PENDING_PAYMENT`, no ticket.
> If the system only tracked booking status, this would be invisible. With three machines, reconciliation can find exactly this combination and repair it (retry issuance) or reverse it (refund).

---

## 9. Passenger information and ticket generation

### 9.1 Passenger data

**BR-9.1** 🟡 Each passenger records at minimum: full name, age or date of birth, and a passenger category (adult/child/infant — D-27).

**BR-9.2** ❓ Whether gender is required is undecided (D-28). In many railway systems it drives berth allocation and quota eligibility; capturing it "just in case" conflicts with data-minimisation principles. **Do not collect it until a rule requires it.**

**BR-9.3** ❓ Whether government ID is required, and at which point it is verified, is undecided (D-29).

**BR-9.4** 🟡 Passenger data belongs to the **booking**, not to a reusable global traveller profile, unless profiles are explicitly approved (D-30). This keeps historical bookings faithful even if a profile changes later.

**BR-9.5** 🟡 A passenger's name on the ticket is immutable after confirmation except through a formal correction process (D-31).

### 9.2 Ticket generation

**BR-9.6** ✅ A ticket is generated **only** for a confirmed booking. Generating a ticket before payment is a defect.

**BR-9.7** 🟡 Ticket generation is **idempotent**: generating twice for the same passenger produces the same ticket identity, not a duplicate.

**BR-9.8** 🟡 A ticket encodes: booking reference, passenger identity, run, journey `(i, j)`, coach/seat, class, service date, and a verification artefact (e.g. a signed code — format undecided, D-32).

**BR-9.9** ❓ Ticket **delivery** channel (on-screen, email, PDF, wallet, SMS) is undecided (D-33).

**BR-9.10** 🟡 A ticket is valid only for the journey it encodes. It confers no right to travel beyond the alighting stop or before the boarding stop.

**BR-9.11** ❓ Whether tickets are transferable is undecided (D-34). Recommended default: **no** — transferability complicates identity, fraud, and refunds.

---

## 10. Payment confirmation and idempotency

### 10.1 The core problem

Networks fail. Clients retry. Providers deliver duplicate callbacks. Without idempotency, every retry risks a second charge or a second booking.

**INV-09** ✅ **Every state-changing request that can move money or inventory carries an idempotency key.** Replaying the same key returns the original outcome; it never performs the operation twice.

**INV-10** ✅ **Provider callbacks are deduplicated by the provider's event identifier.** A callback delivered five times has the effect of one.

### 10.2 Rules

**BR-10.1** 🟡 The idempotency key is generated **client-side per booking attempt** and reused across retries of that attempt.

**BR-10.2** 🟡 The server stores key → outcome. A replay returns the stored outcome, including failures.

**BR-10.3** 🟡 A *different* key for the *same* seats is a **new attempt**, not a retry, and must re-evaluate availability.

**BR-10.4** 🟡 Payment capture uses a provider-level idempotency key derived from the booking attempt, so a retried capture cannot double-charge.

**BR-10.5** ❓ Whether capture is immediate or authorise-then-capture is undecided (D-35). Authorise-then-capture is safer for the hold-expiry race but adds complexity.

**BR-10.6** ✅ A captured payment whose confirmation ultimately fails creates a reconciliation case and a **manual refund obligation**. No ticket is issued and no automatic refund is made in this iteration (D-36). Money is never left untracked: the obligation has an owner, a status, and an age.

> **E-05 — Idempotent retry.**
> Client sends `POST /bookings` with key `K1`. The response is lost to a network timeout.
> Client retries with `K1`.
> Server sees `K1` already completed → returns the **same booking reference**. No second booking, no second charge.
> If the client had instead generated `K2`, the system would treat it as a new attempt and could create a duplicate booking (see §13).

### 10.3 Event ordering

**BR-10.7** 🟡 Payment events may arrive **out of order** (e.g. `captured` before `authorised`). State transitions must be **monotonic**: a later-stage event may not be overwritten by an earlier-stage one.

**BR-10.8** 🟡 Unknown or unexpected provider events are stored and flagged for reconciliation, never silently dropped.

---

## 11. Cancellation and refunds

### 11.1 Scope

**BR-11.1** ❓ Whether cancellation is the **only** post-booking operation, or whether changes (date/class/passenger) are also allowed, is undecided (D-25). If changes are allowed, the recommended model is **cancel + rebook as one atomic operation**, so inventory and money stay consistent.

**BR-11.2** 🟡 Cancellation is permitted only **before the cut-off** for the affected journey (D-37). After cut-off, cancellation is refused with a clear reason.

**BR-11.3** 🟡 A cancellation **releases exactly the cancelled passengers' segments**. Other passengers and other segments are untouched.

### 11.2 Partial cancellation

**BR-11.4** ❓ Whether partial cancellation (some passengers, or a shorter journey) is allowed is undecided (D-38). If allowed:

> **E-06 — Partial cancellation.**
> Booking has 2 passengers, both A→D, seats 3 and 4, paid 2 × 1200 = 2400.
> Passenger 1 cancels. Seat 3 is released for **all** segments S0–S2.
> Refund is computed on **passenger 1's fare only**: 1200 − fee.
> Passenger 2 remains confirmed on seat 4 for the full journey. The booking becomes `PARTIALLY_CANCELLED`.

### 11.3 Refund computation

**BR-11.5** ❓ The fee schedule (percentage or flat, by time window, by class) is undecided (D-39). It must be expressed as data/configurable policy, never hard-coded.

**BR-11.6** 🟡 Refund = amount paid for the cancelled portion − applicable fee, floored at zero.

**BR-11.7** ❓ Rounding rules (per passenger, per booking, currency precision) are undecided (D-40). Ambiguity here causes accounting mismatches.

**BR-11.8** 🟡 A refund is a **separate lifecycle** (`REQUESTED → APPROVED → PROCESSING → COMPLETED / FAILED`) and must be idempotent like any other money movement.

**BR-11.9** 🟡 Refund destination is the original payment method, processed through SSLCOMMERZ. Refund SLA remains undecided (D-41). Refunds caused by a payment-confirmation conflict are **manual** (D-36); no automatic refund is issued.

### 11.4 Operator-initiated cancellation

**BR-11.10** ❓ If a run is cancelled by the operator (D-13), the refund policy is **different** from passenger cancellation — typically full refund with no fee. This must be a distinct reason code so reporting and accounting can separate them.

### 11.5 No-show and post-departure

**BR-11.11** ❓ No-show handling is undecided (D-42). Recommended default: no refund after departure; the seat is not resold automatically unless a policy explicitly allows it.

### 11.6 Refund integrity

**INV-11** ✅ Total refunded for a booking may never exceed total captured for that booking. This must be enforced, not merely intended.

---

## 12. Duplicate booking prevention

Two distinct problems are often conflated. They need different mechanisms.

### 12.1 Technical duplicates (retries)

**INV-09** (above) handles these: the same attempt replayed returns the same booking.

### 12.2 Business duplicates (intentional repeats)

**BR-12.1** ❓ The definition of a "duplicate booking" is a **business decision** (D-43). Candidate definitions:
- same account + same run + same journey + same passenger, within a time window;
- same passenger identity + same run + overlapping segments;
- same payment instrument + same run.

**BR-12.2** 🟡 A booking that would place the **same passenger** on **overlapping segments of the same run** twice is almost certainly an error and should be blocked or require explicit confirmation.

**BR-12.3** 🟡 Booking the same run twice for **different passengers** is legitimate and must not be blocked.

**BR-12.4** ❓ Whether a soft warning or a hard block is used is undecided (D-43).

**BR-12.5** 🟡 If no stable passenger identity exists (no ID, guest booking), duplicate detection is necessarily heuristic and must not produce false hard blocks.

> **E-07 — Duplicate scenarios.**
> | Scenario | Verdict |
> | --- | --- |
> | Same user double-clicks "Pay" | **Technical duplicate** → idempotency returns one booking. |
> | Same user books A→C, then separately books B→D on the same run for themselves | **Overlapping segments** → likely block or warn (BR-12.2). |
> | Same user books two seats on A→D for themselves and a friend | **Different passengers** → allowed (BR-12.3). |
> | Same user books A→C on Monday's run and A→C on Tuesday's run | **Different runs** → allowed. |

---

## 13. Concurrent booking conflicts

### 13.1 The race

Two users can both be shown "seat 3 available" and both attempt to buy it. Availability checks are reads; only the **commit** decides the winner.

**INV-12** ✅ The system must behave **as if inventory operations were serialised** for the affected seats and segments. Two commits may never both succeed for the same seat and segment.

### 13.2 Required behaviour

**BR-13.1** 🟡 The winner is the **first commit**. The loser receives a **conflict**, not a silent failure, and is returned to seat selection with a clear message.

**BR-13.2** 🟡 A multi-seat booking acquires **all** required seats or **none**. It must not deadlock by acquiring them in inconsistent order (see BR-13.4).

**BR-13.3** 🟡 Conflict handling must be **bounded**: a fixed number of retries, then a clear failure. Infinite retry loops are forbidden.

**BR-13.4** 🟡 When multiple locks/rows are involved, they are acquired in a **deterministic global order** (e.g. by seat identifier) to avoid deadlock.

**BR-13.5** ❓ Whether the system may **pre-empt** a lower-priority hold (e.g. for accessibility needs) is undecided (D-44). Recommended default: no pre-emption in v1.

### 13.3 What "atomic" means here

**BR-13.6** 🟡 The check-and-reserve for a seat/segment must be a **single indivisible operation** at the storage layer. A read-then-write sequence with a gap is a defect, even if the gap is microseconds.

> **E-08 — Last-seat race.**
> Seat 3 is the only seat free on A→D.
> 12:00:00.100 — User X reads availability: seat 3 free.
> 12:00:00.120 — User Y reads availability: seat 3 free.
> 12:00:00.300 — X commits hold → succeeds.
> 12:00:00.310 — Y commits hold → **must fail** with `SEAT_UNAVAILABLE`.
> Y is shown "that seat was just taken" and offered alternatives. Y is **never** confirmed onto seat 3.

### 13.4 Cross-cutting conflicts

| Conflict | Required outcome |
| --- | --- |
| Hold vs hold | Exactly one wins per seat/segment. |
| Hold vs confirmation | Confirmation of a valid hold wins; an expired hold loses to a newer active claim. |
| Cancellation vs new booking | Released inventory becomes available only after the cancellation commits. |
| Admin inventory change vs sale | Admin cannot reduce capacity below confirmed occupancy (INV-06). |
| Payment callback vs user cancellation | Deterministic precedence defined by ADR-0015; never both applied. |

---

## 14. Failure scenarios and recovery rules

Each scenario states the **observable guarantee** the system must provide. Mechanisms are deliberately unspecified.

| ID | Scenario | Required behaviour |
| --- | --- | --- |
| **F-01** | Payment captured, confirmation crashes before tickets issue. | Reconciliation detects `CAPTURED` payment + `PENDING_PAYMENT` booking; retries confirmation idempotently. If the hold is gone and the seat was reassigned, creates a `PAYMENT_CONFLICT` case and a manual refund obligation. |
| **F-02** | Hold expires while payment is in flight. | The hold is not extended. If the seat is still free at confirmation, the booking confirms; otherwise it enters `PAYMENT_CONFLICT` with a manual refund obligation. The outcome is deterministic and no ticket is issued for a seat the passenger does not hold. |
| **F-03** | Client retries a booking request. | Same idempotency key → same booking; no duplicate charge (INV-09). |
| **F-04** | Provider sends the same callback repeatedly. | Deduplicated by event id; single effect (INV-10). |
| **F-05** | Availability changes between selection and commit. | Whole booking fails atomically; no partial seats (INV-05); user is offered alternatives. |
| **F-06** | Process dies mid-transaction. | Storage atomicity guarantees no half-written occupancy. On restart, no seat is both free and sold. |
| **F-07** | Refund request fails at the provider. | Refund stays `FAILED`/`PROCESSING`, is retried idempotently, and is visible to support. Never marked complete without provider confirmation. |
| **F-08** | Duplicate bookings created by a bug or a second key. | Detectable via reconciliation; cancelled/refunded under a documented policy (D-43). |
| **F-09** | Inventory drift (occupancy exists with no booking, or vice versa). | Reconciliation job flags and quarantines the seat/segment; it is not silently resold until resolved. |
| **F-10** | Admin edits a schedule/composition with live bookings. | Blocked or migrated under an explicit policy (D-09/D-14); never silently invalidates sold seats. |
| **F-11** | Clock skew between nodes. | Expiry and cut-offs use a single authoritative time source; skew beyond a threshold is an alertable condition. |
| **F-12** | Payment succeeds after the user abandoned or cancelled. | Treated as an orphan capture: a reconciliation case and manual refund obligation are created and the incident is recorded. No automatic refund. |
| **F-13** | User cancels while a confirmation is still settling. | Serialised by booking state; exactly one terminal outcome; money reconciles to that outcome. |
| **F-14** | Partial provider outage during peak sale. | Degrade safely: refuse new holds rather than accept unconfirmable ones; existing confirmed bookings unaffected. |

**INV-13** ✅ **No failure mode may leave money captured without either a confirmed ticket or a recorded refund obligation with an owner and an SLA.** This is the strongest guarantee in the document. In this iteration the obligation is discharged **manually**; automatic refund is out of scope.

---

## 15. Consolidated decision register

These are the **missing business decisions**. They are not invented here. "Recommended default" is a suggestion for discussion, **not an approved rule**.

### 15.1 Network and data

| ID | Decision needed | Why it matters | Blocking | Recommended default |
| --- | --- | --- | --- | --- |
| D-01 | Does the system own inventory or mirror an external source? | Entire consistency model. | **Yes** | Own inventory (self-contained). |
| D-02 | Where do stations/routes/schedules come from? | Data model and realism. | **Yes** | Curated seed dataset. |
| D-03 | Single operator or multi-operator catalogue? | Routing, fares, branding. | **Yes** | Single curated catalogue. |
| D-04 | Can stations be deactivated while referenced? | Referential integrity. | No | Deactivate, never delete. |
| D-05 | Station search matching rules. | UX only. | No | Prefix + alias. |
| D-06 | Loop/circular routes supported? | Segment identity. | No | No. |
| D-07 | Stop-over / break-of-journey allowed? | Ticket validity, refunds. | No | No. |

### 15.2 Schedules and sales windows

| ID | Decision needed | Why it matters | Blocking | Recommended default |
| --- | --- | --- | --- | --- |
| D-08 | Operating-day representation. | Run materialisation. | No | Weekday set + exceptions. |
| D-09 | Schedule changes after sales open. | Data integrity for sold seats. | **Yes** | Blocked once bookings exist. |
| D-10 | Advance booking window. | Capacity planning. | **Yes** | 60 days (example only). |
| D-11 | Booking cut-off before departure. | Cancellation/sales rules. | **Yes** | Configurable offset. |
| D-12 | Is distance used in fare computation? | Pricing model. | No | Only if fare model requires. |
| D-13 | Operator-initiated run cancellation supported? | Refund path. | **Yes** | Yes, with full refund. |
| D-14 | Composition changes after sales open. | Seat validity. | No | Blocked. |

### 15.3 Inventory and allocation

| ID | Decision needed | Why it matters | Blocking | Recommended default |
| --- | --- | --- | --- | --- |
| D-15 | Seat-level vs class-level allocation. | Core availability model. | **Yes** | Seat-level. |
| D-16 | Contiguous seating required for groups? | Allocation algorithm. | No | No. |
| D-17 | Berth/seat preference rules. | Allocation fairness. | No | Preferences only, no guarantee. |
| D-18 | Quotas (ladies/senior/concession/etc.). | Availability partitioning. | **Yes** | None in v1. |
| D-19 | Waitlist / RAC overbooking. | Lifecycle and inventory. | **Yes** | None in v1. |
| D-20 | Chart preparation / final allocation. | Post-booking changes. | No | No charting in v1. |
| D-21 | Different journeys within one booking. | Booking model. | No | Same journey only. |

### 15.4 Holds

| ID | Decision needed | Why it matters | Blocking | Recommended default |
| --- | --- | --- | --- | --- |
| D-22 | Hold TTL duration. | UX vs inventory lock-up. | No | **10 minutes (approved).** |
| D-23 | Hold behaviour when payment is in flight. | Money/seat consistency. | No (closed) | **No extension; payment after expiry goes to reconciliation + manual refund (approved).** |
| D-24 | Concurrent holds per user. | Anti-hoarding. | No | Small cap (e.g. 2). |

### 15.5 Booking and passengers

| ID | Decision needed | Why it matters | Blocking | Recommended default |
| --- | --- | --- | --- | --- |
| D-25 | Changes allowed beyond cancellation? | Lifecycle complexity. | **Yes** | Cancel only in v1. |
| D-26 | Pay-later / pay-on-board. | Confirmation invariant. | No | Not supported. |
| D-27 | Passenger categories and child/infant rules. | Fare and seat logic. | No | Adult/child only. |
| D-28 | Is gender required? | Privacy vs allocation. | No | Not collected unless a rule needs it. |
| D-29 | Is government ID required/verified? | Identity and fraud. | No | Not required in v1. |
| D-30 | Reusable traveller profiles. | Data model. | No | Not in v1. |
| D-31 | Name correction after confirmation. | Ticket integrity. | No | Formal process only. |
| D-32 | Ticket verification artefact format. | Fraud/validation. | No | Signed code. |
| D-33 | Ticket delivery channels. | Notifications. | No | On-screen + email. |
| D-34 | Ticket transferability. | Fraud, refunds. | No | Not transferable. |

### 15.6 Payments and refunds

| ID | Decision needed | Why it matters | Blocking | Recommended default |
| --- | --- | --- | --- | --- |
| D-35 | Immediate capture vs authorise-then-capture. | Hold-expiry race. | No (closed) | **Immediate capture (approved): SSLCOMMERZ hosted checkout captures; no separate authorisation API is used.** |
| D-36 | Captured payment when confirmation fails. | Money integrity. | No (closed) | **Reconciliation case + manual refund obligation; no automatic refund (approved).** |
| D-37 | Cancellation cut-off. | Policy. | **Yes** | Before departure. |
| D-38 | Partial cancellation allowed? | Refund model. | No | Yes, per passenger. |
| D-39 | Cancellation fee schedule. | Revenue and fairness. | **Yes** | Configurable windows. |
| D-40 | Rounding rules. | Accounting. | No | Per passenger, half-up. |
| D-41 | Refund destination and SLA. | Finance. | **Yes** | Original method. |
| D-42 | No-show policy. | Revenue, inventory. | No | No refund. |
| D-43 | Duplicate booking definition and action. | Fraud/support load. | No | Warn on overlap; block same passenger. |
| D-44 | Hold pre-emption (e.g. accessibility). | Fairness. | No | No pre-emption. |

> **Count of blocking decisions: 14** (D-01, D-02, D-03, D-09, D-10, D-11, D-13, D-15, D-18, D-19, D-25, D-37, D-39, D-41). These must be answered before the availability and booking model can be finalised. **D-22, D-23, D-35, and D-36 are now closed by product-owner decision.**

---

## 16. Invariants checklist (acceptance criteria)

These are testable properties, independent of business policy. Every one should become an automated test.

| ID | Invariant |
| --- | --- |
| INV-01 | A station code is unique and stable. |
| INV-02 | A run references exactly one schedule and one service date. |
| INV-03 | A run's segments are derived from its stop sequence, with `n-1` segments. |
| INV-04 | A seat is occupied by at most one booking/hold per segment. |
| INV-05 | Multi-passenger bookings are all-or-nothing. |
| INV-06 | `confirmed occupancy + active holds ≤ capacity` per run/class/segment (absent waitlisting). |
| INV-07 | Terminal booking states are immutable. |
| INV-08 | `CONFIRMED` ⟺ captured payment ∧ recorded occupancy ∧ issued tickets. |
| INV-09 | Replaying a request with the same idempotency key has no additional effect. |
| INV-10 | Duplicate provider callbacks have a single effect. |
| INV-11 | Total refunded never exceeds total captured. |
| INV-12 | Inventory decisions behave as if serialised. |
| INV-13 | No captured payment without a ticket or a recorded refund obligation with an owner and SLA. |
| INV-14 | Every money or inventory mutation is auditable. |
| INV-15 | Expiry and cut-offs use one authoritative clock. |

---

## 17. Traceability and next steps

### 17.1 Traceability to `docs/01`

| Discovery question | Addressed here |
| --- | --- |
| Q-01 / Q-02 (business model, inventory ownership) | D-01, D-02 |
| Q-03 (data source) | D-02 |
| Q-04 (seat selection) | D-15 |
| Q-05 (hold duration/release) | D-22, D-23 |
| Q-06 (changes after booking) | D-25, D-38 |
| Q-07 (refund policy) | D-37, D-39, D-41 |
| Q-11 (payments) | **Resolved:** SSLCOMMERZ sandbox only; manual refund on conflict (D-35, D-36 closed). |
| Q-12 (fare complexity) | D-12, D-18 |
| Q-13 (support authority) | Not yet modelled — see §17.3 |

### 17.2 What this document deliberately does **not** decide

- Technology, storage, or architecture.
- API shapes or data schemas.
- UI or notification design.
- Exact fee percentages, TTLs, or cut-off times (all are policy data).
- Quotas, waitlists, or charting (flagged as major open scope).

### 17.3 Gaps to close before architecture

1. **Resolve the 14 blocking decisions** in §15.
2. **Confirm or reject every 🟡 proposed default.** Silence is not approval.
3. **Decide the role of support agents** in overriding booking/payment state (carried over from Q-13). This affects the audit model and the booking state machine.
4. **Keep `docs/02` and `docs/04` in sync** with every decision closed here.
5. **Only then** implement; the invariants in §16 are design constraints, not suggestions.

> **Standing rule (from `AGENTS.md`):** no business rule in this document may be implemented until its corresponding decision is recorded as approved. Proposed defaults exist to accelerate that conversation, not to replace it.
