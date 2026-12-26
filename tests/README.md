# Bima Suraksha: permanent 51-point quality suite

All tests use synthetic records. Test server listens only on 127.0.0.1 and serves an explicit app asset allowlist. No production URL, real credentials, Supabase project or customer data is used.

## Run before database integration

- `node tests/run-core.cjs` — 37 registered local logic/workflow cases, including mock transaction behavior, reports, permission rules, 500 generated inputs, 1,000-lead workload and owner/history preservation.
- `node tests/mutation.cjs` — five targeted mutants (approved deletion, duplicates, stale approval, agent commission, stale revision). Baseline must pass and each intentional error must be caught. This is not whole-code mutation coverage.
- `node tests/quality-report.cjs --catalog-only` — check all 51 quality points are enumerated and local test references exist.
- `cd tests && npm install --ignore-scripts --no-audit --no-fund` — install pinned direct development dependencies in tests only. The initial lockfile is not committed; pin transitive versions with an audited lockfile before production acceptance.
- `npx playwright install chromium` — Chromium only; run `npm run browser`. Desktop and Pixel 7 emulation, real browser clicks, IndexedDB upgrade and two-tab revision test, offline SW, generated PDF, layout geometry, accessibility, raw browser coverage and screenshots. Mobile emulation is not a physical phone test.
- `npm run analyze` — syntax, ESLint undefined variables/unreachable code etc. CheckJS and unused global function diagnostics are advisory (HTML inline event handlers can be missed).
- `npm run coverage` — line/branch/function/statement report for actual VM-executed source via c8; unexecuted root JS included. `npm run coverage -- --strict` fails unless all four metrics are 100%. Browser raw coverage is separate, not added to the percentages.
- `node quality-report.cjs` — per-point report using actual artifacts; missing test reports show NOT RUN. `--require-backend` fails while backend requirements remain deferred.

## Quality gates

GitHub Actions runs local logic, mutation checks, static analysis, browser tests and coverage on main pushes and pull requests. Reports and browser traces are uploaded as artifacts. ESLint errors, logic failures, surviving targeted mutants and browser failures fail their jobs. Coverage target remains explicitly NOT MET until measured at 100%; strict enforcement is available on manual run. Initial visual screenshot baseline requires human review; geometry assertions already run. Accessibility critical violations fail the audit. Memory sample is not proof that no leak exists. Code coverage never proves a bug-free app.

No deployment policy, branch protection, Vercel setting, production file or cloud database is changed by these tests. A failed check will not block Vercel unless the separate deployment gate is configured.

## Required after Supabase integration

See `quality-catalog.json` for explicit deferred scope. Use a dedicated staging Supabase project (never production) with at least two real agents and an admin. Verify every user's authenticated direct REST/RPC access, RLS and cross-agent isolation; globally canonical vehicle uniqueness under simultaneous transactions; approved lead deletion denied at database level; stale approvals rejected atomically; ownership versions and commission history immutable; revoked/paused users cannot continue with tokens; safe draft retry and sync idempotency after offline recovery; real database foreign-key protections, migration rollback and backup restore; server report pagination and totals; real concurrent 5/10/25/50/100/200-user load and database/egress measurements. Test identities are synthetic and fixtures must be removed after each isolated run. These checks are not implemented against a real backend yet and cannot count as passing.

The catalog is 51 coverage objectives, not 51 exhaustive test cases. Add targeted cases for any defect found, expand to full mutation coverage, reviewed screenshot baselines and the 100% measured coverage target as development proceeds.
