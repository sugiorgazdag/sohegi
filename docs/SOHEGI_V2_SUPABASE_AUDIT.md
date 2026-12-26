# Sohegi 2.0 — Supabase Database Audit

Audit date: 2026-12-26
Project: `sxygjwbdpkpaatbeimmo`
Target application branch: `sohegi-v2`
Status: read-only audit; no database changes applied

## Executive summary

The connected Supabase project currently contains eight public tables:
`households`, `household_members`, `wallets`, `categories`, `budgets`,
`recurring_rules`, `transactions`, and `audit_logs`. All eight have RLS enabled.
The database migration history returned no entries, and the repository's
`supabase/migrations/` directory is empty. The existing schema therefore appears
to have been created outside the checked-in migration workflow. This must be
reconciled before any migration is applied; blindly applying a new migration
could collide with existing objects or leave migration history out of sync.

The row estimates returned zero for all eight tables. These are planner/statistics
estimates, not a substitute for a transactionally consistent backup and exact
pre-change count. They also say nothing about browser localStorage or Storage objects.

## Findings

### Critical security and authorization concerns

1. All eight public tables grant table privileges to `anon` and `authenticated`.
   The ACL snapshot includes elevated privileges such as DELETE and TRUNCATE.
   RLS does not protect against TRUNCATE. Review and reduce table grants to the
   minimum required by the application; in particular, remove TRUNCATE and other
   unnecessary elevated privileges from client roles.
2. Every existing RLS policy is declared for `public`, rather than explicitly
   targeting `authenticated`. Predicates often call helper functions, but the
   role scope should be narrowed and policies should be rewritten to the v2 model.
3. Current `household_members` INSERT policy allows a user to insert themselves
   into a household when `user_id = auth.uid()`. This is self-join / IDOR risk.
   Membership creation must be restricted to a trusted invitation-acceptance
   or household-creation operation.
4. Current `household_members` UPDATE policy checks Admin in `USING` but has
   no `WITH CHECK`. It does not adequately protect role/household/user reassignment.
5. Current transaction UPDATE policy uses `can_write_household`, which gives
   both Admin and Member broad edit access. This matches the confirmed shared
   transaction edit decision, but deletion/restore must be implemented as
   soft-delete state transitions with actor-aware authorization; the current
   physical DELETE policy only permits Admin.
6. `purge_expired_transactions()` is SECURITY DEFINER and executable by
   `authenticated`. It physically deletes transactions whose soft-delete age
   exceeds 30 days. This function must not be a public RPC. Revoke execution from
   PUBLIC/anon/authenticated and move scheduled retention to a trusted scheduler
   or tightly controlled backend operation.
7. Three SECURITY DEFINER helper functions
   (`can_write_household`, `is_household_admin`, `is_household_member`)
   are executable by `authenticated`. Their current bodies only return membership
   booleans, but their execution grants and mutable search_path still require
   hardening. Keep any required privileged helpers in a non-exposed schema where
   practical, schema-qualify references, set a safe search_path, and grant only
   the intended callers.
8. Five public functions have no configured search_path:
   `can_write_household`, `is_household_admin`, `is_household_member`,
   `purge_expired_transactions`, and `set_updated_at`.

### Product-model gaps against the locked Sohegi 2.0 decisions

- `household_members.role` currently allows `admin`, `member`, and `viewer`;
  v2 launch roles are only `admin` and `member`.
- Membership has no active/removed lifecycle fields and no partial unique
  constraint enforcing one active household per user.
- There is no `profiles` or `household_invitations` table.
- Wallets, categories, budgets, and transactions are household-only; they lack
  explicit personal/shared scope and personal owner columns.
- Transactions are not yet backed by a canonical wallet ledger table.
- Existing budgets are cycle-key based rather than flexible date-range budgets.
- Existing audit policy exposes all household audit events to every household
  member; v2 requires Admin to see all events and Member to see only their own.
- The current shared category, budget, wallet and recurring-rule policies are
  Admin-only for writes in several places, while the v2 decision allows Admin
  and Member to manage shared categories, budgets, goals and recurring rules.

### Performance / integrity

- Supabase checks reported 16 foreign keys without covering indexes.
- Supabase checks reported 20 multiple-permissive-policy findings, mainly because
  a write-for-Admin `ALL` policy overlaps a SELECT policy.
- Existing foreign-key actions include cascading deletes from households to
  financial tables and from categories to budgets. v2 should prefer soft-delete
  and preservation of financial history; destructive cascades require review.
- The existing schema has no canonical personal/shared ownership constraints.

## Confirmed baseline facts

- Eight public tables have RLS enabled.
- Table statistics currently estimate zero live rows for all eight tables.
- Supabase migration history: empty.
- Repository `supabase/migrations/`: empty.
- Repository `supabase/seed.sql` contains commented-out household wallet/category
  sample inserts; it is not an active seed script.
- No production schema, data, grants, policies, or functions were modified by
  this audit.

## Migration gate — do not skip

Before writing or applying a runnable migration:

1. Take a recoverable Supabase backup and confirm restore capability.
2. Capture a full schema snapshot, exact row counts, grants/default privileges,
   RLS policies, functions, triggers, indexes, constraints, extensions, and
   Storage bucket/policy state.
3. Establish how the pre-existing schema will be represented in migration
   history. Because the remote history is empty while the schema already exists,
   do not simply apply a fresh `CREATE TABLE` migration to production.
4. Prefer a dedicated Supabase development branch/database for migration tests.
   Do not reset or merge a branch without an explicit review of the data-loss
   implications.
5. Build additive, compatibility-aware changes; do not drop existing columns or
   tables in the foundation migration.
6. Add RLS integration tests for Admin, Member, another household, removed
   member, and personal-vs-shared isolation before any production promotion.

## Recommended next implementation sequence

1. Resolve migration-history baseline / schema drift.
2. Add profiles, membership lifecycle, invitation records, and secure trusted
   onboarding functions.
3. Add personal/shared scope columns and ownership constraints to financial
   entities without deleting phase-1 fields.
4. Rework RLS/grants and harden SECURITY DEFINER functions.
5. Add wallet ledger and atomic posting operations.
6. Add automated RLS, ledger, restore, and invitation tests.
