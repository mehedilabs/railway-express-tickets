# 07 — UI/UX Plan: Railway Ticket Booking System

| Field | Value |
| --- | --- |
| Document | UI/UX Plan |
| Project | Railway Ticket Booking System |
| Stage | 07 — Experience design (pre-implementation) |
| Status | **Proposed — requires approval** |
| Inputs | `docs/01`–`docs/05`, `docs/api/06-api-specification.md`, `docs/api/openapi.yaml`, ADR-0004, ADR-0005, ADR-0011, ADR-0013, ADR-0015 |
| Audience | Design, frontend, backend, QA, accessibility review, support operations |
| Last updated | 2026-11-30 |

> **Scope.** This document defines the **experience**: information architecture, navigation, page-by-page content and components, the four critical flows, state handling, responsive behaviour, accessibility, and the visual/design-system direction.
>
> **Explicitly out of scope.** No application code, no component implementations, no CSS, no API changes, and **no design library, CSS framework, icon set, or webfont is selected here**. Any such dependency requires an ADR and product-owner approval (`C-10`, `AGENTS.md`). Brand assets (logo, final palette, photography) are not produced here; §4.12 proposes a direction for approval.
>
> **Approval status.** The booking funnel, the 10-minute hold, and manual refunds are decided (ADR-0015). The REST contract is still *Proposed* (ADR-0011), and several business rules that change screens are open (§14). Where a screen depends on an undecided rule, the plan says what it does **meanwhile** rather than inventing the rule.

---

## 0. How to read this document

| Tag | Meaning |
| --- | --- |
| ✅ | Follows directly from an approved requirement, invariant, or accepted ADR |
| 🟡 | Provisional: the screen shape is stable, the policy or value is not |
| ❓ | The decision is missing; the screen or control is deliberately blocked |

**Sources of truth.** Requirements are `docs/02` (`FR-*`, `NFR-*`, `AC-*`), invariants and policies are `docs/03` (`INV-*`, `BR-*`, `D-*`), architecture is `docs/04`, storage is `docs/05`, the HTTP contract is `docs/api/06-api-specification.md` + `docs/api/openapi.yaml` (`EP-01`–`EP-59`), and journeys are `docs/01` §6 (`J-01`–`J-09`). Where this document and those disagree, **they win**.

**Conventions.** `→` means "leads to". `·` separates alternatives. Page ids are `P-nn` (passenger) and `A-nn` (admin/support); flow ids are `F-nn`. Money is always displayed from `amountMinor` (§4.9). Every page spec names the endpoint it calls and the requirements it satisfies, so a page cannot exist without a reason.

---

## 1. Principles and constraints

### 1.1 Design principles

Derived from the requirements, not from taste.

| # | Principle | Why (source) | What it changes in the UI |
| --- | --- | --- | --- |
| 1 | **The clock is visible, not implied** | A hold expires in 10 minutes and is never extended (`FR-302`, `FR-308`, `D-23`) | A persistent countdown appears from the moment a hold exists, with warnings at 2:00 and 0:30 |
| 2 | **Availability is advisory, never a promise** | `FR-107`, `BR-6.4` | Results carry an "as of" timestamp and a refresh action; no "guaranteed" language anywhere |
| 3 | **Money is never silently lost** | `INV-13`, `FR-506`, `FR-809` | Every captured-but-unconfirmed outcome shows a reference, an explanation, and a refund obligation — never a generic error |
| 4 | **One decision per screen** | `NFR-503`, group-booking journey `J-03` | The funnel advances one question at a time on mobile; nothing asks for payment and passenger data together |
| 5 | **Errors state the fix, not the fault** | `NFR-503` | Copy formula in §4.11: what happened → what it means → what to do next |
| 6 | **Admin actions show their blast radius** | `R-02`, `FR-1009`, `FR-1010`, `INV-06` | Irreversible actions require an impact summary and typed confirmation (§6.10) |
| 7 | **Accessible by construction** | `NFR-501`, `NFR-502` | Seat selection has a non-visual equivalent; timers announce politely; no colour-only status |
| 8 | **Mobile-first, desk-complete** | `NFR-501`, `Q-19` | Passenger journeys are designed at 360 px first; admin is desktop-first with a defined minimum width |

### 1.2 Constraints that shape the interface

| Constraint | Source | UI consequence |
| --- | --- | --- |
| No raw card data ever enters the app | `NFR-304`, `C-02` | Payment is a full-page hand-off to the gateway; the app never renders card fields |
| Gateway callback URLs ≤ 255 characters | `ADR-0005`, `docs/04` §10.10 | The return route is short and fixed: `/pay/return` |
| A browser redirect never confirms a booking | `FR-510` | The return page is a **status viewer**, not a confirmation; it polls the API |
| Single language and single currency | `C-05`, `Q-19` | Copy is English-only; money is BDT-only; no language switcher |
| Station-local time with explicit day offset | `NFR-504`, `Q-27` | Every time is rendered in the station's zone with a `+1 day` marker |
| Server owns expiry and cut-off | `FR-303`, `INV-15` | Countdowns are seeded from server responses and re-synced, never computed from the device clock |
| Deny-by-default authorization | `NFR-303`, `R-01` | Hidden navigation is a convenience only; every page still handles `403` |
| No unapproved dependencies | `C-10` | Design system is token-driven and built in-repo (§4.1) |

### 1.3 What the frontend owns

| Owns | Must not own |
| --- | --- |
| Rendering every page in this document | Price computation, availability decisions, seat allocation |
| Usability-only form validation (server is authoritative) | Authorization decisions |
| Accessibility and error presentation | Payment confirmation |
| Session-aware navigation and route guards (UX only) | Any gateway credential or secret |
| Displaying day offsets and station-local times | Retry logic that could duplicate a charge |

*(Source: `docs/04` §4.)*

---

## 2. People and surfaces

### 2.1 Personas to primary task

| Persona (`docs/01` §4) | Primary task | Surface | Success looks like |
| --- | --- | --- | --- |
| Individual passenger | Find and book quickly | Public web, mobile | Confirmation with a reference in under 3 minutes |
| Group/family booker | Book 2–9 passengers without error | Public web, mobile | One hold, one payment, one reference, every seat assigned |
| Returning passenger | Retrieve, cancel, re-read a ticket | Account area | Booking found in one tap; refund state clear |
| Support agent | Resolve money/seat exceptions | Support console | Case resolved with an auditable trail |
| Operations administrator | Make inventory sellable, safely | Admin console | A published, priced, open run with zero accidental changes |
| Finance user | Reconcile and export | Admin console | Numbers match captured payments |
| System administrator | Manage access | Admin console | Role changes audited, no lock-out |
| Auditor | Prove what happened | Admin console (read-only) | Immutable trail, exportable |

### 2.2 Role to surface matrix

| Surface | Guest | Passenger | Support | Ops Admin | Finance | Sys Admin | Auditor |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Public search + availability | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — |
| Booking funnel | 🟡 `Q-08` | ✅ | — | — | — | — | — |
| My bookings | 🟡 `Q-08` | ✅ | — | — | — | — | — |
| Support console | — | — | ✅ | ✅ | ✅ read | ✅ | ✅ read |
| Catalogue admin | — | — | — | ✅ | — | 🟡 see note | — |
| Reports | — | — | — | ✅ | ✅ | ✅ | ✅ |
| Audit | — | — | 🟡 `Q-20` | 🟡 `Q-20` | — | ✅ | ✅ |
| Users and roles | — | — | — | — | — | ✅ | — |

*(Source: `docs/02` §3. `🟡` rows are the same open decisions recorded there.)*

> **Cross-document discrepancy — catalogue access for `SYS_ADMIN`.** `docs/02` §3 grants *Manage stations/trains/routes*, *Manage schedules/composition*, and *Open/close sales* to **Ops Admin only**, so this matrix marks the catalogue as unavailable to Sys Admin. `docs/api/06` §3, however, lists `SYS_ADMIN` on `EP-35`–`EP-52`. Until the two agree, the console **hides** catalogue navigation from Sys Admin and every catalogue page still handles `403`; no server rule is assumed. Resolving this is an open item (§14).

### 2.3 Contexts of use

| Context | Implication |
| --- | --- |
| Phone on mobile data, one hand, in a hurry | Primary passenger target. Sticky primary action, large targets, minimal typing |
| Shared/family device | No passenger profile storage; contact details are per booking (`BR-9.4`) |
| Support agent with two monitors, high volume | Dense tables, keyboard shortcuts, no modal for read-only detail |
| Ops admin making an irreversible change | Deliberate friction: summary, confirmation, audit notice |
| Screen-reader or keyboard-only user | Full parity on the funnel and on seat selection (`NFR-502`) |

---

## 3. Information architecture

### 3.1 Sitemap

```mermaid
flowchart TB
  subgraph PUB["Public — no session required"]
    HOME["P-01 Home and search"]
    RES["P-02 Search results"]
    JRN["P-03 Journey and class"]
    SEAT["P-04 Seat selection"]
    RET["P-12 Retrieve by reference"]
    HELP["P-15 Help and policies"]
  end

  subgraph AUTH["Authentication"]
    LOGIN["P-14a Sign in"]
    REG["P-14b Register"]
    FORGOT["P-14c Forgot password"]
    RESET["P-14d Reset password"]
  end

  subgraph FUNNEL["Booking funnel — hold-scoped"]
    PAX["P-05 Passenger details"]
    REVIEW["P-06 Review and pay"]
    HANDOFF["P-07 Gateway hand-off"]
    RETURN["P-08 Payment return"]
    DONE["P-09 Confirmation"]
  end

  subgraph ACCT["Account"]
    HIST["P-10 Booking history"]
    DETAIL["P-11 Booking detail and ticket"]
    CANCEL["P-13 Cancel booking"]
  end

  subgraph STAFF["Admin and support console"]
    DASH["A-02 Dashboard"]
    CAT["A-03 to A-07 Catalogue and schedules"]
    RUN["A-08 to A-10 Runs, inventory, sales"]
    SUP["A-11 to A-15 Bookings, cases, refunds"]
    REP["A-16 Reports"]
    AUD["A-17 Audit"]
    USR["A-18 Users and roles"]
    SET["A-19 Settings"]
  end

  HOME --> RES --> JRN --> SEAT --> PAX --> REVIEW --> HANDOFF --> RETURN --> DONE
  HOME --> RET
  HOME --> LOGIN
  LOGIN --> REG
  LOGIN --> FORGOT --> RESET
  LOGIN --> HIST
  HIST --> DETAIL --> CANCEL
  DONE --> DETAIL
  LOGIN --> DASH
  DASH --> CAT
  DASH --> RUN
  DASH --> SUP
  DASH --> REP
  DASH --> AUD
  DASH --> USR
  DASH --> SET
```

### 3.2 Passenger route table

| ID | Route | Page | MVP |
| --- | --- | --- | --- |
| P-01 | `/` | Home and journey search | ✅ |
| P-02 | `/search?from=&to=&date=&passengers=` | Search results | ✅ |
| P-03 | `/journeys/{runId}?from=&to=` | Journey detail and class selection | ✅ |
| P-04 | `/journeys/{runId}/seats?from=&to=&class=&passengers=` | Seat selection | 🟡 `D-15` |
| P-05 | `/checkout/{holdId}/passengers` | Passenger details | ✅ |
| P-06 | `/checkout/{holdId}/review` | Review and pay | ✅ |
| P-07 | `/checkout/{holdId}/pay` | Gateway hand-off | ✅ |
| P-08 | `/pay/return?status=&ref=` | Payment return and polling | ✅ |
| P-09 | `/bookings/{bookingId}/confirmed` | Confirmation | ✅ |
| P-10 | `/bookings` | Booking history | 🟡 `Q-08` |
| P-11 | `/bookings/{bookingId}` | Booking detail and ticket | ✅ |
| P-12 | `/retrieve` | Retrieve by reference | 🟡 `Q-08`, `Q-28` |
| P-13 | `/bookings/{bookingId}/cancel` | Cancellation quote and confirm | ✅ |
| P-14 | `/login`, `/register`, `/forgot-password`, `/reset-password` | Authentication | 🟡 `Q-08` |
| P-15 | `/help`, `/help/cancellation`, `/help/payments`, `/status` | Help, policies, service status | ✅ |
| P-16 | `/not-found`, `/error`, offline shell | System states | ✅ |

### 3.3 Admin and support route table

