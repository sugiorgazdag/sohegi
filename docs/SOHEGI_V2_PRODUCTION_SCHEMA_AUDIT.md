# Sohegi 2.0 — Production Schema & Security Audit

**Project:** `sxygjwbdpkpaatbeimmo`  
**Repository branch:** `sohegi-v2`  
**Audit date:** 2026-12-26  
**Scope:** Read-only inventory of the current Supabase `public` schema, RLS policies, grants, functions, indexes, constraints, migration history, and the repository's existing migration file.

## Executive summary

The existing Supabase database is the Phase 1 schema, not the target Sohegi 2.0 model. The eight existing public tables currently report zero rows and all eight have RLS enabled. The database is not migration-history aligned with the repository: Supabase reports no applied migrations, while the branch contains `supabase/migrations/0001_sohegi_schema.sql`.

**Do not run the repository's current `0001_sohegi_schema.sql` against this database as a normal first migration.** It creates the legacy schema and is not a clean baseline for the already-existing objects. Establish migration-history alignment deliberately before any schema deployment.

No database changes, policy changes, function changes, migrations, or production data writes were performed during this audit.

## 1. Existing schema

The following public tables were found, each with RLS enabled and reported row count 0 at audit time:

- `households`
- `household_members`
- `wallets`
- `categories`
- `budgets`
- `recurring_rules`
- `transactions`
- `audit_logs`

The current design is household-centric. For example, wallets and transactions require `household_id`; they do not yet implement the target `scope = personal/shared` plus explicit `owner_user_id` model. There is no dedicated profiles or household invitation table, and no canonical wallet ledger table.

The existing household-member role constraint includes `viewer`, while the approved v2 roles are `admin` and `member`.

A zero database row count does not establish that users have no browser-local data. The legacy app's localStorage state must be considered separately during cutover and migration planning.

## 2. Migration history and repository drift

- Repository branch contains `supabase/migrations/0001_sohegi_schema.sql`.
- Supabase migration listing returned an empty migration history.
- The live database nevertheless contains the objects described by that legacy SQL file.

This is migration drift / an unbaselined database. Do not run a normal migration push until the existing schema has been reconciled with migration history. Do not drop and recreate the schema to make the history appear clean.

## 3. Security findings

### 3.1 SECURITY DEFINER functions exposed to public execution

The following four functions are `SECURITY DEFINER` and have default `PUBLIC EXECUTE` privileges:

- `public.can_write_household(uuid)`
- `public.is_household_admin(uuid)`
- `public.is_household_member(uuid)`
- `public.purge_expired_transactions()`

Supabase Security Advisor independently reports these as executable by both `anon` and `authenticated`.

The most sensitive finding is `purge_expired_transactions()`: its body hard-deletes transactions whose `deleted_at` is older than 30 days. Because it is callable through the exposed public schema, this should be treated as a priority security issue. Do not invoke it during testing. Review the retention requirement and replace it with a restricted scheduled/administrative execution path before enabling any purge schedule.

### 3.2 Mutable search_path

Security Advisor reports five functions without a fixed safe `search_path`:

- `public.set_updated_at()`
- `public.purge_expired_transactions()`
- `public.is_household_member(uuid)`
- `public.is_household_admin(uuid)`
- `public.can_write_household(uuid)`

Any retained privileged function must use a safe search path (prefer an empty path with fully qualified object references), and its execute grants must be explicit and minimal.

### 3.3 RLS policy design issues

Observed legacy policies include:

- Policies target `{public}` rather than explicitly targeting `authenticated`.
- `members_insert_admin_or_self` allows a user to insert their own membership row when `user_id = auth.uid()`; membership creation must instead be a trusted invitation/household-creation flow.
- `transactions_update` has no `WITH CHECK`, so the policy does not fully constrain the resulting row.
- `members_update_admin` and `households_update_admin` likewise lack `WITH CHECK`.
- Existing transaction permissions do not encode the approved v2 rule that Members can edit all shared transactions but can soft-delete/restore only their own; Admin can soft-delete/restore any shared transaction.
- Existing audit read policy gives all household members visibility into all household logs, unlike the approved v2 visibility rule (Admin: all household events; Member: own actor events).

These policies need a deliberate replacement plan and RLS tests, not a broad blanket policy rewrite without test coverage.

### 3.4 Table grants

The grants inventory showed `anon` and `authenticated` with privileges including `REFERENCES`, `TRIGGER`, and `TRUNCATE` on legacy public tables. Review and revoke unnecessary table privileges, then grant only the minimum operations required to authenticated application users. RLS is not a substitute for removing unnecessary SQL privileges such as TRUNCATE.

## 4. v2 model gaps

The current database does not yet contain the approved v2 foundations:

- `profiles`
- `household_invitations`
- active membership lifecycle/status and the one-active-household partial unique constraint
- explicit personal/shared ownership on wallets, categories, budgets, recurring rules, and transactions
- wallet ledger entries and atomic posting operations
- personal-scope audit visibility and household audit actor filtering
- savings goals and other later-phase supporting entities

The initial migration plan must be additive and phased. Do not force all of these into one high-risk production migration.

## 5. Recommended implementation sequence

1. Preserve the current schema and establish a reviewed baseline for the existing database migration history.
2. Build and test a v2 foundation migration on an isolated Supabase development database/branch.
3. Implement profiles, invitation lifecycle, household membership status, and one-active-household enforcement.
4. Add explicit scope/ownership columns and backfill rules; keep old columns during the compatibility window.
5. Implement RLS policies and role tests before enabling personal/shared client flows.
6. Implement the ledger and atomic transaction operations, with reconciliation tests.
7. Only after verified tests, plan production rollout, backup, localStorage export/import, and cutover.
8. Keep hard-delete/purge disabled until the recycle-bin retention and privileged execution model are reviewed.

## 6. Required verification scenarios

- A Member cannot create or self-promote a household membership.
- A user cannot join a second active household.
- Personal wallets and transactions are visible only to their owner, including when that owner belongs to a household.
- Every active household member can read shared wallets and transactions.
- Member can edit any shared household transaction.
- Member can soft-delete and restore only transactions they created.
- Admin can soft-delete and restore any shared household transaction.
- Member sees only their own actor audit events; Admin sees all household events.
- Removed members immediately lose household access.
- An unauthenticated caller cannot execute privileged helpers or data-purge functions.
- Ledger postings are atomic, idempotent, and balanced for transfers.
- No cross-scope or cross-household wallet reference can be posted.

## 7. Explicit non-actions

This audit did not:

- execute SQL DDL or DML;
- change any RLS policy or grant;
- call the purge function;
- create, merge, or reset a Supabase development branch;
- alter Supabase migration history;
- change Vercel settings or deploy the app.
