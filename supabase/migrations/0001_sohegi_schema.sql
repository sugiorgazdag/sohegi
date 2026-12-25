-- ============================================================================
-- SOHEGI — Supabase PostgreSQL Schema & Row Level Security (RLS)
-- Household finance app: Payday cycle, Primer/Sekunder, Wallets, Budgets,
-- Recurring Rules, Receipts Storage, 30-day Recycle Bin & Audit Trail.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. HOUSEHOLDS
CREATE TABLE IF NOT EXISTS public.households (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  currency text NOT NULL DEFAULT 'IDR',
  cycle_start_day int NOT NULL DEFAULT 25 CHECK (cycle_start_day BETWEEN 1 AND 28),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. HOUSEHOLD MEMBERS (RBAC: admin = Ayah, member = Ibu, viewer = read-only)
CREATE TABLE IF NOT EXISTS public.household_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  email text,
  role text NOT NULL CHECK (role IN ('admin', 'member', 'viewer')) DEFAULT 'member',
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (household_id, user_id)
);

-- 3. WALLETS / SUMBER DANA
CREATE TABLE IF NOT EXISTS public.wallets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  name text NOT NULL,
  type text NOT NULL CHECK (type IN ('cash', 'bank', 'ewallet', 'savings', 'credit')),
  opening_balance bigint NOT NULL DEFAULT 0,
  color text NOT NULL DEFAULT '#5B8A8A',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. CATEGORIES (DINAMIS + KLASIFIKASI PRIMER / SEKUNDER / TERSIER)
CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  name_id text NOT NULL,
  name_en text NOT NULL,
  type text NOT NULL CHECK (type IN ('income', 'expense')),
  priority text NOT NULL DEFAULT 'primer' CHECK (priority IN ('primer', 'sekunder', 'tersier')),
  color text NOT NULL DEFAULT '#5C82A6',
  icon text NOT NULL DEFAULT 'tag',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 5. BUDGETS PER SIKLUS GAJIAN
CREATE TABLE IF NOT EXISTS public.budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  cycle_key text NOT NULL, -- format: YYYY-MM representing payday cycle
  limit_amount bigint NOT NULL CHECK (limit_amount >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (household_id, category_id, cycle_key)
);

-- 6. RECURRING RULES (TRANSAKSI BERULANG)
CREATE TABLE IF NOT EXISTS public.recurring_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  wallet_id uuid NOT NULL REFERENCES public.wallets(id) ON DELETE RESTRICT,
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  type text NOT NULL CHECK (type IN ('income', 'expense')),
  priority text NOT NULL DEFAULT 'primer' CHECK (priority IN ('primer', 'sekunder', 'tersier')),
  amount bigint NOT NULL CHECK (amount > 0),
  merchant text NOT NULL,
  notes text,
  payment_status text NOT NULL DEFAULT 'paid' CHECK (payment_status IN ('paid', 'debt')),
  frequency text NOT NULL CHECK (frequency IN ('weekly', 'monthly', 'yearly')) DEFAULT 'monthly',
  day_of_month int NOT NULL DEFAULT 1 CHECK (day_of_month BETWEEN 1 AND 28),
  next_run_date date NOT NULL,
  last_generated_cycle text,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 7. TRANSACTIONS (INPUT, EDIT, SOFT DELETE 30 HARI, TRANSFER, BUKTI STRUK)
CREATE TABLE IF NOT EXISTS public.transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  wallet_id uuid NOT NULL REFERENCES public.wallets(id) ON DELETE RESTRICT,
  transfer_to_wallet_id uuid REFERENCES public.wallets(id) ON DELETE RESTRICT,
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  recurring_rule_id uuid REFERENCES public.recurring_rules(id) ON DELETE SET NULL,
  type text NOT NULL CHECK (type IN ('income', 'expense', 'transfer')),
  priority text NOT NULL DEFAULT 'primer' CHECK (priority IN ('primer', 'sekunder', 'tersier')),
  amount bigint NOT NULL CHECK (amount > 0),
  transaction_date date NOT NULL,
  merchant text NOT NULL,
  payment_status text NOT NULL DEFAULT 'paid' CHECK (payment_status IN ('paid', 'debt')),
  due_date date,
  notes text,
  receipt_path text,
  receipt_name text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_by_name text,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by_name text,
  deleted_at timestamptz,
  deleted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  deleted_by_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 8. AUDIT LOGS (RIWAYAT PERUBAHAN)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  entity_type text NOT NULL,
  entity_id uuid,
  action text NOT NULL CHECK (action IN ('CREATE', 'UPDATE', 'SOFT_DELETE', 'RESTORE', 'HARD_DELETE', 'SETTLE_DEBT', 'GENERATE_RECURRING')),
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_name text NOT NULL,
  actor_role text NOT NULL DEFAULT 'member',
  summary text NOT NULL,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- INDEXES
