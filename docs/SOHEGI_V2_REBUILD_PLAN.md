# Sohegi 2.0 — Rebuild Preparation

Status: planning / preparation only  
Target branch: `sohegi-v2`  
Baseline: `main`  
Product direction: Hybrid personal + family finance, optimized for couples  
Deployment decision: production validation requested, with isolated test data and guarded releases

## 1. Product decisions

- Hybrid personal and family finance.
- Initial target users: couples / households.
- Each person has their own account; personal and shared transactions are distinct.
- Admin invites members by email; invitee sets their own password.
- Roles: Admin and Member, enforced server-side and in database policies.
- Admin/member data access must distinguish personal wallets/transactions from shared household data.
- Wallet types: personal, shared, bank, e-wallet, cash.
- Transactions support income, expense, and transfers. Transfers must not be counted as income or expense.
- Users manage their own categories.
- Flexible multiple budgets, including personal and household scopes.
- Dashboard includes balance, income/expense, cash flow, budget usage, and key charts.
- Analytics: statistics and automatic rule-based insights; AI assistant deferred, but architecture should not block it.
- Reports: weekly, monthly, yearly, and custom date range.
- Notifications: in-app, email, push.
- Activity log records all important actions.
- Soft delete with Recycle Bin and restore.
- Receipt OCR target: merchant, line items, amount, date, category; user confirms extracted data before posting.
- Savings goals support progress tracking and allocated balance.
- Debt, receivables, installments, recurring transactions, import/export, backup/restore are in scope.
- Visual identity may be redesigned completely; desired visual direction is clean, minimal, professional banking UX.
- Responsive experience across mobile, tablet, desktop.

## 2. Audit baseline and known risks

Initial inspection of phase 1 indicated:
- App state is centered on localStorage key `sohegi_state_v1`.
- Seed/demo state is created when local state is absent; demo reset functionality exists.
- Supabase schema exists but app-wide persistent CRUD was not established in the inspected provider.
- Existing public schema includes households, household_members, wallets, categories, budgets, recurring_rules, transactions, audit_logs.
- Initial row-count check returned zero rows for those eight core tables. This does not prove localStorage or other schemas contain no user data.
- Initial Supabase security review raised concerns around self-joining household membership, incomplete UPDATE checks, broad function execution grants, SECURITY DEFINER functions, and function search_path hardening.
- Performance review raised missing foreign-key indexes and overlapping/inefficient RLS policies.
- Test scripts were not evident in the inspected package manifest.

These are audit leads, not permission to modify production. Re-run checks against current schema and code before applying any migration or remediation.

## 3. Rebuild architecture principles

1. Supabase PostgreSQL is the source of truth. Browser storage may cache preferences or drafts only; it must not be the authoritative financial ledger.
2. Supabase Auth owns identity. Never create an application password system or store passwords in app tables.
3. Every protected query and mutation is authorized server-side and by RLS. Hiding UI controls is not authorization.
4. Household membership must be invitation/approval based. A user cannot add themselves to an arbitrary household.
5. Personal and shared records have explicit ownership/scope semantics.
6. Financial writes are transactional. Transfers use paired ledger entries or an equivalent atomic model; no double-counting.
7. Monetary values use integer minor units or PostgreSQL numeric with explicit currency; never floating point.
8. Audit events are append-only to normal application roles. Soft deletion retains actor, timestamp, and restoration metadata.
9. Migrations are additive, versioned, reviewed, and reversible where practical. Do not reset or drop existing production data.
10. Seed/demo data is opt-in and isolated from real household data.
11. Secrets stay in environment configuration; never commit service-role keys.
12. Receipt OCR and notifications are asynchronous services with retry/idempotency behavior.

## 4. Proposed application structure

```text
src/
  app/
    (auth)/
    (app)/
    api/
  components/
    ui/
    layout/
  features/
    auth/
    profiles/
    households/
    wallets/
    transactions/
    categories/
    budgets/
    goals/
    debts/
    recurring/
    reports/
    notifications/
    activity/
  lib/
    supabase/
    auth/
    permissions/
    validation/
    money/
  types/
supabase/
  migrations/
  functions/
tests/
  unit/
  integration/
  e2e/
docs/
```

## 5. Proposed delivery sequence

### Milestone 0 — Repository and environment safety
- Keep phase 1 `main` unchanged.
- Work only on `sohegi-v2` until an explicit release decision.
- Inspect Vercel project branch settings and production domain behavior before connecting this branch.
- Confirm backup/restore procedure and Supabase migration workflow.
- Create isolated test household and dedicated test accounts before production validation.
- Verify current production data and localStorage migration requirements.

### Milestone 1 — Domain model and security
- Define profiles, households, memberships, invitations, wallet ownership/scope, and transaction model.
- Define Admin/Member permission matrix.
- Design and test RLS, indexes, constraints, and append-only audit model.
- Add automated authorization tests for cross-household and personal/shared data isolation.

### Milestone 2 — Authentication and household onboarding
- Supabase Auth registration/login/session.
- Email invitation and acceptance flow.
- Profile management and household membership lifecycle.
- Member removal detaches membership while preserving historical financial records.

### Milestone 3 — Financial core
- Wallets, opening balances, categories, income, expenses, transfers.
- Atomic balance-affecting writes and idempotency.
- Recycle Bin, restore, and audit trail.
- Reconciliation tests for balances and transfers.

### Milestone 4 — Budgeting and planning
- Flexible personal and household budgets.
- Savings goals and allocations.
- Debt, receivables, installments, recurring rules.

### Milestone 5 — Dashboard and reports
- Dashboard aggregates and rule-based insights.
- Weekly/monthly/yearly/custom reports.
- CSV/XLSX/PDF import/export paths.

### Milestone 6 — Automation
- Receipt OCR with human confirmation.
- In-app/email/push notifications.
- Scheduled reminders and recurring transaction processing.
- Backup/restore procedures.

### Milestone 7 — UX redesign and release hardening
- New brand identity and clean banking visual system.
- Responsive layouts and accessibility.
- E2E, security, performance, and recovery tests.
- Production rollout with monitoring and rollback plan.

## 6. Production validation guardrails

The requested test environment is production. This is higher risk than staging. Production validation must therefore use:
- Dedicated test users and a clearly named test household.
- No real financial records in test scenarios.
- No destructive test against real accounts.
- Backup and tested restore path before schema changes.
- RLS tests using actual authenticated user contexts.
- Small, reviewed migrations; no broad reset/drop.
- Deployment preview/build checks where available before production promotion.
- Explicit release checkpoints and rollback plan.

A Vercel preview deployment is still recommended for build/UI validation even if final acceptance tests are performed against production with isolated test data. Production branch/domain configuration must be inspected before pushing code.

## 7. Immediate next tasks

1. Inspect repository tree, package scripts, Next.js config, environment variable names, Supabase migrations, and Vercel Git integration.
2. Re-run a complete database schema/RLS/function/grant audit.
3. Produce a permission matrix and normalized data model before writing application code.
4. Add a migration/data safety plan, including any localStorage export/import path needed for existing users.
5. Establish lint, typecheck, unit, integration, and E2E commands.
6. Implement only the foundation after the above contracts are reviewed.

## 8. Non-goals for the initial rebuild foundation

- Do not ship AI chat yet.
- Do not connect real bank feeds unless separately scoped and authorized.
- Do not automatically delete phase 1 data or demo state.
- Do not merge `sohegi-v2` into `main` or change production deployment settings as part of preparation.