| ID | Route | Page | Roles |
| --- | --- | --- | --- |
| A-01 | `/admin/login` | Staff sign-in | All staff 🟡 MFA |
| A-02 | `/admin` | Operations dashboard | Support, Ops, Finance, Sys, Auditor |
| A-03 | `/admin/stations`, `/admin/stations/{code}` | Stations | Ops, Sys |
| A-04 | `/admin/trains`, `/admin/trains/{id}` | Trains | Ops, Sys |
| A-05 | `/admin/routes`, `/admin/routes/{id}` | Routes and stop sequence | Ops, Sys |
| A-06 | `/admin/schedules`, `/admin/schedules/{id}` | Schedules | Ops, Sys |
| A-07 | `/admin/schedules/{id}/publish` | Publish checklist | Ops, Sys |
| A-08 | `/admin/runs` | Runs | Ops, Sys, Finance read |
| A-09 | `/admin/runs/{runId}` | Run workspace (tabs) | Ops, Sys |
| A-10 | `/admin/runs/{runId}/cancel` | Run cancellation | Ops 🟡 `D-13` |
| A-11 | `/admin/bookings` | Booking lookup | Support, Ops, Finance, Sys, Auditor |
| A-12 | `/admin/bookings/{bookingId}` | Booking 360 and timeline | Same as A-11 |
| A-13 | `/admin/cases` | Reconciliation queue | Support, Ops, Finance, Sys |
| A-14 | `/admin/cases/{caseId}` | Case detail and manual refund | Same as A-13 |
| A-15 | `/admin/refunds` | Refund approval queue | Finance 🟡 `Q-13`, `Q-32` |
| A-16 | `/admin/reports/sales`, `/admin/reports/occupancy` | Reports | Ops, Finance, Sys, Auditor 🟡 `Q-17` |
| A-17 | `/admin/audit` | Audit trail | Auditor, Sys 🟡 `Q-20` |
| A-18 | `/admin/users` | Users and roles | Sys 🟡 no FR |
| A-19 | `/admin/settings` | Operational settings | Sys 🟡 no FR |

### 3.4 Navigation models

| Surface | Pattern | Rationale |
| --- | --- | --- |
| Passenger, mobile (`< 768`) | Top app bar (logo, account) + **bottom navigation** with three items: Search · My bookings · Help | Thumb reach; the funnel hides bottom nav and uses a sticky action bar instead |
| Passenger, tablet/desktop (`≥ 768`) | Top header: logo, primary links, account menu; footer with policy links | Standard, predictable |
| Booking funnel | **Linear stepper** (Search → Seats → Passengers → Payment) with a back control that never discards a hold silently | `J-02`–`J-04`; abandonment is expensive |
| Admin console | Persistent left sidebar, grouped: **Sell** (catalogue, schedules, runs) · **Resolve** (bookings, cases, refunds) · **Understand** (reports, audit) · **Administer** (users, settings) | Task grouping matches `J-06`–`J-08` |
| Admin, narrow (`< 1024`) | Sidebar collapses to a menu button; tables become card lists | Console is desktop-first, but must remain usable on a tablet |

**Navigation rules**

1. The funnel is **modal to the journey**: leaving it warns once if an active hold exists, and offers "Keep my seats" (stay) or "Release seats" (leave). Releasing calls `EP-13` so the seats go back on sale rather than waiting out the 10-minute timer. 🟡 Copy requires approval.
2. Back navigation inside the funnel is safe: holds are server-side, so returning to P-04 preserves the selection until `expiresAt`.
3. Never auto-redirect the user away from a form because a timer expired; disable the primary action and explain (§8.6).
4. Deep links into `/checkout/*` without a valid hold render P-16's "hold expired" variant, not a blank screen.
5. Admin pages never hide the current section on reload; filters live in the URL so a view is shareable.

### 3.5 URL and state rules

| Rule | Detail |
| --- | --- |
| Search state in the URL | `from`, `to`, `date`, `passengers`, `class`, `sort` — shareable and back-button safe |
| Cursor pagination | `?cursor=` only; never `page=` |
| Filters on admin tables | Serialised in the query string; "Clear filters" removes them all |
| No PII in URLs | Never put email, phone, passenger name, or `verification` in a path or query that appears in logs |
| Callback route fixed | `/pay/return` — must stay under the gateway's 255-character limit (`ADR-0005`) |
| Trailing slash | Redirect to the canonical form |

### 3.6 Journey to screen map

| Journey (`docs/01` §6) | Screens |
| --- | --- |
| J-01 Search and compare | P-01 → P-02 |
| J-02 Select journey, class, seats | P-03 → P-04 |
| J-03 Enter passenger details | P-05 |
| J-04 Pay and receive confirmation | P-06 → P-07 → P-08 → P-09 |
| J-05 View and manage a booking | P-10 → P-11 → P-13, P-12 |
| J-06 Resolve a payment or refund exception | A-11 → A-12 → A-13 → A-14 → A-15 |
| J-07 Publish a schedule and fares | A-05 → A-06 → A-07 → A-09 |
| J-08 Monitor sales and inventory | A-02 → A-08 → A-09 → A-16 |
| J-09 Account lifecycle | P-14 |

---

## 4. Design system

### 4.1 Foundations and governance

| Aspect | Decision |
| --- | --- |
| Implementation model | **Design tokens** (CSS custom properties) + in-repo components. No UI kit is adopted in this release |
| Third-party UI dependencies | Not permitted without an ADR (`C-10`). This includes component libraries, CSS frameworks, icon packs, date pickers, and webfonts |
| Framework | Next.js + React + TypeScript is the approved frontend (`docs/04` §6.3); the design system must not assume any other runtime |
| Evaluation criteria for any future library | Accessibility conformance, bundle cost, theming via tokens, SSR support, licence, maintenance, and exit cost |
| Token naming | `--{category}-{role}-{variant}` e.g. `--color-text-muted`, `--space-4`, `--radius-md` |
| Source of truth | Tokens are versioned with the app; every visual value in production must come from a token |
| Theming | One light theme in v1. Dark mode is 🟡 and not built until approved |

### 4.2 Colour

Semantic tokens only; components never reference raw hex values. Values below are **provisional** (🟡 brand approval pending) and were contrast-checked against WCAG 2.2 AA.

| Token | Value | Use |
| --- | --- | --- |
| `--color-brand` | `#0E5A73` | Primary actions, active nav, focus accent |
| `--color-brand-strong` | `#0A4557` | Pressed/hover on primary |
| `--color-brand-soft` | `#E6F1F4` | Selected rows, subtle highlights |
| `--color-ink` | `#0F172A` | Headings, primary text |
| `--color-text` | `#334155` | Body text |
| `--color-text-muted` | `#64748B` | Secondary metadata |
| `--color-surface` | `#FFFFFF` | Page and card background |
| `--color-surface-alt` | `#F8FAFC` | Page background behind cards |
| `--color-border` | `#CBD5E1` | Decorative dividers |
| `--color-border-strong` | `#64748B` | Input borders, meaningful boundaries |
| `--color-success` | `#166534` | Confirmed, completed, paid |
| `--color-success-surface` | `#F0FDF4` | Success banners |
| `--color-warning` | `#B45309` | Hold expiring, provisional, attention |
| `--color-warning-surface` | `#FFFBEB` | Warning banners |
| `--color-danger` | `#B91C1C` | Failed, conflict, destructive |
| `--color-danger-surface` | `#FEF2F2` | Error banners |
| `--color-info` | `#1D4ED8` | Neutral informational messages |
| `--color-info-surface` | `#EFF6FF` | Info banners |
| `--color-focus` | `#1D4ED8` | Focus ring (2 px + 2 px offset) |

**Measured contrast (AA requires 4.5:1 for text, 3:1 for UI boundaries):**

| Pair | Ratio | Grade |
| --- | --- | --- |
| `#0E5A73` on `#FFFFFF` | 7.70 | AAA |
| `#FFFFFF` on `#0E5A73` | 7.70 | AAA |
| `#334155` on `#FFFFFF` | 10.35 | AAA |
| `#64748B` on `#FFFFFF` | 4.76 | AA |
| `#166534` on `#FFFFFF` | 7.13 | AAA |
| `#B45309` on `#FFFFFF` | 5.02 | AA |
| `#B91C1C` on `#FFFFFF` | 6.47 | AA |
| `#1D4ED8` on `#FFFFFF` | 6.70 | AA |
| `#64748B` on `#F8FAFC` | 4.55 | AA |
| `#FFFFFF` on `#B91C1C` | 6.47 | AA |

Rules:

- Status is **never colour alone**; every status carries an icon and a text label (§4.10).
- `#CBD5E1` may only be used for decorative separators, never as the sole boundary of an interactive control.
- Disabled controls keep ≥ 3:1 against their background and must not rely on opacity alone to signal state.

### 4.3 Typography

| Token | Size / line-height | Weight | Use |
| --- | --- | --- | --- |
| `--font-display` | 32/40 (mobile 28/36) | 700 | Page titles, confirmation reference |
| `--font-h1` | 24/32 | 700 | Section titles |
| `--font-h2` | 20/28 | 600 | Card titles, admin panel headers |
| `--font-h3` | 16/24 | 600 | Sub-headings, table group headers |
| `--font-body` | 16/24 | 400 | Default text, form inputs (16 px prevents iOS zoom) |
| `--font-body-sm` | 14/20 | 400 | Secondary metadata, helper text |
| `--font-caption` | 12/16 | 500 | Labels, badges, timestamps |
| `--font-mono` | 14/20 | 500 | References, `tranId`, ticket numbers |

- **Font family:** system UI stack only (`system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`). No webfont is loaded in v1 — zero render-blocking requests, no licence dependency. 🟡 A brand typeface may replace it after approval.
- **Numerals:** tabular figures for prices, times, and counts so columns align.
- Maximum body line length 72 characters; admin dense mode 90.
- Text is never smaller than 12 px, and 12 px is reserved for captions only.

### 4.4 Spacing, radius, elevation, borders

| Scale | Values |
| --- | --- |
| Spacing (4 px base) | 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 |
| Radius | `sm` 6 · `md` 10 · `lg` 16 · `full` 999 |
| Elevation | `e0` none · `e1` 0 1px 2px rgba(15,23,42,.06) · `e2` 0 4px 12px rgba(15,23,42,.08) · `e3` 0 12px 32px rgba(15,23,42,.12) |
| Border | 1 px `--color-border`; 2 px `--color-focus` on focus |
| Container | 360–767: full width, 16 px gutter · 768–1279: 720 max · ≥ 1280: 1120 max · admin ≥ 1440: 1360 max |

Elevation is used for overlays and sticky bars only. Cards use borders, not shadows, so dense admin screens stay calm.

### 4.5 Iconography and imagery

| Aspect | Rule |
| --- | --- |
| Icons | 20 px and 24 px line icons, 1.75 px stroke, current colour. Semantic icons required for every status |
| Icon-only buttons | Always require an accessible name and a tooltip on hover/focus |
| Decorative imagery | Not used in the funnel. No stock photography of trains inside transactional screens |
| Train/route imagery | Permitted on P-01 and P-03 only, as a quiet backdrop; must not delay first paint |
| Empty-state illustration | Optional, monochrome, never the only content |

### 4.6 Motion

| Token | Duration | Use |
| --- | --- | --- |
| `--motion-fast` | 120 ms | Hover, focus, toggle |
| `--motion-base` | 200 ms | Panels, accordions, toasts |
| `--motion-slow` | 320 ms | Page-level transitions, sheets |

- Motion communicates change; it never delays a task. No animation exceeds 400 ms.
- `prefers-reduced-motion: reduce` removes all non-essential transitions and the countdown pulse.
- The hold countdown never animates continuously; it updates the text once per second at most.

### 4.7 Breakpoints and grid

| Token | Width | Target |
| --- | --- | --- |
| `xs` | 360 | Smallest supported phone |
| `sm` | 480 | Large phone |
| `md` | 768 | Tablet portrait |
| `lg` | 1024 | Tablet landscape / small laptop |
| `xl` | 1280 | Desktop |
| `2xl` | 1536 | Wide admin |

Grid: 4 columns (xs), 8 (md), 12 (lg+), 24 px gutters, 16 px outer margin below `md`.

### 4.8 Component inventory

Components are contracts, not implementations. "Required states" must all be designed and built before a page ships.

