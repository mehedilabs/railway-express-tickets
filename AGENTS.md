# AGENTS.md

Project-wide rules for the **Railway Ticket Booking System**. These rules apply to every contributor and every AI agent working in this repository. They override personal preferences.

## Engineering Mindset

- Think and work like a senior software engineer: reason about the whole system, own the outcome, and prefer correctness over speed.
- Follow requirements and approved architecture strictly. Do not deviate from agreed patterns, folder structure, or technology choices without explicit approval.
- Prefer simple, maintainable, modular solutions. Choose the most straightforward design that satisfies the requirement.
- Do not introduce unapproved dependencies or unnecessary abstractions. Every new package, library, framework, or layer must be justified and approved first.
- Never modify unrelated code or files. Scope every change to the task at hand.

## Quality Standards

- Validate inputs and handle errors properly. Reject invalid data early with clear, actionable messages; never fail silently.
- Consider security, performance, and data consistency in every change (authentication, authorization, injection risks, query efficiency, transactions, race conditions).
- Write readable, type-safe, reusable code. Use the project's type system fully; avoid `any`, magic values, and duplicated logic.
- Test each implementation before considering it complete. Code that is not verified is not done.

## Process Rules

- Before changes, inspect relevant existing errors, warnings, bugs, and cleanup opportunities in the affected area. Fix or report them rather than ignoring them.
- Never assume business rules or invent requirements. Ticket pricing, refunds, schedules, availability, and similar rules must come from explicit requirements.
- Ask for clarification when an important decision is missing. Do not guess at ambiguity that affects behavior or architecture.
- Do not implement future stages prematurely. Build only what the current stage requires.

## Reporting

After implementation, report:

1. **Files created or modified.**
2. **Important decisions.**
3. **Validation performed.**
4. **Remaining issues.**
