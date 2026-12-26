# Bima Suraksha — compact PostgreSQL design (review draft)

Status: design only; not an applied migration. No production/customer data, credentials, or Supabase project changes. The existing offline preview remains the running app. At integration, use versioned migrations, RLS and authenticated transaction endpoints, and benchmark in an isolated database first.

## Canonical records
- Agent: integer identity primary key (including reserved Self), unique immutable code, name, active, effective_on date, optional mobile/address. Auth UUID mapping in a private identity table; never repeat auth UUID or agent names on every lead. Retain disabled/deleted agents for reports. Never reuse code.
- Lead: bigint identity (client UUID unique idempotency key for offline creation), agent_id integer FK, submitted_at timestamptz, approval state smallint, approved_at nullable, vehicle/phone/contact/insured text, original policy number text, expiry date, premium_paise bigint, status smallint, deleted_at nullable, updated_at timestamptz. Phone and vehicle identifiers remain text; money in integer paise. Keep nullable optional fields null, not repeated empty strings. Current policy can be referenced by ID instead of copying historical policy details repeatedly.
- Policy issuance: bigint identity, lead_id FK, agent_id for historical attribution, issued_on date, kind smallint (conversion or own renewal), policy number text, expiry date, premium_paise bigint, immutable issuance details. Capture changed customer/vehicle fields as explicit snapshots only when needed for historical accuracy. Prior policy linked by FK where available. Commission_paise nullable bigint (NULL pending; 0 entered), commission_remark optional, commission_updated_at. Preserve issued events, including old paid policies, even when hidden in UI.
- Follow-up: bigint identity, lead_id FK, actor_id FK, occurred_at timestamptz, status smallint, optional remark. No generic full lead JSON snapshots; meaningful actions retained, identical empty same-day repeated save may be coalesced. Distinct contacts, dates, remarks and financial actions are retained.
- Payroll: composite unique (agent_id, month date), salary_paise bigint, incentive_paise bigint, confirmation time, response smallint (NULL pending, yes/no), response time, version integer. Correction history holds only changed amounts/status with version. Total computed on read, no extra total column.
- Audit: focused append-only event records for consequential changes (approval, ownership, cancellation, policy corrections, commission, salary, access changes), actor and target IDs, timestamp, changed fields only. No passwords, tokens, routine UI events or complete payload copies. Retention requires approval; no automatic permanent deletion by default.
- Notification: derive outstanding approval/receipt/commission from canonical records where possible. Realtime invalidation scoped to recipient; no permanent duplicate notification for each refresh.
- Reports: server aggregate queries using canonical data; no full duplicated report table or cloud PDF. Optional small monthly aggregate cache only if benchmark justifies it, rebuildable, updated for affected owner/month. Device generates PDF from authorized data.
- Drafts: IndexedDB on the user's device; no draft table on cloud unless cross-device drafts later explicitly requested.

## Index budget (validate EXPLAIN against workloads)
Primary keys and necessary unique constraints already create indexes. Start with:
1. lead(agent_id, submitted_at DESC) WHERE deleted_at IS NULL
2. lead(submitted_at DESC) WHERE deleted_at IS NULL AND approval_state = 0 (pending approval)
3. lead(expiry, agent_id) WHERE deleted_at IS NULL AND approval_state = 1 (renewal candidates)
4. policy(issued_on DESC, id DESC); policy(agent_id, issued_on DESC)
5. policy(issued_on DESC, id DESC) WHERE commission_paise IS NULL (old pending queue)
6. follow_up(lead_id, occurred_at DESC)
7. payroll primary/unique(agent_id, month); index on month only if all-agent queries need it.
8. sync indexes on (updated_at, id) on changed entities only if using timestamp cursor. Prefer monotonic change sequence with deletion tombstones and a scoped cursor; atomic snapshot + cursor, retry/idempotency and reauthorization required.
Avoid redundant indexes, indexes on every field, and unbounded JSON histories. Search exact normalized vehicle/policy/phone first; only add trigram search indexes after measurement. Use keyset pagination on a stable indexed ordering. Use UTC timestamps, IST business-day/month/FY boundaries.