| Component | Used for | Variants | Required states | Accessibility notes |
| --- | --- | --- | --- | --- |
| App shell | Every page | Public · account · admin | Default, skip-link visible | Landmarks: banner, nav, main, contentinfo |
| Bottom nav | Passenger mobile | 3 items | Default, active | `aria-current="page"` |
| Sidebar nav | Admin | Grouped, collapsible | Default, active, collapsed | Disclosure pattern with `aria-expanded` |
| Breadcrumbs | Admin, deep pages | — | Default, truncated | `nav` + ordered list |
| Page header | All | With/without actions | Default | Single `h1` per page |
| Button | All | Primary, secondary, tertiary, danger, link | Default, hover, focus, active, disabled, loading | `aria-busy` while loading; label unchanged |
| Icon button | Dense UI | 32/40 px | All above + tooltip | Accessible name mandatory |
| Text field | Forms | Text, email, tel, password, textarea | Default, focus, filled, error, disabled, read-only | Label always visible; error via `aria-describedby` |
| Combobox | Station picker | Single select, async | Default, typing, loading, empty, error | `role="combobox"`, `aria-expanded`, `aria-activedescendant` |
| Date field | Search, reports | Single date, range | Default, invalid, min/max reached | Native date input first; no custom calendar without approval |
| Number stepper | Passenger count | `1` … configured maximum 🟡 `Q-24` | Default, min, max, disabled | Buttons labelled "Add passenger" / "Remove passenger" |
| Segmented control | Sort, class filter | 2–5 options | Default, selected | `radiogroup` semantics |
| Checkbox / switch | Consent, filters, toggles | — | Default, checked, mixed, disabled | Label click target ≥ 44 px |
| Form field wrapper | All inputs | With hint, with counter | Default, error, success | Groups label, hint, control, error |
| Validation summary | Long forms | Inline, page-top | Error only | Focus moves to summary on submit failure |
| Alert banner | Page-level messages | Info, success, warning, danger | Static, dismissible | `role="status"` or `role="alert"` by urgency |
| Toast | Transient confirmation | Info, success, danger | Auto-dismiss, manual dismiss | Never the only carrier of critical information |
| Dialog | Confirmations | Confirm, destructive, informational | Default, busy | Focus trap, `Esc`, return focus |
| Bottom sheet | Mobile filters, seat legend | — | Open, closed | Drag handle is optional; close button mandatory |
| Tabs | Run workspace, booking detail | 2–6 tabs | Default, active | Arrow-key navigation, `aria-controls` |
| Accordion | Policies, passenger cards | Single, multi | Collapsed, expanded | `aria-expanded`, heading contains the button |
| Card | Journey, booking, case | Interactive, static | Default, hover, selected, disabled | Whole-card link only when there is one action |
| Table | Admin lists | Compact, comfortable | Default, sorted, empty, loading, error | Real `table` semantics; caption; scope on headers |
| Cursor pager | All collections | — | Has more, end | "Load more" button, not infinite scroll |
| Badge | Status | 6 tones | Default | Text + icon; never colour-only |
| Stepper | Funnel progress | 3–4 steps | Current, complete, upcoming | `aria-current="step"`; announces step changes |
| Countdown | Hold timer | Inline, sticky bar | Normal, warning, critical, expired | `aria-live="polite"` at minute boundaries only |
| Price breakdown | Search, review, cancel | Summary, itemised | Default, loading | Row labels are real text, not images |
| Seat map | Seat selection 🟡 `D-15` | Grid, list | Free, held, booked, selected, disabled, focus | Grid pattern + list alternative (§10.3) |
| Timeline | Booking 360 | Vertical | Default, filtered | Ordered list, time element with machine-readable date |
| Diff viewer | Audit | Side-by-side, inline | Default, redacted | Announces "redacted" rather than hiding silently |
| Empty state | All | Action, informational | — | Heading + one sentence + optional action |
| Error state | All | Retryable, terminal | — | Includes reference id and support link |
| Skeleton | All | Text, card, table | — | `aria-hidden`; container has `aria-busy` |
| Export action | Reports | CSV, JSON 🟡 `Q-17` | Default, busy, done | Announces completion, keeps focus |

### 4.9 Data display patterns

| Data | Rule | Example |
| --- | --- | --- |
| Money | `amountMinor` ÷ 100, grouped, two decimals, `৳` prefix, tabular figures. Never show minor units | `৳1,200.00` |
| Money in tables | Right-aligned; column header states currency once | `৳ 1,200.00` |
| Instant | Render in the **station's** zone, with the zone named once per page | `14:30` + `Asia/Dhaka (GMT+6)` |
| Day offset | Explicit badge whenever the arrival date differs | `Arrives 06:10 +1 day` 🟡 `Q-27` |
| Duration | Hours and minutes, never raw minutes | `3 h 30 m` |
| Service date | Weekday, day, month, year | `Sat, 5 Dec 2026` |
| Reference | Monospace, grouped in fours, copy button | `BK7Q2M4X` |
| Seat | Coach + seat, both always shown | `B · 42` |
| Counts | Pluralised correctly, no bare numbers in prose | `2 passengers` |
| Percentage | One decimal, only where the denominator is stated | `72.4% occupied` |
| Relative time | Only for admin age/SLA, with the absolute time on hover and in the DOM | `12 min ago` |

### 4.10 Status to visual mapping

Every status string that can reach a screen, with its required presentation. Labels are the only user-facing strings; the raw enum never appears.

**Booking**

| State | Label | Tone | Icon | Note |
| --- | --- | --- | --- | --- |
| `PENDING_PAYMENT` | Awaiting payment | Warning | Clock | Always paired with the countdown |
| `CONFIRMED` | Confirmed | Success | Check | Ticket available |
| `PARTIALLY_CANCELLED` | Partly cancelled | Neutral | Minus | Shows which passengers remain |
| `CANCELLED` | Cancelled | Neutral | Cross | Distinguishes passenger vs operator reason |
| `COMPLETED` | Journey completed | Neutral | Flag | Read-only |
| `EXPIRED` | Expired | Neutral | Clock | No payment captured |
| `FAILED` | Payment failed | Danger | Alert | Offers a new attempt if the hold is alive |
| `PAYMENT_CONFLICT` | Payment received — seat unavailable | Danger | Alert | Manual refund in progress; no ticket |
| `DRAFT` | — | — | — | Never rendered (`docs/api/06` §4.5) |

**Payment**

| State | Label | Tone |
| --- | --- | --- |
| `INITIATED` | Starting payment | Info |
| `PENDING` | Waiting for the bank | Info |
| `VALIDATED` | Payment verified | Info |
| `CAPTURED` | Paid | Success |
| `FAILED` | Payment failed | Danger |
| `CANCELLED` | Payment cancelled | Neutral |
| `EXPIRED` | Payment window closed | Neutral |

**Refund**

| State | Label | Tone |
| --- | --- | --- |
| `REQUESTED` | Refund requested | Info |
| `APPROVED` | Refund approved | Info |
| `PROCESSING` | Refund in progress | Warning |
| `COMPLETED` | Refunded | Success |
| `FAILED` | Refund failed — support is handling it | Danger |
| `CANCELLED` | Refund cancelled | Neutral |

**Hold**

| State | Label | Tone |
| --- | --- | --- |
| `ACTIVE` | Seats held | Warning |
| `CONSUMED` | Used for a booking | Neutral |
| `EXPIRED` | Hold expired | Neutral |
| `RELEASED` | Seats released | Neutral |

**Run and schedule**

| Entity | State | Label | Tone |
| --- | --- | --- | --- |
| Run | `PLANNED` | Planned | Neutral |
| Run | `OPEN` | On sale | Success |
| Run | `CLOSED` | Sales closed | Neutral |
| Run | `DEPARTED` | Departed | Neutral |
| Run | `COMPLETED` | Completed | Neutral |
| Run | `CANCELLED` | Cancelled | Danger |
| Schedule | `DRAFT` | Draft | Neutral |
| Schedule | `PUBLISHED` | Published | Success |
| Schedule | `SUSPENDED` | Suspended | Warning |
| Schedule | `ARCHIVED` | Archived | Neutral |

**Seat**

| State | Visual | Text alternative |
| --- | --- | --- |
| Free | Surface + strong border | "available" |
| Selected | Brand fill + check | "selected" |
| Held | Warning surface + clock | "on hold by another passenger" |
| Booked | Muted fill + cross | "already booked" |
| Disabled | Muted, no border emphasis | "not available for this journey" |

### 4.11 Content and microcopy

**Voice.** Plain, calm, specific. Second person. No exclamation marks. No jargon from the domain model (`hold`, `run`, `segment`, `idempotency`) — those are internal words.

**Terminology**

| Internal term | User-facing term |
| --- | --- |
| Run / service instance | Journey (with date and time) |
| Hold | Your seats are held / Seats reserved |
| Booking reference / PNR | Booking reference |
| Class code (`CC`, `SL`) | Class name (`AC Chair`, `Sleeper`) with the code as secondary text |
| Segment | Never shown; expressed as "Dhaka → Chattogram" |
| Payment intent | Payment |
| Reconciliation case | Never shown to passengers; "our team is reviewing your payment" |
| Refund obligation | Refund |

**Error copy formula.** Every message has three parts, in this order:

1. **What happened** — factual, no blame: "Those seats were taken while you were choosing."
2. **What it means** — "Your card has not been charged." (only when true)
3. **What to do next** — one primary action: "Choose different seats".

**Button labels** are verbs that name the outcome: `Pay ৳2,400.00`, `Confirm cancellation`, `Release seats`. Never `Submit`, `OK`, `Yes`.

**Destructive confirmations** repeat the object: `Cancel booking BK7Q2M4X`. The confirm button is never the default focus.

**Numbers in copy** always carry units: `10 minutes`, `2 passengers`, `৳250.00 fee`.

### 4.12 Visual direction (🟡 proposed)

| Aspect | Direction |
| --- | --- |
| Mood | Calm, civic, dependable. A station departure board, not a travel advert |
| Density | Generous on passenger pages; compact and scannable in admin |
| Shape | Soft 10 px radii, 1 px borders, almost no shadow. Nothing playful |
| Colour use | One brand colour, neutral surfaces, semantic colour reserved for state. Colour is information |
| Typography | System stack, strong weight contrast between title and metadata, tabular numerals for all figures |
| Imagery | Minimal; route lines and timetables as graphic motifs rather than photography |
| Signature element | The **departure-board row**: time, station, duration, and price aligned in a fixed grid, reused from search results to tickets |
| Anti-patterns | Gradients, drop-shadow cards, full-bleed hero images inside the funnel, animated illustrations, colour-only status |

### 4.13 Theming

Single light theme. Dark mode is 🟡 and requires a separate approval because it changes every semantic token and must be re-verified for contrast. The token structure already supports it without component changes.

---

## 5. Passenger pages

### 5.0 Page inventory

| ID | Page | Primary action | Endpoints | Requirements |
| --- | --- | --- | --- | --- |
| P-01 | Home and search | Search journeys | `EP-07` | `FR-101`–`FR-104` |
| P-02 | Search results | Select a journey | `EP-09` | `FR-105`–`FR-110` |
| P-03 | Journey and class | Select a class | `EP-09`, `EP-10` | `FR-201`, `FR-207` |
| P-04 | Seat selection | Hold seats | `EP-10`, `EP-11` | `FR-202`–`FR-208` |
| P-05 | Passenger details | Continue to review | `EP-12`, `EP-14` | `FR-401`–`FR-406` |
| P-06 | Review and pay | Pay | `EP-20` | `FR-206`, `FR-501`, `FR-502` |
| P-07 | Gateway hand-off | Continue to gateway | `EP-20` | `FR-509`, `FR-510` |
| P-08 | Payment return | See status | `EP-21` | `FR-508`, `FR-510` |
| P-09 | Confirmation | View ticket | `EP-16`, `EP-19` | `FR-601`–`FR-606` |
| P-10 | Booking history | Open a booking | `EP-15` | `FR-702`, `FR-905` |
| P-11 | Booking detail | Manage or show ticket | `EP-16`, `EP-19`, `EP-21`, `EP-25` | `FR-702`, `FR-805` |
| P-12 | Retrieve by reference | Open a booking | `EP-17` | `FR-701` |
| P-13 | Cancel booking | Confirm cancellation | `EP-23`, `EP-24` | `FR-703`–`FR-708` |
| P-14 | Authentication | Sign in / register | `EP-01`–`EP-06` | `FR-901`–`FR-905` |
| P-15 | Help and policies | Read policy | — | `FR-708` |
| P-16 | System states | Recover | — | `NFR-503` |

---

### P-01 — Home and journey search

| Aspect | Spec |
| --- | --- |
| Purpose | Capture the four search inputs with the fewest possible taps (`J-01`) |
| Route | `/` |
| Entry points | Direct, marketing links, "Search again" from P-02 |
| Primary action | `Search journeys` (disabled until valid) |
| API | `EP-07` for station suggestions; no search call until submit |
| Requirements | `FR-101`–`FR-104`, `FR-109`, `NFR-501`, `NFR-504` |

**Content, in order**

1. `h1` — "Where are you going?"
2. Origin and destination comboboxes, with a swap control between them.
3. Service date field (default: today, earliest selectable: today).
4. Passenger count stepper (default 1).
5. Primary `Search journeys` button.
6. Secondary links: "Find a booking" (P-12), "Cancellation policy" (P-15).
7. Trust line: "Availability is confirmed when you reserve seats."

**Components.** Combobox ×2, icon button (swap), date field, number stepper, button, inline validation, help link.

**States**

| State | Behaviour |
| --- | --- |
| Loading stations | Combobox shows 3 skeleton rows while the first suggestion request resolves |
| Empty query | Suggestions show the 6 most-used stations, labelled "Popular stations" 🟡 needs data approval |
| No station match | "No station called 'X'. Check the spelling or try the code." |
| Same origin and destination | Inline error on the destination field: "Origin and destination must be different." (`FR-102`) |
| Date in the past | Inline error: "Choose today or a later date." (`FR-103`) |
| Date beyond window | Inline error naming the last bookable date (`FR-104`, 🟡 `D-10`) |
| Offline | Banner: "You are offline. Searching needs a connection." |

**Accessibility.** Combobox follows the ARIA combobox pattern with `aria-activedescendant`; the swap control is labelled "Swap origin and destination"; the date field keeps the native picker as a fallback; validation errors are announced via the summary and linked with `aria-describedby`.

---

### P-02 — Search results

| Aspect | Spec |
| --- | --- |
| Purpose | Compare journeys and pick one (`J-01`) |
| Route | `/search?from=&to=&date=&passengers=` |
| Primary action | Open a journey |
| API | `EP-09` |
| Requirements | `FR-105`–`FR-110`, `NFR-504` |

**Layout.** A compact search summary bar at the top (origin → destination, date, passengers, `Edit`). Results as departure-board rows. On mobile each row is a card with time block, duration, price, and availability; on desktop the same data aligns into columns.

**Row content**

