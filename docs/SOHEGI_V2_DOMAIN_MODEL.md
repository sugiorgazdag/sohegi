# Sohegi 2.0 — Domain Model & Access Matrix (Draft)

Status: design draft; review before SQL migrations  
Branch: `sohegi-v2`

## 1. Identity and membership

- `auth.users` is the identity source; never duplicate credentials.
- `profiles` stores display name, avatar, locale, and preferences keyed by auth user ID.
- `households` represents a shared financial space.
- `household_members` links a user to a household and stores role, membership status, invited/accepted timestamps.
- `household_invitations` stores a hashed, expiring, single-use invitation token, invited email, role, inviter, and accepted/revoked timestamps. Do not store raw invitation secrets.
- Removing a member revokes membership access; it must not cascade-delete transactions, audit records, or other financial history.
- A user may have personal finance records without belonging to a household, and may belong to more than one household if product policy allows it.

## 2. Personal vs shared financial ownership

Every wallet has an explicit scope:
- `personal`: owned by one authenticated user; `owner_user_id` is required and `household_id` is null.
- `shared`: belongs to one household; `household_id` is required and `owner_user_id` is not the access authority.

Every transaction is linked to exactly one wallet and records `created_by` / `updated_by`. Access is derived from wallet scope plus authenticated user membership, not from client-supplied owner IDs.

A shared transaction is visible to authorized members of that household. A personal transaction is visible only to its owner (and explicitly authorized service/admin workflows, never automatically to a spouse).

## 3. Financial ledger rules

- Store currency explicitly per wallet/transaction. Use integer minor units (e.g. rupiah as integer) or PostgreSQL `numeric`; do not use floating-point money.
- Opening balance is represented as a typed opening-balance ledger entry or an immutable opening-balance record included in balance calculation.
- Balance is derived from opening balance plus posted ledger entries. If a cached balance is later introduced, update it atomically and reconcile it against the ledger.
- Income and expense affect cash balance; transfers do not count as income or expense.
- A transfer is one logical transfer record with two linked ledger legs: debit from source wallet and credit to destination wallet. Both legs must be written atomically in one database transaction.
- Prevent source and destination from being the same wallet; validate currency conversion explicitly if cross-currency transfer is later supported.
- Use idempotency keys for retried client requests and scheduled recurring jobs.
- Soft-deleted/voided transactions must be excluded from active balance calculations while remaining auditable. Define whether restore re-posts the entry and test it.
- Avoid direct client updates to derived balances.

## 4. Proposed logical entities

| Entity | Purpose |
|---|---|
| profiles | User-facing profile linked to Auth |
| households | Shared family financial space |
| household_members | Role and membership lifecycle |
| household_invitations | Secure email invitation workflow |
| wallets | Personal/shared cash containers |
| ledger_entries | Canonical balance-changing records |
| transfers | Logical transfer grouping two ledger legs |
| categories | User- or household-scoped categories |
| budgets | Flexible budget definition and scope |
| budget_periods | Period boundaries and rollover rules, if required |
| savings_goals | Personal/household target |
| goal_allocations | Amount allocated from a wallet to a goal |
| debts | Debt/receivable/installment agreement |
| debt_payments | Payment history |
| recurring_rules | Scheduled transaction definition |
| attachments | Receipt files and metadata |
| notifications | In-app notification state |
| audit_logs | Append-only security and activity events |

This is a conceptual model, not a final migration list. Existing tables should be reused or evolved where sound; avoid creating parallel duplicate entities without a migration rationale.

## 5. Initial permission matrix

| Action | Admin | Member |
|---|---:|---:|
| View own personal wallets/transactions | Yes | Yes |
| Create own personal wallet/transaction | Yes | Yes |
| View shared household wallets/transactions | Yes | Yes |
| Create shared transaction | Yes | Yes |
| Edit own shared transaction | Yes | Yes |
| Edit another member's shared transaction | Yes; policy decision/audit | No by default |
| Delete shared transaction | Yes; soft delete + audit | Own record only; soft delete + audit |
| Restore deleted shared transaction | Yes | Own record only, subject to policy |
| Manage household settings | Yes | No |
| Invite/remove members | Yes | No |
| Change member role | Yes | No |
| Manage shared categories/budgets | Yes | As explicitly granted; default no |
| View audit log | Yes | Own activity only or no access; final product decision |
| Delete household permanently | Restricted owner-only workflow, never ordinary client delete | No |

Admin is an application role, not Supabase's service-role key. Never expose service-role credentials to browser code.

## 6. RLS and database security requirements

- Enable RLS on every table reachable through Supabase client APIs.
- Default-deny; write explicit SELECT/INSERT/UPDATE/DELETE policies.
- INSERT policies validate the authenticated user and household membership in the database.
- UPDATE policies include both `USING` and `WITH CHECK` to prevent ownership/scope changes.
- Prevent users from self-joining households by inserting their own membership row.
- Invitation acceptance must validate a one-time token, invited email, expiry, and pending status in a trusted server-side/database transaction.
- Security-definer functions must set a safe `search_path`, schema-qualify objects, and have EXECUTE revoked from `PUBLIC` / `anon` unless explicitly needed.
- Never rely on client-supplied `role`, `created_by`, `owner_user_id`, or `household_id` without server/database validation.
- Audit logs should be written by trusted database functions/triggers or server-side code and be immutable to normal users.
- Add indexes for all foreign keys and common RLS predicates (user ID, household ID, wallet ID, created_at).
- Test with at least two users in different households and two users in the same household, including attempts to read/write foreign records.

## 7. Decisions still requiring product confirmation

1. Can one user join multiple households, or exactly one?
2. Can a member edit/delete another member's shared transaction, or only their own?
3. Can members create/manage shared budgets and categories, or Admin-only?
4. Who can view the complete household audit log?
5. Are shared wallets visible to every active member, or can visibility be restricted per wallet?
6. Should personal wallets be allowed as transfer destinations/sources for shared wallets, and how should the shared contribution be classified?
7. Are all currencies supported at launch, or only IDR with schema support for future currencies?

Do not encode unresolved policy choices as permissive defaults. Use least privilege until confirmed.