## Security and deployment gate
No public signup. Server/admin provisions Auth accounts; user has own-agent access; admin authorized server-side. RLS on all exposed tables with ownership and WITH CHECK policies; admin-only approval, ownership, financial edits, deletion. Never expose service-role credentials. Secure report queries and storage keys; user cache isolated by authenticated identity and cleared on sign-out as appropriate. Policy issuance and commission/status transitions atomic and idempotent. Offline write queue must be scoped and server revalidates permissions. No live sync, Auth, policies or migration are implemented by this draft.

## Capacity benchmark before connecting production
Generate synthetic data in a disposable PostgreSQL/Supabase test instance:
- 50 agents, 365,000 leads, 1,095,000 follow-ups (3/lead), 182,500 issued events (50% conversion), 600 payroll records.
- Test short/typical/long remarks, commission changes, real renewal histories from previous years, tombstones, and actual index definitions.
- Record per-table pg_table_size, pg_indexes_size, pg_total_relation_size, and full pg_database_size(current_database()). Compare against provider dashboard measured usage, including platform overhead. Repeat after realistic update cycles and VACUUM; allow headroom for bloat and migrations.
- Exercise actual queries at 10/20 row pages, concurrent users, incremental sync and monthly aggregate queries; measure response bytes and p95 latency. Verify RLS with admin and two agents, including cross-agent deny tests.
- Plan alerts at 50/70/85/95/100% actual usage. No promise that 365,000 leads fit 500 MB until this benchmark passes. Reserve headroom, reassess monthly; archive with verified backup and explicit approval, never delete active renewals, unresolved commission, or financial history automatically.

## Current preview improvements
Only changed local records are cloned/written, overlapping queued changes coalesce, failed writes remain pending for retry. Draft deletion persists even with other drafts present. UI-only existing/draftStep flags are not stored on submitted leads. Re-saving identical commission amount/remark is a no-op. Identical blank same-day same-actor follow-up status saves are not duplicated; distinct notes/days preserved. Existing historical records are not purged. The preview still scans local records for changes and is not a production-scale load test.

## Pre-launch Clear Database
Admin-only local demo control: All Data or inclusive Date Range. Range selects leads by submission date only if eligible for safe cleanup: any issued/renewed policy, commission, history outside the date range, later modifications, active or later expiry, or an open lead with unknown expiry protects the entire lead. Salary records are protected during Date Range cleanup. Dated drafts may be removed; undated drafts only in All Data. All Data remains an explicit pre-launch full test reset. Preview counts and UTF-8 JSON payload bytes; this is NOT physical DB reclaimed size. Requires typing CLEAR. Transaction compares selection to preview and rejects stale selection; preserves people, roles/settings, initialized marker; invalidates report caches; epoch rejects older updated-app tab writes. No deletion is triggered by deploying. Externally exported PDFs/backups stay untouched.
Live integration: use dedicated test environment or explicit pre-launch mode. Fresh server-side admin authorization, explicit business-table allowlist, transaction, preview/counts and server-issued confirmation token bound to range and snapshot, preserved Auth/users/agent profiles/config/schema, backup, lock writes and increment server epoch to invalidate all device caches and reject old queued writes. Disable destructive reset by default after launch. Test rollback, account login and stale-device recovery with synthetic data. Do not truncate auth/system schemas, reset monthly provider quotas or promise physical zero MB. Live reset not implemented until authorized integration.

## Policy type
Motor is the default for legacy and new leads. Health lead entry uses policy_type, contact, phone, optional expiry, and member/DOB remark. Vehicle, insured name, initial policy number and premium are not required for new Health leads. Treat member/DOB remarks as sensitive customer data; never use real personal details in public demo. Production schema must permit nullable motor-specific fields for Health and enforce type-specific validation and RLS. Existing issued records and policy type remain immutable through lead edit. Approved Health leads with dates use the existing expiry workflow; undated Health leads stay searchable and reportable, without inventing an expiry.