| Field | Notes |
| --- | --- |
| Departure | Station-local time, bold, large |
| Origin station | Name, code as secondary |
| Duration | `3 h 30 m` with a thin connector line |
| Arrival | Station-local time + `+1 day` badge when applicable (`NFR-504`, `Q-27`) |
| Destination station | Name, code as secondary |
| Train | Code and name |
| Classes | One chip per class with seats left and price for the party |
| Price | Total for all passengers, not per seat (`FR-106`) |
| Availability | "12 seats left" or "Sold out" per class (`FR-207`) |
| As-of | "Availability as of 09:15" with a refresh control (`FR-107`) |

**States**

| State | Behaviour |
| --- | --- |
| Loading | 3 skeleton rows shaped like results, plus the summary bar |
| `RESULTS` | Rows, sorted by departure time (`FR-110`) |
| `NO_SERVICE` | Empty state: "No trains run Dhaka → Chattogram on Sat, 5 Dec 2026." Actions: change date, reverse route (`FR-108`, 🟡 `Q-22`) |
| `SOLD_OUT` | Distinct empty state: "Every seat is sold for this date." Actions: change date, view nearby dates (`FR-108`) |
| Partial data | Rows render with a warning chip on any class whose availability could not be read; the rest stay usable |
| Error `503` | Full-page retry block: "We could not load journeys. Nothing has been charged." + `Try again` |
| Rate limited `429` | Banner with `Retry-After` countdown, search stays enabled after it elapses |

**Sorting.** Segmented control: `Departure` · `Price` (`FR-110`, 🟡). Sorting is reflected in the URL and preserved on back.

**Accessibility.** Each row is a single link with an accessible name that includes origin, departure time, destination, arrival time, and total price — so a screen-reader user can compare without reading every cell.

---

### P-03 — Journey and class selection

| Aspect | Spec |
| --- | --- |
| Purpose | Confirm the journey and choose one class (`FR-201`) |
| Route | `/journeys/{runId}?from=&to=` |
| Primary action | `Continue` (seat variant) or `Reserve seats` (class-only variant) |
| API | `EP-09` (journey), `EP-10` (availability) |
| Requirements | `FR-201`, `FR-206`, `FR-207`, `D-15` |

**Content**

1. Journey header: train, date, origin → destination, total duration, arrival day offset.
2. Class list — one selectable card per class with: class name, code, seats available, fare per passenger, party total, and itemised price when available (`FR-206`, 🟡 `Q-23`).
3. Sold-out classes render disabled with "Sold out" and are not focusable as options (`FR-207`).
4. Availability note with the as-of time and a refresh action (`FR-107`).
5. Sticky summary bar (mobile): selected class, party total, `Continue`.

**Variant A — seat selection enabled (🟡 `D-15` approved).** Primary action `Continue` → P-04.
**Variant B — class-only allocation.** No P-04. Primary action `Reserve seats` → creates the hold with server-assigned seats (`EP-11` without `seatIds`) → P-05. The confirmation on P-06 states "Seats will be assigned automatically" until the hold returns them.

**States.** Loading (class skeletons), sold out (disabled cards), price unavailable (card shows "Price unavailable" and is disabled), stale availability (`409`/`422` on continue → banner + refresh), error (retry block).

---

### P-04 — Seat selection (🟡 `D-15`)

| Aspect | Spec |
| --- | --- |
| Purpose | Let the user pick seats that are free for the whole journey (`FR-202`–`FR-208`) |
| Route | `/journeys/{runId}/seats?from=&to=&class=&passengers=` |
| Primary action | `Reserve 2 seats` |
| API | `EP-10` with `includeSeats=true`, then `EP-11` |
| Requirements | `FR-202`–`FR-208`, `INV-04`, `INV-05`, `FR-307` |

**Layout**

| Area | Mobile | Desktop |
| --- | --- | --- |
| Header | Coach selector as a horizontal chip row, seat count "2 of 2 selected" | Same, plus coach tabs |
| Map | Horizontally scrollable coach diagram with a pinned legend | Full coach visible, legend in a side rail |
| Legend | Free · Selected · On hold · Booked | Same |
| Summary | Sticky bar: seats chosen, total, primary action | Right rail summary |
| Alternative | "Choose for me" assigns the best available seats | Same |

**Rules surfaced in the UI**

- Only seats free on **every** segment of the journey are selectable (`FR-203`); others are visually muted with a text reason.
- Selection is all-or-nothing: if the hold fails, **no** seats are taken and the error names the seats that were lost (`FR-307`, `INV-05`).
- Selecting more than the party size is impossible: the map stops accepting selections and announces the limit.
- "Choose for me" is always available and is the primary path for keyboard and screen-reader users.
- If contiguity is required (`D-16`), the map only enables sets that satisfy it and explains why a single seat is unavailable.

**States**

| State | Behaviour |
| --- | --- |
| Loading map | Coach outline with skeleton seat cells; legend visible; action disabled |
| Seat taken between load and submit | `409 SEAT_UNAVAILABLE` → dialog "Those seats were just taken", affected seats highlighted, `Choose different seats` |
| Hold limit reached | `409 HOLD_LIMIT_EXCEEDED` → banner explaining the cap and linking to existing holds (🟡 `D-24`) |
| Sales closed | `422 SALES_CLOSED` → replace the map with an explanatory state and a link back to results |
| Service unavailable | `503 SERVICE_UNAVAILABLE` → "We are holding more bookings than we can confirm right now. Try again in a moment." (`NFR-104`) |
| Success | `201` → P-05 with the countdown started |

**Accessibility.** See §10.3 — the seat map is a grid with roving focus plus a full list-view alternative.

---

### P-05 — Passenger details

| Aspect | Spec |
| --- | --- |
| Purpose | Capture one record per passenger and one contact (`J-03`) |
| Route | `/checkout/{holdId}/passengers` |
| Primary action | `Continue to review` |
| API | `EP-12` (hold state), `EP-14` (create booking) |
| Requirements | `FR-401`–`FR-406`, `FR-405`, `NFR-503` |

**Content**

1. Hold banner with countdown and seat list — "Seats B12 and B13 are held for 09:42".
2. One card per passenger, numbered, with the seat it maps to. Fields: full name (required), age **or** date of birth (required), passenger category (required, 🟡 `D-27`). Gender and identity fields appear **only** if `D-28` / `D-29` are approved.
3. Contact block: email (required), phone (optional, 🟡 `D-33`).
4. Optional: "Copy passenger 1's details" for group bookings — a convenience, never a silent duplication of identity.
5. Sticky summary: passenger count vs seats held, total, primary action.

**Validation.** Client-side for usability, server-authoritative. Errors appear inline, are listed in a summary at the top on submit, and the summary receives focus. `FR-405` is enforced in the UI: the passenger count always equals the held seat count and cannot be edited here — changing it means returning to P-03.

**States.** Hold expired (`409 HOLD_EXPIRED`) → modal "Your seats were released" with `Search again` (never a silent form reset). Duplicate suspected (`409 DUPLICATE_BOOKING_SUSPECTED`, 🟡 `D-43`) → confirmation dialog before proceeding. Amount out of range (`422 PAYMENT_AMOUNT_OUT_OF_RANGE`) → explains the gateway limit and suggests reducing the party.

---

### P-06 — Review and pay

| Aspect | Spec |
| --- | --- |
| Purpose | Final confirmation of journey, passengers, price, and the payment hand-off (`J-04`) |
| Route | `/checkout/{holdId}/review` |
| Primary action | `Pay ৳2,400.00` |
| API | `EP-20` (initiate payment) |
| Requirements | `FR-206`, `FR-501`, `FR-502`, `FR-308`, `FR-510` |

**Content**

1. Journey summary (departure, arrival with day offset, train, class, seats).
2. Passenger list with seat assignment.
3. **Price breakdown**: fare per passenger × count, fees, taxes, total (`FR-206`, 🟡 `Q-23`). The total is the largest number on the page.
4. Countdown, explicitly stating: "Your seats are held until 10:05. Paying does not extend this."
5. Payment explanation: "You will be redirected to SSLCOMMERZ. This is a sandbox environment; no real money moves." (`FR-509`, ADR-0005).
6. Primary `Pay` button; secondary `Back`.

**Behaviour.** The idempotency key is generated **once per attempt** and reused on retry (`FR-501`, `FR-502`). Double submission is prevented by disabling the button and showing an inline spinner, but the key — not the disabled state — is what guarantees safety. On success the app navigates to P-07 with the gateway URL from the response.

**States.** `409 PAYMENT_ATTEMPT_EXISTS` → resume the existing attempt instead of creating a second one. `409 HOLD_EXPIRED` → expired modal. `422 PAYMENT_AMOUNT_OUT_OF_RANGE` → explains the 10–500,000 BDT gateway window. `502 GATEWAY_ERROR` / `503 GATEWAY_UNAVAILABLE` → "We could not reach the payment provider. Your seats are still held for 06:12." with `Try again`.

---

### P-07 — Gateway hand-off

| Aspect | Spec |
| --- | --- |
| Purpose | Leave the app cleanly for the provider, with no chance of a double charge |
| Route | `/checkout/{holdId}/pay` |
| API | `EP-20` already returned `gatewayPageUrl` |
| Requirements | `FR-509`, `FR-510`, `NFR-304` |

**Content.** A single-purpose interstitial: "Taking you to SSLCOMMERZ…", the amount, the booking reference, and a manual `Continue` link if the automatic redirect is blocked. A short explanation that the browser will return automatically.

**Rules.** No card fields, no provider branding beyond the name, no iframe (a framed gateway breaks 3-D Secure and accessibility). The page never claims success. If the user returns without completing payment, P-08 handles it.

---

### P-08 — Payment return

| Aspect | Spec |
| --- | --- |
| Purpose | Report the **server's** view of the payment after the redirect (`FR-508`, `FR-510`) |
| Route | `/pay/return?status=success\|fail\|cancel&ref=` |
| API | `EP-21`, polled with backoff |
| Requirements | `FR-504`, `FR-508`, `FR-510`, `INV-08` |

**Critical rule.** The query string is a **hint only**. The page always polls `GET /bookings/{bookingId}/payment` and renders the server state. A `status=success` parameter never produces a confirmation screen on its own.

**States**

| Server state | Screen |
| --- | --- |
| `CAPTURED` + booking `CONFIRMED` | Redirect to P-09 |
| `CAPTURED` + booking `PAYMENT_CONFLICT` | Conflict screen (§8.5b): money received, seat unavailable, manual refund in progress, reference and support link. No ticket, no "try again" |
| `PENDING` / `VALIDATED` | "Confirming your payment…" with a progress indicator and a 60-second expectation note; polling continues |
| Still pending after 90 s | "This is taking longer than usual." Reference, support link, and `Check again` — polling slows to 15 s |
| `FAILED` | Failure screen: reason if known, "You have not been charged", `Try again` (only if the hold is still active) or `Search again` |
| `CANCELLED` | "Payment cancelled." Hold state shown with remaining time |
| `EXPIRED` | "The payment window closed." Hold state shown |
| `404 NO_PAYMENT_ATTEMPT` | Treated as an interrupted attempt: offer to start payment again if the hold is alive |

**Accessibility.** Status changes are announced with `aria-live="polite"`; the spinner has a text equivalent; focus stays on the heading so repeated polling does not steal focus.

---

### P-09 — Confirmation

| Aspect | Spec |
| --- | --- |
| Purpose | Prove the booking exists and give the user what they need to travel (`FR-605`, `FR-606`) |
| Route | `/bookings/{bookingId}/confirmed` |
| Primary action | `View ticket` |
| API | `EP-16`, `EP-19` |
| Requirements | `FR-601`–`FR-606` |

**Content**

1. Success heading: "You're booked" with a check icon and the booking reference in monospace with a copy control.
2. Journey card: date, departure/arrival with day offset, train, class, coach and seat per passenger.
3. Passenger list with one ticket row each (`FR-602`).
4. Amount paid and payment method summary (provider name only, no card data).
5. Delivery note — only if a channel is approved (`D-33`): "A copy is on its way to ayesha@example.com." Otherwise: "Keep this page or note your reference; we cannot resend it yet." 🟡
6. Actions: `View ticket`, `Add to calendar` (🟡 not approved), `Book another journey`.
7. Secondary: `Cancellation policy` with the cut-off date for this journey (`FR-708`, 🟡 `D-37`).

**States.** If tickets are not yet visible (brief issuance lag), show "Your ticket is being issued" with auto-refresh and **do not** show a success icon until a ticket exists (`INV-08`). If the booking is `PAYMENT_CONFLICT`, this page is never reachable — P-08 owns that outcome.

---

### P-10 — Booking history

| Aspect | Spec |
| --- | --- |
| Purpose | Find a past or upcoming booking quickly (`J-05`) |
| Route | `/bookings` |
| Primary action | Open a booking |
| API | `EP-15` |
| Requirements | `FR-702`, `FR-905`, `R-01` |

**Content.** Tabs or segmented filter: `Upcoming` (default) · `Past` · `Cancelled`. Each row: reference, route, service date, status badge, passenger count, total, and a contextual action (`View` · `Pay` if still payable · `Cancel` if eligible). Cursor pagination via `Load more`.

**States.** Empty (no bookings yet) → "You have no bookings. Search for a journey to get started." with a search action. Error → retry block. `PAYMENT_CONFLICT` bookings appear with an explanatory badge and no action links. Expired and failed bookings are grouped under `Past` with their own badges.

