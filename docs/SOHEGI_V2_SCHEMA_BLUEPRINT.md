# Sohegi 2.0 — Database Schema Blueprint

Status: implementation blueprint; no production migration applied  
Branch: `sohegi-v2`

## 1. Relationship overview

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : has
  AUTH_USERS ||--o{ HOUSEHOLD_MEMBERS : joins
  HOUSEHOLDS ||--o{ HOUSEHOLD_MEMBERS : contains
  HOUSEHOLDS ||--o{ HOUSEHOLD_INVITATIONS : issues
  AUTH_USERS ||--o{ WALLETS : owns_personal
  HOUSEHOLDS ||--o{ WALLETS : owns_shared
  WALLETS ||--o{ TRANSACTIONS : source_or_destination
  TRANSACTIONS ||--o{ WALLET_LEDGER_ENTRIES : posts
  WALLETS ||--o{ WALLET_LEDGER_ENTRIES : receives
  TRANSACTIONS }o--|| CATEGORIES : classified_by
  HOUSEHOLDS ||--o{ BUDGETS : has
  SAVINGS_GOALS ||--o{ GOAL_ALLOCATIONS : reserves
  WALLETS ||--o{ GOAL_ALLOCATIONS : allocates_from
  DEBTS ||--o{ DEBT_PAYMENTS : receives
  TRANSACTIONS ||--o{ DEBT_PAYMENTS : records
  AUTH_USERS ||--o{ AUDIT_LOGS : acts
```

## 2. Canonical tables and key constraints

| Table | Primary key | Required relationship / invariant |
|---|---|---|
| profiles | id = auth.users.id | One profile per Auth user |
| households | id | IDR currency at launch |
| household_members | id | At most one active membership per user |
| household_invitations | id | Single-use hashed token; email-bound; expiring |
| wallets | id | Exactly one owner scope: personal user OR shared household |
| categories | id | Exactly one owner scope: personal user OR shared household |
| transactions | id | Exactly one owner scope; amount positive; immutable posted scope |
| wallet_ledger_entries | id | Signed delta; written only by trusted atomic operation |
| budgets | id | Exactly one owner scope; custom date range |
| savings_goals | id | Exactly one owner scope |
| goal_allocations | id | Goal and wallet must have compatible scope |
| debts | id | Exactly one owner scope |
| debt_payments | id | Links debt, transaction, and amount |
| recurring_rules | id | Same scope as target wallet/category |
| attachments | id | Storage object linked to transaction |
| notifications | id | Recipient user; channel and delivery status |
| audit_logs | id | Append-only; household_id nullable for personal events |

For all financial amount fields, use signed/unsigned `bigint` integer rupiah with explicit positive/negative semantics. Do not use floating point. For transaction amounts, store positive magnitudes; only ledger `amount_delta` is signed.

## 3. Important constraints and indexes

Create and verify (exact SQL to be authored in migration after schema review):

- Unique active membership: partial unique index on `household_members(user_id) WHERE status='active'`.
- Household membership lookup: index `household_members(household_id, status, user_id)`.
- Invitations: unique `token_hash`; index `(household_id, email_normalized, expires_at)` for pending invitations.
- Wallet scope indexes: `wallets(owner_user_id, is_active)` and `wallets(household_id, is_active)`.
- Transactions: indexes `(owner_user_id, transaction_date DESC)`, `(household_id, transaction_date DESC)`, `(source_wallet_id, transaction_date DESC)`, `(destination_wallet_id, transaction_date DESC)`, and partial indexes for active/deleted records.
- Ledger: indexes `(wallet_id, created_at)`, unique protection against duplicate transaction posting per wallet/entry role.
- Categories: owner/household + type + active indexes.
- Budgets: owner/household + date range indexes.
- Audit: `(household_id, created_at DESC)`, `(actor_id, created_at DESC)`.
- Index every foreign key not already covered by a suitable leading index.
- Add check constraints for scope ownership, valid transaction shape by type, date ranges, positive limits, and IDR-only currency.

## 4. Transaction shape invariants

- Income: destination wallet required; source wallet null; category type income.
- Expense: source wallet required; destination wallet null; category type expense.
- Transfer: source and destination required and different; category null by default; two ledger entries of equal magnitude and opposite sign.
- Opening balance: generated only through wallet creation/initialization; idempotent.
- Adjustment: privileged reconciliation workflow only.
- Transaction and wallet must share the same scope and owner/household.
- For v2 initial safety, transfers are restricted to wallets in the same scope. Cross-scope transfer (personal ↔ shared) is deferred pending explicit product decision.
- Deleting/restoring a transaction updates ledger visibility atomically and writes audit records.

## 5. Existing phase 1 schema mapping

The currently inspected production schema has these eight public tables and their initial row counts were zero at audit time:

| Existing table | v2 treatment |
|---|---|
| households | Evolve; keep stable IDs where safe |
| household_members | Evolve: role/status lifecycle and one-active-household constraint |
| wallets | Evolve to explicit personal/shared scope and owner_user_id |
| categories | Evolve to explicit personal/shared scope |
| budgets | Evolve to flexible personal/shared date-range budgets |
| recurring_rules | Evolve with scope and idempotent schedule processing |
| transactions | Evolve business transaction shape and preserve history |
| audit_logs | Evolve to append-only, personal/shared scope-aware audit |

No assumption that the database is empty should replace a fresh backup and pre-migration row-count check. Local browser state is separate from database rows and needs its own export/import decision.

## 6. Migration sequence

1. Snapshot current production schema, policies, grants, functions, and row counts; export any relevant localStorage data before user cutover.
2. Add new nullable columns and new tables without dropping or renaming old columns.
3. Backfill and validate ownership/scope fields for any existing records.
4. Add constraints as NOT VALID where appropriate, validate after data checks.
5. Add indexes (concurrently where operationally appropriate).
6. Deploy compatible application code that can read the new schema.
7. Verify RLS and all role scenarios with test accounts.
8. Switch app writes to the new canonical transaction/ledger flow.
9. Only after reconciliation and a retention window, plan removal of obsolete columns/tables in a separate approved migration.

Never run destructive reset SQL as part of rebuild. Never use a production service-role key in browser code.

## 7. Required automated tests

- New user can create one household and becomes Admin.
- Invitation is email-bound, single-use, expires, and cannot be accepted by a user already active in another household.
- Member cannot self-assign Admin or insert membership directly.
- Admin and Member can read shared household records.
- Member can edit any shared transaction in that household and the audit log captures the actual actor.
- Member cannot read/edit another user's personal wallet/transaction.
- User in another household cannot access any household data by guessing UUIDs.
- Removed member immediately loses shared data access.
- Income/expense/transfer ledger postings are atomic and idempotent.
- Transfers do not inflate income/expense reports.
- Soft-delete excludes a transaction from active balance; restore reinstates it once.
- Audit log cannot be modified/deleted by ordinary roles.
- IDR validation rejects unsupported currency codes in v2 launch.
