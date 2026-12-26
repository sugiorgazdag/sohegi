# Sohegi 2.0 — Final Domain Model & Permission Matrix

Status: product decisions locked; technical design ready for implementation review  
Branch: `sohegi-v2`

## 1. Locked product decisions

- One active household per user at a time. A user can still use personal finance features without a household.
- Roles at launch: `admin` and `member` only.
- Members can create and edit **all shared household transactions**, including transactions created by other members.
- Currency at launch: IDR only. Persist currency code (`IDR`) on financial scopes/records so future multi-currency support does not require redesign.
- Admin invites members by email; invitee accepts and sets their own password through Supabase Auth.
- Removing a member revokes access but preserves historical records and audit history.
- Personal records remain private to their owner; membership in a household does not grant a spouse access to personal wallets or transactions.
- Soft delete and Recycle Bin are required. Important actions are audited.
- Responsive application; clean, minimal, professional financial-product visual direction.
- AI assistant is deferred; analytics and rule-based insights are in scope.

## 2. Identity and household lifecycle

### `profiles`
- `id uuid primary key references auth.users(id)`
- `display_name text not null`
- `avatar_path text null`
- `locale text not null default 'id-ID'`
- `created_at`, `updated_at`

Auth credentials remain exclusively in Supabase Auth. Never store passwords in `profiles`.

### `households`
- `id uuid primary key`
- `name text not null`
- `currency_code text not null default 'IDR' check (currency_code = 'IDR')`
- `cycle_start_day int not null default 1 check (cycle_start_day between 1 and 28)`
- `created_by uuid references auth.users(id)`
- timestamps and optional `deleted_at`

### `household_members`
- `id uuid primary key`
- `household_id uuid not null references households(id)`
- `user_id uuid not null references auth.users(id)`
- `role text not null check (role in ('admin','member'))`
- `status text not null check (status in ('active','removed'))`
- `joined_at timestamptz`, `removed_at timestamptz`
- unique active membership per user via partial unique index on `user_id where status='active'`
- unique `(household_id,user_id)` if membership rows are reactivated in place; otherwise use a membership-history design with a unique active partial index.

The single-household rule means **one active household membership**, not a permanent ban on ever joining another household after leaving one. Household membership must only be created by a validated invitation acceptance or trusted household-creation flow, never by arbitrary client INSERT.

### `household_invitations`
- `id uuid primary key`
- `household_id uuid not null`
- `email_normalized citext/text not null`
- `role text not null default 'member' check (role in ('admin','member'))`
- `token_hash text not null unique` (never store raw invitation token)
- `expires_at timestamptz not null`
- `invited_by uuid not null`
- `accepted_by uuid null`, `accepted_at timestamptz null`, `revoked_at timestamptz null`
- `created_at timestamptz not null default now()`

Acceptance validates token hash, expiry, pending status, authenticated email match, and absence of another active household membership in one trusted transaction.

## 3. Personal and shared ownership

### `wallets`
- `id uuid primary key`
- `scope text not null check (scope in ('personal','shared'))`
- `owner_user_id uuid null references auth.users(id)`
- `household_id uuid null references households(id)`
- `name text not null`
- `type text not null check (type in ('cash','bank','ewallet','savings','credit'))`
- `currency_code text not null default 'IDR' check (currency_code='IDR')`
- `opening_balance bigint not null default 0` (integer rupiah; signed value allowed only if credit-wallet rules explicitly permit it)
- `is_active boolean not null default true`
- `created_by uuid not null`, timestamps, `deleted_at`

Constraint: personal wallet requires `owner_user_id` and null `household_id`; shared wallet requires `household_id` and null `owner_user_id`. Enforce owner/scope consistency in database constraints and RLS.

Personal wallets are readable/writable only by their owner. Shared wallets are visible to active members of the owning household. A household Admin cannot automatically read a member's personal wallet.

## 4. Categories and flexible budgets

### `categories`
- `id uuid primary key`
- `scope text check (scope in ('personal','shared'))`
- `owner_user_id uuid null`, `household_id uuid null`
- `name text not null`, `type text check (type in ('income','expense'))`
- optional `icon`, `color`, `is_active`, timestamps, `deleted_at`
- same ownership consistency rule as wallets.