**Accessibility.** The filter is a `tablist` with arrow-key navigation; row links include the route and date in their accessible name so the list is meaningful out of context.

---

### P-11 — Booking detail and ticket

| Aspect | Spec |
| --- | --- |
| Purpose | The single source of truth for one booking (`FR-702`) |
| Route | `/bookings/{bookingId}` |
| Primary action | `Show ticket` or `Cancel booking` |
| API | `EP-16`, `EP-19`, `EP-21`, `EP-25` |
| Requirements | `FR-702`, `FR-805`, `FR-707`, `FR-708` |

**Content**

1. Header: reference, status badge, service date.
2. Journey block with a departure-board layout, including day offset.
3. Passenger and seat table, with per-passenger status when partially cancelled.
4. Payment block: amount paid, provider, payment status, paid-at.
5. Refund block: amount, status, and the expected completion window (🟡 `D-41`). A refund is never labelled "Refunded" before `COMPLETED` (`BR-11.8`).
6. Ticket section: one ticket per passenger, with a QR placeholder area and the verification code, plus `Download` 🟡 `D-33`.
7. Actions: `Cancel booking` (hidden after cut-off, replaced by an explanation), `Contact support`.
8. **No change affordance.** Post-booking changes are unsupported (`FR-707`, `D-25`), so the page states: "Changing a booking is not available. You can cancel and book again." The API's refusal endpoint (`EP-18`) is not called from the UI; offering a control that always fails would be a design defect.

**States.** Not the owner (`403 NOT_OWNER`) → "This booking belongs to another account." Not found (`404`) → the same message as a wrong reference to avoid enumeration. `PAYMENT_CONFLICT` → conflict panel replacing payment and ticket blocks.

---

### P-12 — Retrieve by reference

| Aspect | Spec |
| --- | --- |
| Purpose | Open a booking without an account (`FR-701`, 🟡 `Q-08`) |
| Route | `/retrieve` |
| Primary action | `Find booking` |
| API | `EP-17` |
| Requirements | `FR-701`, `NFR-307`, `Q-28` |

**Content.** Reference field (monospace, auto-uppercase, `^[A-Z0-9]{8,12}$` per `docs/api/06` §1) plus **one** verification field whose label depends on `Q-28` — 🟡 either "Email used for this booking" or "Code sent to your email". Until decided, the field is labelled "Verification" with helper text "We'll confirm it's you before showing the booking."

**Anti-enumeration behaviour.** A wrong reference and a wrong verification factor produce the **same** message and the same response time target: "We could not find a booking with those details." The form never reveals which field was wrong. After 5 failures, a rate-limit message appears with the wait time.

**States.** Loading, invalid format (inline), not found (generic), rate limited (`429`), success → P-11 with masked contact details.

---

### P-13 — Cancellation

| Aspect | Spec |
| --- | --- |
| Purpose | Show the fee and refund **before** committing, then execute (`FR-706`, `FR-703`) |
| Route | `/bookings/{bookingId}/cancel` |
| Primary action | `Confirm cancellation` |
| API | `EP-23` (quote), `EP-24` (cancel) |
| Requirements | `FR-703`–`FR-708`, `FR-801`, `FR-802`, `BR-11.2` |

**Step 1 — Quote.** The page requests a quote on load and displays:

| Field | Presentation |
| --- | --- |
| Amount paid | `৳2,400.00` |
| Cancellation fee | `৳250.00` with the policy line that produced it (`BR-11.5`) |
| Refund due | `৳2,150.00`, emphasised |
| Refund destination | "Original payment method" (`BR-11.9`) |
| Cut-off | "You can cancel until 4 Dec 2026, 23:59" |
| Passengers | Per-passenger selection when partial cancellation is approved (🟡 `D-38`); otherwise the whole booking |

**Step 2 — Confirm.** A dialog repeating the booking reference, the refund amount, and the irreversibility. The confirm button is destructive-styled and not focused by default.

**Step 3 — Result.** Status becomes `CANCELLED` or `PARTIALLY_CANCELLED`, the refund row appears with `REQUESTED`/`PROCESSING`, and the page states the expected completion window (🟡 `D-41`). The UI never shows `COMPLETED` before the server does (`FR-803`).

**States**

| Condition | Behaviour |
| --- | --- |
| Not cancellable | Quote returns `cancellable: false` with a reason; the page renders an explanation and **no** confirm button (`FR-708`) |
| Cut-off passed after load | `422 CANCELLATION_NOT_ALLOWED` → "The cancellation window closed at 23:59 on 4 Dec." |
| Fee changed since quote | `409 QUOTE_STALE` → re-quote automatically and show a diff banner: "The fee changed from ৳250.00 to ৳400.00." |
| Partial not supported | `422 PARTIAL_CANCELLATION_UNSUPPORTED` → disable passenger selection with an explanation (🟡 `D-38`) |
| Already terminal | `409 BOOKING_STATE_CONFLICT` → refresh to the current state |

---

### P-14 — Authentication

| Aspect | Spec |
| --- | --- |
| Purpose | Create a session, recover access (`J-09`, 🟡 `Q-08`) |
| Routes | `/login` (P-14a) · `/register` (P-14b) · `/forgot-password` (P-14c) · `/reset-password` (P-14d) |
| API | `EP-01`–`EP-06` |
| Requirements | `FR-901`–`FR-905`, `NFR-305` |

**Sign in.** Email, password, `Sign in`, `Forgot password?`, `Create an account`. Better Auth returns one generic failure message for unknown email and wrong password. After 5 failures, a rate-limit message with the wait time.

**Register.** Email, password with a live policy checklist (🟡 policy undefined), full name, optional phone, and a data-use line. An "account already exists" response from Better Auth → "An account already exists for this email. Sign in instead." — this is the one place where enumeration is accepted, because registration inherently reveals it.

**Forgot password.** Always the same success message: "If an account exists for that address, we've sent reset instructions." (`EP-05` returns `202` regardless).

**Reset password.** Token from the link, new password with the same checklist. Invalid, expired, and used tokens get distinct messages (`TOKEN_INVALID`, `TOKEN_EXPIRED`, `TOKEN_USED`) because the token is already in the user's possession. Success signs the user out everywhere and returns to `/login` with a confirmation banner.

**Guest variant (🟡 `Q-08`).** If accounts are not required, `/login` and `/register` disappear, the header shows `Find a booking` instead of `My bookings`, and the funnel ends at P-09 with a strong "save your reference" treatment.

---

### P-15 — Help, policies, and status

| Aspect | Spec |
| --- | --- |
| Purpose | Answer the questions that generate support contacts |
| Routes | `/help`, `/help/cancellation`, `/help/payments`, `/status` |
| Requirements | `FR-708`, `NFR-503` |

**Content.** Short, specific articles: how holds work (10 minutes, no extension), what happens if payment succeeds after expiry, cancellation windows and fees (rendered from configuration, not hard-coded), refund timing, how to retrieve a booking, and how to contact support with a reference.

**Status page.** Read-only component health (search, payments, notifications) if the platform exposes it. 🟡 No requirement defines a status page; if not approved, remove this route and surface incidents as banners instead.

---

### P-16 — System states

| State | Screen | Copy |
| --- | --- | --- |
| 404 | Not found | "We couldn't find that page." + `Search journeys` |
| 403 | Not permitted | "You don't have access to this." + `Go to my bookings` |
| 500 | Error | "Something went wrong on our side. Reference: {requestId}." + `Try again` |
| 503 | Unavailable | "We're temporarily unable to take bookings. Nothing has been charged." + `Try again` |
| Offline | Offline shell | "You're offline. We'll retry when the connection returns." |
| Session expired | Inline re-auth | "Your session ended for security. Sign in to continue." — the current URL is preserved |
| Hold expired | Modal | "Your seats were released after 10 minutes." + `Choose seats again` |
| Maintenance | Banner + page | Read-only mode: search works, booking disabled with an explanation |

---

## 6. Admin and support pages

### 6.0 Page inventory

| ID | Page | Roles | Endpoints |
| --- | --- | --- | --- |
| A-01 | Staff sign-in | All staff | `EP-02`, `EP-04` |
| A-02 | Dashboard | Support, Ops, Finance, Sys, Auditor | `EP-28`, `EP-53`, `EP-54` |
| A-03 | Stations | Ops, Sys | `EP-35`–`EP-37` |
| A-04 | Trains | Ops, Sys | `EP-38`–`EP-40` |
| A-05 | Routes | Ops, Sys | `EP-41`–`EP-43` |
| A-06 | Schedules | Ops, Sys | `EP-44`–`EP-46` |
| A-07 | Publish checklist | Ops, Sys | `EP-47` |
| A-08 | Runs | Ops, Sys, Finance read | `EP-48` |
| A-09 | Run workspace | Ops, Sys | `EP-49`–`EP-51`, `EP-53` |
| A-10 | Run cancellation | Ops | `EP-52` |
| A-11 | Booking lookup | Support, Ops, Finance, Sys, Auditor | `EP-26` |
| A-12 | Booking 360 | Same | `EP-27` |
| A-13 | Case queue | Support, Ops, Finance, Sys | `EP-28` |
| A-14 | Case detail | Same | `EP-29`–`EP-31`, `EP-33` |
| A-15 | Refund queue | Finance | `EP-32`, `EP-33` |
| A-16 | Reports | Ops, Finance, Sys, Auditor | `EP-54`, `EP-55` |
| A-17 | Audit | Auditor, Sys | `EP-56` |
| A-18 | Users and roles | Sys | `EP-57`–`EP-59` |
| A-19 | Settings | Sys | — 🟡 |

### 6.1 Admin shell

Persistent left sidebar (240 px), top bar with environment badge (**SANDBOX**, always visible), global search for a booking reference, and the user menu. A thin footer line on every mutating screen: "Actions here are recorded in the audit log." (`FR-1201`, `INV-14`).

### A-01 — Staff sign-in

Standard email and password with the same generic failure copy as P-14. If multi-factor authentication is approved (🟡 no FR; `docs/04` §18), a second step appears for a time-based code with a 30-second resend guard. Staff accounts never show "Create an account".

### A-02 — Dashboard

**Purpose:** answer "what needs attention right now" in one screen (`J-06`, `J-08`).

**Content**

1. **Exception strip** (highest priority): open reconciliation cases, oldest age, SLA breaches, refunds stuck in `PROCESSING`. Each tile links to a filtered A-13 or A-15.
2. **Today at a glance:** runs departing today, seats sold, seats held, sales open/closed.
3. **Attention list:** cases sorted by `slaDueAt` ascending, with age, type, assignee, and a link.
4. **Quick actions** (role-gated): `Find a booking`, `Open cases`, `Sales report`.

**Rules.** No fabricated metrics: every tile has a definition tooltip and a "view source" link. If a metric cannot be computed, the tile shows "Unavailable" rather than zero — a false zero in an operations dashboard is a defect.

### A-03 — Stations

Table: code, name, timezone, status, updated. Create and edit in a side panel. `code` is immutable once used; the field is disabled with an explanation. Deactivation is a status change, never a delete (`FR-1001`, `D-04`). Deleting is not offered.

### A-04 — Trains

Table: code, name, category, status. Same create/edit pattern. No delete.

### A-05 — Routes and stop sequence

A vertical stop builder: ordered rows with station combobox, distance, and reorder controls. Validation is shown as you build: contiguous indices, no duplicate station unless loops are approved (`D-06`), non-decreasing distance. The save action is disabled with a reason list when the route is invalid.

Editing a route referenced by a published schedule returns `409 ROUTE_IN_USE`; the UI shows which schedules block it and links to them (`FR-1010`).

### A-06 — Schedules

Table: train, route, validity, operating days (as day chips), status, published date. The editor is a form with a validity range, operating-day toggles (Mon–Sun), and a per-stop time grid: arrival, departure, day offset, halt minutes.

Inline validation: `HH:mm` format, departure after arrival, monotonic day offsets, stop set matching the route (`422 STOP_SET_MISMATCH`). A live preview shows the resulting journey duration and arrival day offset for the first operating day.

### A-07 — Publish checklist

Publishing is a **review step**, not a button in a table (`FR-1012`, `FR-1005`).

| Check | Blocking | Message on failure |
| --- | --- | --- |
| Stops match the route | Yes | "Stop 4 (Sylhet) is not on this route." |
| Times internally consistent | Yes | "Departure at stop 2 is before arrival." |
| Operating days selected | Yes | "Choose at least one operating day." |
| No overlapping published schedule for the train | Yes | "This train already runs 1 Nov – 31 Dec." (`409 SCHEDULE_OVERLAP`) |
| Validity starts in the future | No | Warning: "Runs before today will not be materialised." |

The confirm button reads `Publish schedule`. On success the page states how many runs will be materialised and links to A-08 filtered to the schedule.

### A-08 — Runs

Table: service date, train, route, status, sales state, seats sold / capacity, occupancy percentage. Filters: schedule, date range, status. Row click opens A-09.

**Empty state.** "No runs match these filters." with `Clear filters` — never an empty table without explanation.

### A-09 — Run workspace

Tabs, all scoped to one run:

| Tab | Content | Key rules |
| --- | --- | --- |
| Overview | Service date, stops with times, sales window, status, capacity | Read-only summary |
| Composition | Coach list with class, position, and seat grid | Immutable once sales open (`D-14`); reducing below confirmed occupancy returns `409 CAPACITY_BELOW_OCCUPANCY` and the UI names the affected seats (`FR-1009`) |
| Fares | Matrix of class × segment with `amountMinor` inputs | Saving after sales open is refused 🟡 `D-12`; the UI explains why |
| Sales | Open/close with an optional scheduled window | Idempotent; setting the current state is a no-op and says so (`FR-1008`) |
| Occupancy | Per-segment and per-class sold/held/free, as a table plus a bar visual | Read-only projection (`EP-53`) |

**Destructive changes** show an impact panel first: "This removes 12 seats. 8 are sold." The confirm button stays disabled until the user acknowledges.

### A-10 — Run cancellation

The most dangerous action in the product. The screen shows, before anything can be clicked:

- Run identity (date, train, route).
- Confirmed bookings affected and total seats.
- Refund consequence and reason code `OPERATOR_CANCELLATION` (`FR-806`, 🟡 `D-13`).
- A warning that this cannot be undone.

Confirmation requires typing the service date, then the destructive button enables. On success: affected booking count, and a link to the refund queue filtered by the run.

### A-11 — Booking lookup

Search requires **at least one** identifier (`400 IDENTIFIER_REQUIRED`): reference, email, phone, passenger name, payment `tranId`, or run. The `Search` button is disabled until one is present, with helper text explaining why — a full-collection browse is refused by design (`FR-1101`, `Q-29`).

Results table: reference, passenger names (masked), route, date, booking status, payment status, refund status. Every search is audited; a persistent note says so (`INV-14`).

### A-12 — Booking 360

The support workhorse (`FR-1102`).

**Layout:** two columns on desktop — left: booking, passengers, seats, payment, refunds, tickets; right: **timeline** and **cases**.

**Timeline** merges booking, payment, refund, ticket, and reconciliation events in server order, each with actor type (Passenger · Support · System · Gateway), timestamp, and a short summary. It is the evidence trail, so it is never editable and never summarised away.

**Header actions** (role-gated, 🟡 `Q-13`): `Cancel booking`, `Open refund`, `Assign to me`. Each opens a confirmation with a required reason, and each writes an audit record.

**Masking.** Contact details are masked by default (`a•••@example.com`) with a `Reveal` control that is itself audited. Identity numbers are never shown in full.

### A-13 — Case queue

Table: case id, type, reason, booking reference, age, SLA due, assignee, status. Default sort `slaDueAt` ascending. SLA-breached rows carry a danger badge **and** the text "SLA breached", never colour alone.

Filters: status, type, assignee, SLA breached, created range. Bulk assignment is not offered in v1.

**Empty state.** "No open cases." — a good sign, phrased as such.

### A-14 — Case detail and manual refund

**Content**

1. Case summary: type, reason, age, SLA, linked booking, payment, refund.
2. What happened, in plain language: "Payment was captured after the hold expired and the seat had been reassigned."
3. **Money facts**: captured amount, refund amount due, currency, original `bank_tran_id` presence.
4. Actions: `Assign`, `Add note`, `Process refund`.
5. Notes: append-only list with author and timestamp.

**Manual refund flow** (`FR-808`, `FR-809`, 🟡 `Q-13`, `Q-32`)

| Step | UI |
| --- | --- |
| 0 | **Action availability.** The case page is readable by Support, Ops, Finance and Sys (`EP-29`), but `Process refund` requires `FINANCE` (`EP-33`) and `Approve`/`Reject` requires `FINANCE` (`EP-32`). Other roles see the money facts and the refund state with no action button — never a disabled button they can never enable |
| 1 | `Process refund` opens a panel showing the refund amount (read-only, from the refund record — never editable) |
| 2 | A required remark field (≤ 100 characters) explains the gateway field |
| 3 | If separation of duties is approved and the same user approved the refund, the button is disabled with "A second finance user must process this refund" |
| 4 | Submit → `202` → the case shows `PROCESSING` with the provider reference |
| 5 | Completion is only shown after gateway confirmation; until then the label is "Refund in progress", never "Refunded" (`FR-803`) |
| 6 | On `502`/`503`: "The refund was not submitted. Nothing was sent to the provider." + `Try again` with the same idempotency key |

**Resolution.** Closing a case requires a resolution note; the close action is separate from processing the refund so a case cannot be closed with money outstanding (`INV-13`).

### A-15 — Refund queue

Table: refund id, booking, amount, reason code, status, requested at, age, approved by, processed by. Filters by status and reason.

Row actions depend on state: `Approve` / `Reject` for `REQUESTED`, `Process` for `APPROVED`, read-only otherwise. Rejection requires a remark (≤ 500 characters). The amount is never editable.

### A-16 — Reports

**Sales report.** Filters: date range (required), run, class, group by (`run` · `serviceDate` · `class`). Table with bookings, seats sold, gross, refunded, net; totals row pinned. A bar chart sits above the table with a "View as table" toggle — the table is always available as the accessible equivalent.

**Occupancy report.** Per-run segments and classes, with the same visual-plus-table rule.

**Export.** `Export CSV` (🟡 `Q-17` may change format and columns). Export shows progress, then a toast with the file name; the button is disabled while a request is in flight. Large exports may be capped — the UI states the cap rather than silently truncating.

**Definitions.** Every metric has an info tooltip with its formula. "Revenue" means captured payments, never booking totals (`docs/api/06` §14).

### A-17 — Audit

Read-only. Filters: entity type, entity id, actor, action, time range. Table with time, actor, role, action, entity, request id.

Row expansion shows a before/after diff with redacted fields explicitly labelled `redacted` rather than omitted. No edit, no delete, no bulk export in v1 (🟡 `Q-20`, `Q-30`).

### A-18 — Users and roles

Table: name, email, status, roles, last sign-in. Row actions: `Grant role`, `Revoke role`.

Guards: the last active `SYS_ADMIN` cannot be revoked (the control is disabled with the reason). Granting `SYS_ADMIN` may require a second approver (🟡 `Q-32`). Every change shows a confirmation that names the role and the user, and states that it is audited (`R-04`).

### A-19 — Settings

Configuration surfaced to operators, not code: hold TTL (read-only, 10 minutes, `FR-302`), advance booking window (🟡 `D-10`), cancellation cut-off and fee tiers (🟡 `D-37`, `D-39`), max passengers per booking and per hold (🟡 `Q-24`, `Q-25`), max concurrent holds (🟡 `D-24`), refund SLA (🟡 `D-41`).

Each field shows its decision id and current effective value. Editing is 🟡 — no FR covers a settings screen; until approved this page is read-only and marked "Values are managed by configuration".

---

## 7. Core flows

### F-01 — Search to journey selection

```mermaid
flowchart LR
  A["P-01 Enter search"] --> B{"Valid?"}
  B -->|"No"| A2["Inline errors: same station, past date, beyond window"]
  A2 --> A
  B -->|"Yes"| C["P-02 Results"]
  C --> D{"resultStatus"}
  D -->|"NO_SERVICE"| E["Empty: no trains that day"]
  D -->|"SOLD_OUT"| F["Empty: all sold out"]
  D -->|"RESULTS"| G["Compare rows"]
  E --> H["Change date or reverse route"]
  F --> H
  H --> A
  G --> I["P-03 Journey and class"]
```

### F-02 — Seats and hold

```mermaid
flowchart TB
  S["P-03 Select class"] --> V{"Seat selection enabled?"}
  V -->|"No, class only"| H1["POST /holds without seatIds"]
  V -->|"Yes"| M["P-04 Seat map"]
  M --> M2{"Enough seats free on every segment?"}
  M2 -->|"No"| M3["Show only valid seats; explain why others are blocked"]
  M3 --> M
  M2 -->|"Yes"| H2["POST /holds with seatIds"]
  H1 --> R{"201?"}
  H2 --> R
  R -->|"201"| P["P-05 Passengers, countdown starts"]
  R -->|"409 SEAT_UNAVAILABLE"| C["Dialog: those seats were taken; highlight them"]
  C --> M
  R -->|"409 HOLD_LIMIT_EXCEEDED"| L["Explain cap; link to existing holds"]
  R -->|"422 SALES_CLOSED"| X["Sales closed state; back to results"]
  R -->|"503"| Y["Safe-degrade message; retry"]
```

### F-03 — Checkout and payment

```mermaid
stateDiagram-v2
  [*] --> HOLD_ACTIVE
  HOLD_ACTIVE --> PASSENGERS: seats held
  PASSENGERS --> REVIEW: details valid
  REVIEW --> INITIATED: POST payment, idempotency key
  INITIATED --> GATEWAY: redirect to SSLCOMMERZ
  GATEWAY --> PENDING: return to /pay/return
  PENDING --> CAPTURED: validated server-side
  CAPTURED --> CONFIRMED: occupancy plus tickets
  CAPTURED --> CONFLICT: seat was reassigned
  CONFIRMED --> [*]
  CONFLICT --> [*]
  PENDING --> FAILED: declined or timeout
  FAILED --> REVIEW: retry if hold alive
  HOLD_ACTIVE --> EXPIRED: 10 minutes elapsed
  EXPIRED --> [*]
  note right of CONFLICT
    No ticket. Manual refund obligation.
    Never auto-refunded.
  end note
```

### F-04 — Hold timer and expiry

```mermaid
sequenceDiagram
  autonumber
  participant U as Passenger
  participant UI as Web app
  participant API as API
  U->>UI: Opens checkout
  UI->>API: GET /holds/{id}
  API-->>UI: expiresAt, secondsRemaining
  Note over UI: Countdown seeded from server, re-synced on every response
  UI-->>U: "Held for 09:42"
  U->>UI: Types passenger details
  Note over UI: At 02:00 show warning, at 00:30 show critical
  UI->>API: POST /bookings
  alt Hold still active
    API-->>UI: 201 PENDING_PAYMENT
    UI-->>U: Continue to payment
  else Hold expired
    API-->>UI: 409 HOLD_EXPIRED
    UI-->>U: Modal: seats released, choose again
  end
```

### F-05 — Payment conflict and manual refund

```mermaid
flowchart TB
  A["Payment captured after hold expiry"] --> B{"Seat still free?"}
  B -->|"Yes"| C["Confirm booking normally, issue ticket"]
  B -->|"No, reassigned"| D["Booking PAYMENT_CONFLICT"]
  D --> E["Reconciliation case plus manual refund obligation"]
  E --> F["P-08 conflict screen: money received, no seat, no ticket"]
  F --> G["A-13 case appears in queue with age and SLA"]
  G --> H["A-14 support reviews and processes refund"]
  H --> I{"Gateway confirmed?"}
  I -->|"No"| J["Refund stays PROCESSING or FAILED, case stays open"]
  J --> H
  I -->|"Yes"| K["Refund COMPLETED, case closed, booking CANCELLED"]
  K --> L["P-11 shows refund completed"]
```

### F-06 — Cancellation

```mermaid
flowchart LR
  A["P-11 Cancel booking"] --> B["POST cancellation quote"]
  B --> C{"cancellable?"}
  C -->|"No"| D["Explain cut-off or state; no confirm button"]
  C -->|"Yes"| E["Show paid, fee, refund, destination"]
  E --> F{"User confirms?"}
  F -->|"No"| G["Back to booking"]
  F -->|"Yes"| H["POST cancellation with idempotency key"]
  H --> I{"201?"}
  I -->|"201"| J["CANCELLED or PARTIALLY_CANCELLED plus refund REQUESTED"]
  I -->|"409 QUOTE_STALE"| K["Re-quote and show fee diff"]
  K --> E
  I -->|"422 CUTOFF"| D
  J --> L["Refund status visible on P-11"]
```

### F-07 — Admin publish to sellable

```mermaid
flowchart LR
  A["A-05 Route"] --> B["A-06 Schedule draft"]
  B --> C["A-07 Publish checklist"]
  C --> D{"All blocking checks pass?"}
  D -->|"No"| E["Show failing checks with links to fix"]
  E --> B
  D -->|"Yes"| F["Publish, runs materialise"]
  F --> G["A-09 Run workspace"]
  G --> H["Composition"]
  H --> I["Fares"]
  I --> J["Open sales"]
  J --> K["Run visible in search"]
```

### F-08 — Support exception resolution

```mermaid
flowchart TB
  A["A-02 Dashboard exception strip"] --> B["A-13 Case queue"]
  B --> C["A-14 Case detail"]
  C --> D["A-12 Booking 360 timeline"]
  D --> E{"What is wrong?"}
  E -->|"Paid, no ticket, seat free"| F["System retries confirmation"]
  E -->|"Paid, seat reassigned"| G["Manual refund"]
  E -->|"Refund stuck"| H["Retry or escalate to finance"]
  E -->|"Data drift"| I["Quarantine seat, escalate"]
  G --> J["Process refund, record provider reference"]
  J --> K["Close case only when money is settled"]
```

---

## 8. States and feedback

### 8.1 State model

Every data-driven screen implements the same eight states. A page is not "done" until all eight are designed.