CREATE INDEX IF NOT EXISTS idx_tx_household_date ON public.transactions (household_id, transaction_date DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_tx_recycle_bin ON public.transactions (household_id, deleted_at) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tx_wallet ON public.transactions (wallet_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_tx_status ON public.transactions (household_id, payment_status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_audit_household_created ON public.audit_logs (household_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_budgets_household_cycle ON public.budgets (household_id, cycle_key);

-- UPDATED_AT TRIGGER
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_households_updated_at ON public.households;
CREATE TRIGGER trg_households_updated_at BEFORE UPDATE ON public.households
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_wallets_updated_at ON public.wallets;
CREATE TRIGGER trg_wallets_updated_at BEFORE UPDATE ON public.wallets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_budgets_updated_at ON public.budgets;
CREATE TRIGGER trg_budgets_updated_at BEFORE UPDATE ON public.budgets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_transactions_updated_at ON public.transactions;
CREATE TRIGGER trg_transactions_updated_at BEFORE UPDATE ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- AUTO PURGE RECYCLE BIN > 30 DAYS
CREATE OR REPLACE FUNCTION public.purge_expired_transactions()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  deleted_count integer;
BEGIN
  DELETE FROM public.transactions
  WHERE deleted_at IS NOT NULL
    AND deleted_at < (now() - INTERVAL '30 days');
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;

-- RLS HELPER FUNCTIONS
CREATE OR REPLACE FUNCTION public.is_household_member(hid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.household_members
    WHERE household_id = hid AND user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_household_admin(hid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.household_members
    WHERE household_id = hid AND user_id = auth.uid() AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.can_write_household(hid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.household_members
    WHERE household_id = hid AND user_id = auth.uid() AND role IN ('admin', 'member')
  );
$$;

-- ENABLE RLS ON ALL TABLES
ALTER TABLE public.households ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.household_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recurring_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- POLICIES: HOUSEHOLDS
CREATE POLICY "households_select" ON public.households
  FOR SELECT USING (public.is_household_member(id));
CREATE POLICY "households_insert" ON public.households
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "households_update_admin" ON public.households
  FOR UPDATE USING (public.is_household_admin(id));

-- POLICIES: HOUSEHOLD MEMBERS
CREATE POLICY "members_select" ON public.household_members
  FOR SELECT USING (public.is_household_member(household_id) OR user_id = auth.uid());
CREATE POLICY "members_insert_admin_or_self" ON public.household_members
  FOR INSERT WITH CHECK (public.is_household_admin(household_id) OR user_id = auth.uid());
CREATE POLICY "members_update_admin" ON public.household_members
  FOR UPDATE USING (public.is_household_admin(household_id));
CREATE POLICY "members_delete_admin" ON public.household_members
  FOR DELETE USING (public.is_household_admin(household_id));

-- POLICIES: WALLETS
CREATE POLICY "wallets_select" ON public.wallets
  FOR SELECT USING (public.is_household_member(household_id));
CREATE POLICY "wallets_write_admin" ON public.wallets
  FOR ALL USING (public.is_household_admin(household_id))
  WITH CHECK (public.is_household_admin(household_id));

-- POLICIES: CATEGORIES
CREATE POLICY "categories_select" ON public.categories
  FOR SELECT USING (public.is_household_member(household_id));
CREATE POLICY "categories_write_admin" ON public.categories
  FOR ALL USING (public.is_household_admin(household_id))
  WITH CHECK (public.is_household_admin(household_id));

-- POLICIES: BUDGETS
CREATE POLICY "budgets_select" ON public.budgets
  FOR SELECT USING (public.is_household_member(household_id));
CREATE POLICY "budgets_write_admin" ON public.budgets
  FOR ALL USING (public.is_household_admin(household_id))
  WITH CHECK (public.is_household_admin(household_id));

-- POLICIES: RECURRING RULES
CREATE POLICY "recurring_select" ON public.recurring_rules
  FOR SELECT USING (public.is_household_member(household_id));
CREATE POLICY "recurring_write" ON public.recurring_rules
  FOR ALL USING (public.can_write_household(household_id))
  WITH CHECK (public.can_write_household(household_id));

-- POLICIES: TRANSACTIONS
CREATE POLICY "transactions_select" ON public.transactions
  FOR SELECT USING (public.is_household_member(household_id));
CREATE POLICY "transactions_insert" ON public.transactions
  FOR INSERT WITH CHECK (public.can_write_household(household_id));
CREATE POLICY "transactions_update" ON public.transactions
  FOR UPDATE USING (public.can_write_household(household_id));
-- Hard delete strictly reserved for Admin (Ayah)
CREATE POLICY "transactions_delete_admin" ON public.transactions
  FOR DELETE USING (public.is_household_admin(household_id));

-- POLICIES: AUDIT LOGS
CREATE POLICY "audit_select" ON public.audit_logs
  FOR SELECT USING (public.is_household_member(household_id));
CREATE POLICY "audit_insert" ON public.audit_logs
  FOR INSERT WITH CHECK (public.can_write_household(household_id));

-- PRIVATE STORAGE BUCKET FOR RECEIPTS (STRUK)
INSERT INTO storage.buckets (id, name, public)
VALUES ('receipts', 'receipts', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "receipts_read_member" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'receipts'
    AND public.is_household_member((storage.foldername(name))[1]::uuid)
  );

CREATE POLICY "receipts_upload_writer" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'receipts'
    AND public.can_write_household((storage.foldername(name))[1]::uuid)
  );

CREATE POLICY "receipts_delete_admin" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'receipts'
    AND public.is_household_admin((storage.foldername(name))[1]::uuid)
  );

-- OPTIONAL: Enable pg_cron in Supabase dashboard to purge every day at 02:00 UTC
-- SELECT cron.schedule('sohegi-purge-bin', '0 2 * * *', $$SELECT public.purge_expired_transactions();$$);