Users can create, edit, and deactivate their own personal categories. For shared categories, both Admin and Member may create/edit categories because the product decision is user-managed categories; all changes are audited. Hard deletion is blocked when referenced by financial history; use inactive/soft-delete instead.

### `budgets`
- `id uuid primary key`
- `scope text check (scope in ('personal','shared'))`
- `owner_user_id uuid null`, `household_id uuid null`
- `name text not null`, `amount_limit bigint not null check (amount_limit >= 0)`
- `category_id uuid null`
- `period_type text check (period_type in ('monthly','custom'))`
- `starts_on date not null`, `ends_on date not null`
- `created_by uuid not null`, timestamps, `deleted_at`
- enforce `ends_on >= starts_on` and ownership consistency.

This supports multiple budgets, personal and shared scopes, and custom date ranges. For category budgets, category scope must match budget scope. Budget consumption is derived from active expense ledger entries in the relevant date range, not manually edited counters.

## 5. Transactions and balance ledger

Use a business transaction table plus a canonical wallet ledger. This separates the user's transaction description from the actual wallet balance effects.

### `transactions`
- `id uuid primary key`
- `scope text check (scope in ('personal','shared'))`
- `owner_user_id uuid null`, `household_id uuid null`
- `type text check (type in ('income','expense','transfer','opening_balance','adjustment'))`
- `amount bigint not null check (amount > 0)` for normal income/expense/transfer; opening/adjustment rules defined by controlled operation
- `currency_code text not null default 'IDR' check (currency_code='IDR')`
- `transaction_date date not null`
- `source_wallet_id uuid null`, `destination_wallet_id uuid null`
- `category_id uuid null`, `merchant text null`, `notes text null`
- `created_by uuid not null`, `updated_by uuid null`
- `deleted_at timestamptz null`, `deleted_by uuid null`, timestamps
- `idempotency_key uuid/text null` unique per actor or scope for retry-safe writes.

Rules:
- Income: one destination wallet and one positive ledger posting.
- Expense: one source wallet and one negative ledger posting.
- Transfer: source and destination wallets are both required, must differ, amount is positive, and two balanced ledger postings are inserted atomically.
- Opening balance: generated from the wallet's initial balance exactly once; never create a second opening balance on edit.
- Adjustment: restricted to explicit reconciliation workflow and always audited.
- Transfer does not count as income or expense in reports.
- All referenced wallets/categories must belong to the same scope/owner or household. No cross-household references.
- A transaction's scope and owner/household are immutable after posting unless a trusted migration/reclassification workflow is used.

### `wallet_ledger_entries`
- `id uuid primary key`
- `transaction_id uuid not null references transactions(id)`
- `wallet_id uuid not null references wallets(id)`
- `entry_role text check (entry_role in ('income','expense','transfer_out','transfer_in','opening_balance','adjustment'))`
- `amount_delta bigint not null` (signed integer rupiah)
- `created_at timestamptz not null default now()`
- Unique constraints prevent duplicate postings for the same transaction/wallet/role.

Balance = opening balance plus active ledger deltas. Ledger rows are created/changed only by trusted atomic database operations. Normal clients cannot directly update/delete ledger entries. Soft-delete/restore must atomically void/reinstate associated postings and write audit events. Reconciliation tests compare wallet balances to ledger sums.

## 6. Other planned entities

| Table | Main fields / purpose |
|---|---|
| `savings_goals` | scope, owner/household, name, target_amount, target_date, status |
| `goal_allocations` | goal_id, wallet_id, amount, allocated_at; reserved amount tracked without silently moving wallet cash |
| `debts` | scope, owner/household, direction (payable/receivable), counterparty, principal, due_date, status |
| `debt_payments` | debt_id, transaction_id, amount, paid_at |
| `recurring_rules` | scope, wallet_id, category_id, type, amount, frequency, next_run_at, idempotency key |
| `attachments` | transaction_id, storage_path, mime_type, size, uploaded_by |
| `notifications` | user_id, type, payload, read_at, sent_at, delivery channel/status |
| `audit_logs` | household_id nullable, actor_id, entity_type/id, action, before/after metadata, created_at |
| `receipt_extractions` | uploaded attachment, OCR output, review status; user confirms before creating transaction |