| State | Definition | Requirement |
| --- | --- | --- |
| Idle | Nothing requested yet | — |
| Loading | First load, no data | Skeleton matching the final layout |
| Refreshing | Data present, revalidating | Inline indicator; content stays interactive |
| Empty | Request succeeded, zero items | Explanatory empty state with a next action |
| Partial | Some data unavailable | Render what exists, label what does not |
| Error | Request failed | Message with a recovery action and reference |
| Success | Mutation completed | Confirmation with the resulting state |
| Blocked | Action not permitted by policy | Explanation, no dead control |

### 8.2 Loading

- Skeletons mirror the real layout (row count, column widths) so the page does not jump.
- A spinner appears only after 400 ms; below that, nothing is shown.
- The primary action is disabled with `aria-busy="true"` during a mutation, and its label does not change to "Loading" — it keeps the outcome name.
- Search results show a subtle refresh indicator instead of clearing the list.

### 8.3 Empty states

| Context | Message | Action |
| --- | --- | --- |
| No service on date | "No trains run {origin} → {destination} on {date}." | Change date · Reverse route |
| Service exists, sold out | "Every seat is sold for this date." | Change date · Nearby dates |
| No bookings | "You have no bookings yet." | Search journeys |
| No tickets yet | "Your ticket is being issued." | Auto-refresh |
| No cases | "No open cases." | — |
| No report rows | "No sales in this period." | Widen the date range |
| No audit entries | "No matching audit records." | Clear filters |
| No station matches | "No station called '{q}'." | Try a code |

Sold-out and no-service must never share copy (`FR-108`, 🟡 `Q-22`).

### 8.4 Error states mapped to API codes

The API returns `code` plus optional field errors (`docs/api/06` §2.4). The UI maps codes to placement and recovery; it never shows the raw code as the primary message (the code appears in a collapsed "Technical details" line for support).

| Code | HTTP | Where shown | User message | Recovery |
| --- | --- | --- | --- | --- |
| `VALIDATION_FAILED` | 400 | Inline + summary | Per-field, from `errors[]` | Fix and resubmit |
| `MALFORMED_REQUEST` | 400 | Page banner | "We couldn't read that request." | `Reload` |
| `IDEMPOTENCY_KEY_REQUIRED` | 400 | Dev-only | Never user-facing | Log defect |
| `UNAUTHENTICATED` | 401 | Inline re-auth | "Sign in to continue." | Preserve URL |
| `TOKEN_INVALID` | 401 | Inline re-auth | "Your session ended for security." | Sign in |
| Better Auth sign-in error (e.g. `INVALID_EMAIL_OR_PASSWORD`) | 401 | Form | "Email or password is incorrect." | Retry |
| `FORBIDDEN` | 403 | Page | "You don't have access to this." | Back to home |
| `NOT_OWNER` | 403 | Page | "This booking belongs to another account." | My bookings |
| `SELF_ROLE_CHANGE_FORBIDDEN` | 403 | Admin users dialog | "You cannot change your own role." | Dismiss |
| `LAST_ADMIN_REQUIRED` | 409 | Admin users dialog | "At least one administrator must remain." | Choose another user |
| `RESOURCE_NOT_FOUND` | 404 | Page | "We couldn't find that." | Search |
| `NO_PAYMENT_ATTEMPT` | 404 | P-08 | "We don't have a payment for this booking yet." | Start payment |
| `SEAT_UNAVAILABLE` | 409 | Dialog | "Those seats were just taken." | Re-select; affected seats named |
| `HOLD_EXPIRED` | 409 | Modal | "Your seats were released after 10 minutes." | Choose again |
| `HOLD_LIMIT_EXCEEDED` | 409 | Banner | "You already have the maximum number of seat holds." | Release one |
| `HOLD_ALREADY_CONSUMED` | 409 | Banner | "These seats are already part of a booking." | View booking |
| `IDEMPOTENCY_KEY_REUSED` | 409 | Banner | "This request was already submitted with different details." | Start a new attempt |
| `IDEMPOTENCY_REQUEST_IN_PROGRESS` | 409 | Inline | "We're still processing your last request." | Wait, auto-retry |
| `BOOKING_STATE_CONFLICT` | 409 | Banner | "This booking has already changed." | Refresh |
| `PAYMENT_STATE_CONFLICT` | 409 | P-08 | "That payment step was already completed." | Refresh status |
| `PAYMENT_ATTEMPT_EXISTS` | 409 | P-06 | "A payment is already open for this booking." | Resume it |
| `PAYMENT_CONFLICT` | 409 | Page | "Payment received, seat unavailable." | See conflict screen |
| `CAPACITY_BELOW_OCCUPANCY` | 409 | A-09 | "12 seats are sold; capacity cannot go below that." | Adjust composition |
| `SCHEDULE_OVERLAP` | 409 | A-07 | "This train already has a schedule for these dates." | Change validity |
| `IMMUTABLE_COMPOSITION` | 409 | A-09 | "Composition cannot change after sales open." | Close sales first |
| `ROUTE_IN_USE` | 409 | A-05 | "This route is used by a published schedule." | View schedules |
| `RESOURCE_EXISTS` | 409 | Form | "That code is already in use." | Choose another |
| `REFUND_STATE_INVALID` | 409 | A-14 | "This refund can no longer be processed." | Refresh case |
| `REFUND_AMOUNT_EXCEEDS_CAPTURED` | 409 | A-14 | "The refund would exceed the captured amount." | Escalate |
| `QUOTE_STALE` | 409 | P-13 | "The fee changed since you opened this page." | Re-quote with diff |
| `CASE_NOT_OPEN` | 409 | A-14 | "This case is already closed." | Back to queue |
| `ADVANCE_WINDOW_EXCEEDED` | 422 | P-01 | "Bookings open {n} days ahead. The latest date is {date}." | Pick an earlier date |
| `SALES_CLOSED` | 422 | P-03 | "Sales for this journey have closed." | Other dates |
| `PASSENGER_SEAT_COUNT_MISMATCH` | 422 | P-05 | "Passenger count must match the seats you hold." | Back to seats |
| `PAYMENT_AMOUNT_OUT_OF_RANGE` | 422 | P-06 | "This total is outside the payment provider's limits." | Reduce party |
| `CANCELLATION_NOT_ALLOWED` | 422 | P-13 | "The cancellation window closed at {time}." | None |
| `PARTIAL_CANCELLATION_UNSUPPORTED` | 422 | P-13 | "Cancelling individual passengers isn't available." | Cancel whole booking |
| `CHANGES_UNSUPPORTED` | 422 | Not called | — | — |
| `RUN_NOT_CANCELLABLE` | 422 | A-10 | "This run has already departed or been cancelled." | Refresh |
| `STOP_SET_MISMATCH` | 422 | A-06 | "The stops don't match the selected route." | Fix stops |
| `STATION_INACTIVE` | 422 | A-05 | "Station {name} is inactive." | Activate or replace |
| `RATE_LIMITED` | 429 | Banner | "Too many attempts. Try again in {n} seconds." | Wait |
| `GATEWAY_ERROR` | 502 | P-06, A-14 | "The payment provider rejected the request." | Retry or escalate |
| `GATEWAY_UNAVAILABLE` | 503 | P-06, A-14 | "We can't reach the payment provider." | Retry |
| `SERVICE_UNAVAILABLE` | 503 | Banner | "We can't take new bookings right now." | Retry later |
| `INTERNAL_ERROR` | 500 | Page | "Something went wrong. Reference {requestId}." | Retry |

### 8.5 Success states

| Event | Feedback |
| --- | --- |
| Seats held | Inline confirmation plus the countdown; no modal |
| Booking created | Navigation to review; the hold is now a booking |
| Payment captured | Full-page confirmation, never a toast |
| Cancellation completed | Inline status change plus refund row; toast is supplementary |
| Refund completed | Status badge and amount update on P-11 |
| Admin save | Inline "Saved" with a timestamp; no modal |
| Admin publish | Summary of materialised runs |
| Export ready | Toast with file name and a persistent link |

**8.5b Conflict screen (booking `PAYMENT_CONFLICT`).** This is a distinct, first-class screen, not an error variant:

- Heading: "We received your payment, but the seat is no longer available."
- Three facts: amount received, booking reference, "No ticket has been issued."
- One sentence of cause: "Your seats were held for 10 minutes; the payment completed after that, and the seats were taken."
- Next step: "Our team will refund you. You don't need to do anything." with the expected contact window.
- Refund status once it exists (`REQUESTED` → `PROCESSING` → `COMPLETED`).
- No `Pay again`, no `Try again`, no implication that the booking exists.

### 8.6 Hold countdown behaviour

| Time remaining | Presentation |
| --- | --- |
| 10:00 → 2:01 | Neutral text "Held for 07:12" in the sticky bar |
| 2:00 → 0:31 | Warning tone, icon, "Less than 2 minutes left" |
| 0:30 → 0:01 | Danger tone, "Less than 30 seconds left" |
| 0:00 | Inline timer stops; primary action disables; expiry modal appears once |

Rules: the countdown is seeded from `secondsRemaining` and re-synced on every API response; it never runs backwards past zero; it does not use colour alone; it is announced only at 2:00, 0:30, and expiry (`aria-live="polite"`); and it never interrupts typing with a modal before expiry.

### 8.7 Pending payment behaviour

Polling starts on P-08 with 2 s intervals for the first 30 s, then 5 s to 90 s, then 15 s up to 5 minutes. After 5 minutes the page stops polling, states "We're still confirming this payment", and offers `Check again`. The user is never shown a success state while the server says `PENDING`.

### 8.8 Session expiry

Better Auth sessions expire server-side (`FR-903`), and the short-lived JWT used for Express calls expires independently. On `401 TOKEN_INVALID` or `401 UNAUTHENTICATED` the app requests a fresh token; if the Better Auth session is still valid it retries once, otherwise it preserves the current URL, shows an inline re-auth panel (not a redirect), and resumes the page after sign-in. A hold survives this because it is server-side; the countdown is re-synced afterwards.

### 8.9 Offline and retry

Reads show a cached-or-error state with `Try again`. Mutations never queue silently: an offline submit states "Not sent — you are offline", keeps the form data, and re-enables the button on reconnect. Idempotency keys make an explicit retry safe (`FR-501`, `FR-502`).

### 8.10 Conflict recovery

When inventory changes underneath the user, the UI names the lost seats, keeps everything else, and returns to the last valid step. It never silently drops a seat from the selection, and it never re-submits automatically with a different seat set.

---

## 9. Responsive and mobile-first behaviour

### 9.1 Per-page transformation

| Page | 360–767 | 768–1023 | ≥ 1024 |
| --- | --- | --- | --- |
| P-01 Search | Single column, full-width fields, sticky search button | Two-column origin/destination | Inline row of four fields + button |
| P-02 Results | Stacked cards; price and time prominent | Two-column card grid | Table-like departure-board rows |
| P-03 Classes | Stacked class cards | Two columns | Cards + sticky summary rail |
| P-04 Seats | Scrollable coach, sticky legend sheet, sticky action bar | Coach fits width, legend inline | Map + right rail summary |
| P-05 Passengers | One passenger card at a time, accordion | Two columns of cards | Cards + summary rail |
| P-06 Review | Stacked sections, sticky pay bar | Two columns | Two columns + rail |
| P-08 Return | Centred single column | Centred 560 px | Centred 560 px |
| P-10 History | Card list | Card list, two columns | Table |
| P-11 Detail | Stacked, ticket collapsed | Two columns | Two columns + action rail |
| A-02 Dashboard | Stacked tiles, no charts | 2×2 tiles | Tiles + attention list side by side |
| A-03 to A-08 Tables | Card list with key fields | Table with horizontal scroll | Full table |
| A-09 Run workspace | Tabs stacked | Tabs + scrollable tables | Tabs + full tables |
| A-12 Booking 360 | Single column, timeline below | Two columns | Two columns + sticky rail |
| A-16 Reports | Table only, chart hidden | Chart + table | Chart + table + filters rail |

### 9.2 Mobile rules