AI chat is not part of initial implementation. Keep analytics logic in a service layer so an AI interface can be added later without changing the ledger.

## 7. Final permission matrix

All permissions below are further constrained by scope ownership, active household membership, and RLS. UI visibility is not a security boundary.

| Resource / action | Admin | Member |
|---|---|---|
| Read own personal wallets/transactions/categories/budgets | Own only | Own only |
| Create/edit own personal financial data | Yes | Yes |
| Read shared household wallets and transactions | Yes | Yes |
| Create shared transactions | Yes | Yes |
| Edit **any** shared household transaction | Yes | **Yes** |
| Soft-delete shared transaction | Yes, any | Own transactions only (conservative default) |
| Restore shared transaction | Yes, any | Own deleted transactions only (conservative default) |
| Create/edit shared categories | Yes | Yes |
| Create/edit shared budgets | Yes | Yes |
| Create/edit shared savings goals | Yes | Yes |
| Create/edit shared recurring rules | Yes | Yes |
| Invite members / revoke invitations | Yes | No |
| Remove members / change roles | Yes | No |
| Edit household settings | Yes | No |
| View full household audit log | Yes | Own actor events only |
| Permanently delete financial history | No normal UI path; restricted retention/admin process | No |
| View another member's personal data | No | No |

**Interpretation of "Member can edit all transactions":** applies to shared transactions in the one household only. It does not grant access to another user's personal transactions. Every edit stores actor, timestamp, and before/after audit metadata.

**Deletion policy:** Member may soft-delete only transactions they created; Admin may soft-delete any shared transaction. This is a conservative default because the decision explicitly granted all-edit rights but did not grant all-delete rights. Confirm before coding if Member should also delete any shared transaction.

## 8. Audit log visibility and integrity

- Admin can inspect all household activity.
- Member can inspect their own activity events only.
- Audit events are append-only to application roles; normal users cannot UPDATE or DELETE them.
- Log actor, role snapshot, entity, action, timestamp, and safe before/after metadata.
- Do not store passwords, raw invite tokens, API keys, or unnecessary sensitive receipt contents in audit JSON.
- Personal activity logs are private to the personal owner; household admins do not inherit access to them.

## 9. RLS / database enforcement requirements

- Enable RLS on every exposed table, default deny.
- Use `TO authenticated` plus explicit owner or active-household predicates; role alone is not authorization.
- Use `USING` and `WITH CHECK` for UPDATE.
- Do not trust `user_metadata` for roles/authorization.
- Prevent client INSERT/UPDATE of membership role, household ID, owner ID, created_by, ledger postings, or audit actor fields without trusted validation.
- Invitation acceptance must be a trusted atomic operation validating email, token, expiry, single-use state, and the one-active-household constraint.
- Keep security-definer functions out of exposed schemas where possible. If required, use an empty/safe search_path, schema-qualified objects, explicit auth checks, and revoke EXECUTE from PUBLIC/anon.
- Views must use `security_invoker = true` when supported, or be placed in a non-exposed schema/revoked.
- Index all foreign keys and common RLS predicates, especially `user_id`, `household_id`, `wallet_id`, `transaction_date`, `deleted_at`.
- Use server/database transactions for multi-row financial writes; do not update balances directly from browser code.
- Automated RLS tests must cover two users in one household, two users in separate households, personal-vs-shared isolation, removed-member access, role escalation, and IDOR attempts.

## 10. Product decisions still requiring confirmation before implementation

1. Should Member be allowed to soft-delete and restore **any** shared transaction, or only their own? Current conservative default: own only.
2. Can transfers move money between personal and shared wallets, or only between wallets of the same scope? Current safe default: same scope only.
3. Are household audit logs for Admin only + Member own events acceptable? Current default: yes.
4. Should all active members see every shared wallet? Current default: yes; wallet-level private sharing is out of scope for v2 launch.

No production schema has been changed by this design document. Create migrations only after the remaining policy decisions are confirmed and reviewed.