- Minimum touch target 44 × 44 px, 8 px spacing between adjacent targets (exceeds WCAG 2.2's 24 px minimum).
- The primary action is reachable in the bottom third: sticky action bar with `env(safe-area-inset-bottom)` padding.
- Inputs use `font-size: 16px` to prevent iOS zoom; `inputmode` and `autocomplete` are set per field (email, tel, numeric).
- No horizontal scrolling on passenger pages except the seat map, which is explicitly scrollable with a visible affordance and a "fit to screen" toggle.
- Bottom navigation is hidden during the funnel; the sticky action bar replaces it.
- Tables never appear below 768 px on passenger pages; admin tables switch to a card list with the same fields.

### 9.3 Desktop rules

- Admin is designed for ≥ 1280 px; 1024 px is the supported minimum. Below 1024 px, tables become cards and the sidebar collapses.
- Maximum content width 1120 px on passenger pages; the funnel stays under 720 px so lines stay readable.
- Hover is additive only; no action exists solely on hover.

### 9.4 Performance budgets (🟡)

`NFR-101` has no numeric target yet (`Q-18`). The UI nonetheless commits to budgets that protect the funnel: no render-blocking webfont, no third-party script in checkout, images deferred outside P-01/P-03, and skeletons for every list. Numeric LCP/INP targets are set when `Q-18` is answered.

---

## 10. Accessibility

Target: **WCAG 2.2 Level AA** for every core journey (`NFR-501` 🟡 proposed, `NFR-502` ✅, `NFR-503` ✅).

### 10.1 Structure and navigation

| Requirement | Implementation |
| --- | --- |
| Landmarks | `header`, `nav`, `main`, `footer`; one `h1` per page |
| Skip link | First focusable element: "Skip to main content" |
| Page titles | Unique and descriptive, updated on client navigation |
| Route changes | Announced once via a polite live region |
| Focus order | Matches visual order; no positive `tabindex` |
| Focus visible | 2 px ring, 2 px offset, ≥ 3:1 against both adjacent colours |
| Focus not obscured | Sticky bars must not cover the focused element (`2.4.11`) |

### 10.2 Forms

- Every input has a persistent visible label; placeholder is never the label.
- Hints are linked with `aria-describedby`; errors are appended to the same description and marked `aria-invalid`.
- On submit failure, focus moves to the error summary; each summary item links to its field.
- Required fields are marked in text ("required"), not only with an asterisk.
- `autocomplete` tokens are set for name, email, tel, and one-time code.
- Errors never disappear on blur alone; they clear when the value becomes valid.
- No time limit on any form except the business hold, which is explained and visible (`2.2.1`).

### 10.3 Seat map (the hardest component)

Two equivalent representations, switchable, with the **list view** always available:

1. **Grid view.** A `grid` with rows = seat rows and columns = seat positions. One tab stop for the grid (roving `tabindex`), arrow keys move, `Space`/`Enter` toggles. Each seat's accessible name includes coach, seat, position (window/aisle), and state: *"Seat B12, window, available. Press Space to select."* Selected seats use `aria-selected`; unavailable seats use `aria-disabled="true"` and remain focusable so the reason can be read.
2. **List view.** A table grouped by coach: seat, position, type, state, and a `Select` button. This is the default for screen-reader users detected by preference, and is always one click away.

Additional rules:

- The selection count is announced on change: "2 of 2 seats selected."
- Colour is never the only differentiator; each state also carries an icon or pattern and a text label in the legend.
- The map never requires dragging (`2.5.7`); selection is click/keyboard only.
- Zoom to 200 % must not clip the map; it becomes scrollable in both axes with the legend pinned.
- A "Choose for me" action completes the task without interacting with the grid at all.

### 10.4 Timers and live updates

- The hold countdown is **not** a live region updated every second; it announces at 2:00, 0:30, and expiry only.
- Payment polling announces state changes, not every poll.
- Any auto-refreshing content has a pause control or updates only on user action (`2.2.2`).

### 10.5 Colour, contrast, and motion

- All text pairs meet ≥ 4.5:1; large text ≥ 3:1; UI boundaries ≥ 3:1 (§4.2).
- Status always combines colour, icon, and text.
- `prefers-reduced-motion` disables transitions, the countdown pulse, and skeleton shimmer.
- No content flashes more than three times per second.

### 10.6 Tables, charts, and documents

- Tables use `caption`, `scope`, and a summary line; sortable headers expose `aria-sort`.
- Charts are decorative duplicates of an always-available table.
- Ticket download is an accessible PDF (tagged, with text, not an image) 🟡 `D-33`.
- The ticket's verification code is text, not only a QR image.

### 10.7 Testing and gates

| Gate | Method |
| --- | --- |
| Automated | An automated accessibility checker (specific tool requires approval, `C-10`) on every page in CI, zero critical violations |
| Keyboard-only | Full funnel and seat selection completed without a pointer |
| Screen reader | One pass per journey on at least two engine/browser pairs |
| Zoom/reflow | 200 % zoom and 320 px width with no loss of content (`1.4.10`) |
| Contrast | Token pairs re-checked on every palette change |
| Content | Reading level and error-copy review against §4.11 |

---

## 11. Content design

### 11.1 Voice and tone

| Situation | Tone | Example |
| --- | --- | --- |
| Normal | Calm, factual | "2 seats held for 10 minutes." |
| Error | Direct, no blame, actionable | "Those seats were taken while you were choosing. Choose different seats." |
| Money problem | Reassuring, specific | "We received your payment. No ticket was issued. Our team will refund you." |
| Destructive | Explicit, consequences first | "Cancelling releases both seats. You'll be refunded ৳2,150.00." |
| Admin | Terse, precise | "Capacity cannot drop below 12 sold seats." |

### 11.2 Rules

1. Never say "guaranteed", "reserved forever", or "instant refund".
2. Never claim a refund is complete before the server says `COMPLETED`.
3. Never show a raw enum, HTTP status, or stack trace as the primary message.
4. Always include the amount and currency when money is mentioned.
5. Always include the time and zone when a deadline is mentioned.
6. Dates are never ambiguous: weekday + day + month + year.
7. One primary action per screen; secondary actions are visually quieter.
8. Links describe their destination ("Read the cancellation policy"), never "click here".

### 11.3 Copy deck (key strings)

| Context | String |
| --- | --- |
| Hold banner | "Your seats are held for {mm:ss}. Payment doesn't extend this." |
| Hold warning | "Less than 2 minutes left. Complete payment to keep these seats." |
| Hold expired | "Your seats were released after 10 minutes. Nothing has been charged." |
| Seat conflict | "Those seats were just taken. Nothing has been charged." |
| Payment pending | "Confirming your payment. This usually takes a few seconds." |
| Payment conflict heading | "We received your payment, but the seat is no longer available." |
| Cancellation confirm | "Cancel booking {reference}? This can't be undone." |
| Refund in progress | "Refund in progress. This can take up to {n} working days." |
| Admin audit note | "This action is recorded in the audit log with your name and the time." |

---

## 12. Analytics and instrumentation (❓ not approved)

No functional requirement covers analytics, so nothing is instrumented in v1 beyond operational logging. If it is approved later, the minimum useful funnel events are: search submitted, results shown (`resultStatus`), class selected, hold created, hold expired, passengers completed, payment initiated, payment outcome, booking confirmed, cancellation quoted, cancellation confirmed, refund completed. Constraints that must hold regardless: no PII in event payloads, no third-party tag in checkout, and consent handled before any non-essential tracking. This section exists so the decision is visible, not to pre-approve it.

---

## 13. Traceability

| Page | Requirements | Endpoints |
| --- | --- | --- |
| P-01 | `FR-101`–`FR-104`, `FR-109` | `EP-07` |
| P-02 | `FR-105`–`FR-108`, `FR-110`, `NFR-504` | `EP-09` |
| P-03 | `FR-201`, `FR-206`, `FR-207` | `EP-09`, `EP-10` |
| P-04 | `FR-202`–`FR-208`, `INV-04`, `INV-05`, `FR-307` | `EP-10`, `EP-11` |
| P-05 | `FR-401`–`FR-406`, `FR-405` | `EP-12`, `EP-14` |
| P-06 | `FR-206`, `FR-501`, `FR-502`, `FR-308` | `EP-20` |
| P-07 | `FR-509`, `FR-510`, `NFR-304` | `EP-20` |
| P-08 | `FR-504`, `FR-508`, `FR-510`, `INV-08` | `EP-21` |
| P-09 | `FR-601`–`FR-606` | `EP-16`, `EP-19` |
| P-10 | `FR-702`, `FR-905`, `R-01` | `EP-15` |
| P-11 | `FR-702`, `FR-707`, `FR-805` | `EP-16`, `EP-19`, `EP-21`, `EP-25` |
| P-12 | `FR-701`, `NFR-307` | `EP-17` |
| P-13 | `FR-703`–`FR-708`, `FR-801`, `FR-802` | `EP-23`, `EP-24` |
| P-14 | `FR-901`–`FR-905`, `NFR-305` | `EP-01`–`EP-06` |
| P-15 | `FR-708`, `NFR-503` | — |
| A-02 | `FR-310`, `FR-1203` | `EP-28`, `EP-53`, `EP-54` |
| A-03–A-05 | `FR-1001`–`FR-1003` | `EP-35`–`EP-43` |
| A-06–A-07 | `FR-1004`, `FR-1005`, `FR-1012` | `EP-44`–`EP-47` |
| A-08–A-09 | `FR-1006`–`FR-1010` | `EP-48`–`EP-51`, `EP-53` |
| A-10 | `FR-1011`, `FR-806` | `EP-52` |
| A-11–A-12 | `FR-1101`, `FR-1102`, `INV-14` | `EP-26`, `EP-27` |
| A-13–A-14 | `FR-309`, `FR-310`, `FR-808`, `FR-809` | `EP-28`–`EP-31`, `EP-33` |
| A-15 | `FR-803`–`FR-805`, `FR-807` | `EP-32`, `EP-33` |
| A-16 | `FR-1203`, `FR-1204` | `EP-54`, `EP-55` |
| A-17 | `FR-1201`, `FR-1202` | `EP-56` |
| A-18 | `R-04` | `EP-57`–`EP-59` |

---

## 14. Open decisions affecting the UI

| ID | Decision | Screens affected | What the UI does meanwhile |
| --- | --- | --- | --- |
| `Q-08` | Guest vs mandatory account | P-10, P-12, P-14, funnel entry | Two variants specified; account-required is the default build |
| `Q-22` | Sold-out vs no-service semantics | P-02 | Three-state empty design, ready for either answer |
| `Q-23` | Fare itemisation and tax display | P-02, P-03, P-06 | Breakdown component with a single "Fare" line until itemisation is approved |
| `Q-24`, `Q-25` | Max passengers per booking / per hold | P-01, P-04, P-05 | Stepper caps come from configuration, not hard-coded |
| `Q-27` | Day-offset display | P-02, P-03, P-09, P-11 | `+1 day` badge plus explicit arrival date |
| `Q-28` | Booking retrieval verification factor | P-12 | Neutral "Verification" field with generic failure copy |
| `Q-19` | Languages, currencies, platforms | All | Single locale, BDT, responsive web only |
| `D-15` | Seat-level vs class-level selection | P-03, P-04 | Both variants specified; P-04 is removed if class-only wins |
| `D-16` | Contiguity requirement | P-04 | Map disables non-contiguous sets only if the rule exists |
| `D-25` | Post-booking changes | P-11 | No change affordance; explanatory copy only |
| `D-37` | Cancellation cut-off | P-09, P-11, P-13 | Cut-off rendered from configuration; no hard-coded window |
| `D-38` | Partial cancellation | P-13 | Whole-booking cancellation only until approved |
| `D-39`, `D-40` | Fee tiers and rounding | P-13 | Fee and refund come from the quote endpoint |
| `D-41` | Refund SLA | P-11, P-13 | "Up to {n} working days" from configuration; no invented number |
| `D-33` | Notification channels | P-09, P-14, P-11 | On-screen confirmation is the only guaranteed channel |
| `D-13` | Operator-cancellation refund policy | A-10 | Shows reason code and impact; fee policy from configuration |
| `Q-17` | Report metrics and export format | A-16 | Table + CSV; column set marked provisional |
| `Q-20` | Auditor role and audit visibility | A-17 | Read-only screen, role-gated |
| `Q-32` | Separation of duties | A-14, A-15, A-18 | Approval and processing shown separately; self-approval block is a flag |
| `Q-18` | Scale and latency targets | All | Skeleton budgets only; no numeric performance claims |
| — | Staff MFA | A-01 | Not designed; no FR exists. Single-step sign-in until approved |
| — | `SYS_ADMIN` catalogue access (`docs/02` §3 vs `docs/api/06` §3) | A-03–A-10 | Navigation hidden from Sys Admin; pages still handle `403`. Needs one authoritative answer |
| — | Settings screen | A-19 | Read-only until an FR exists |

---

## 15. Delivery plan (design)

| Milestone | Deliverable | Exit criteria |
| --- | --- | --- |
| M1 — Foundations | Tokens, typography, spacing, status mapping, component contracts | Contrast verified; component inventory signed off |
| M2 — Search | P-01, P-02, P-03 | All eight states designed; mobile and desktop |
| M3 — Funnel | P-04 (if `D-15`), P-05, P-06, P-07, P-08, P-09 | Hold timer, conflict screen, and pending states designed and reviewed |
| M4 — Account | P-10, P-11, P-12, P-13, P-14 | Cancellation quote and refund states covered |
| M5 — Support | A-02, A-11, A-12, A-13, A-14, A-15 | Manual refund path reviewed by finance |
| M6 — Admin | A-03–A-10, A-16–A-19 | Destructive-action reviews and impact panels complete |
| M7 — Assurance | Accessibility audit, content review, responsive pass | WCAG 2.2 AA audit passed on core journeys |

Design work may start now; **build work may not** until the ADRs gating the API are accepted and the decisions in §14 that change screens (`Q-08`, `D-15`, `D-25`, `D-38`) are closed.

---

## 16. Next steps

1. **Approve the visual direction and palette** (§4.12, §4.2) or supply brand assets.
2. **Close `Q-08` and `D-15`** — together they decide whether four screens exist at all.
3. **Decide the UI dependency policy** (§4.1): build components in-repo, or approve a specific library by ADR.
4. **Confirm the cancellation and refund copy** once `D-37`, `D-39`, `D-40`, and `D-41` are set, so no number is hard-coded.
5. **Review the conflict screen (P-08/§8.5b) with support and finance** — it is the highest-risk moment in the product.
6. **Run an accessibility review of the seat map design** before it is built; retrofitting the grid pattern is expensive.
7. **Only then** produce high-fidelity screens and implement, page by page, against the state matrix in §8.
