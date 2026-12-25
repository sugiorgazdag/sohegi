-- Sample seed reference for onboarding a new household in SOHEGI.
-- Replace :household_id with the actual UUID after creating a household in auth onboarding.

/*
INSERT INTO public.wallets (household_id, name, type, opening_balance, color) VALUES
  (:household_id, 'BCA Utama', 'bank', 12500000, '#5C82A6'),
  (:household_id, 'Mandiri Payroll', 'bank', 8200000, '#5B8A8A'),
  (:household_id, 'Tunai Rumah', 'cash', 1850000, '#4E9A74'),
  (:household_id, 'GoPay Keluarga', 'ewallet', 750000, '#7E87A8'),
  (:household_id, 'Tabungan Darurat', 'savings', 24000000, '#C78A52');

INSERT INTO public.categories (household_id, name_id, name_en, type, priority, color, icon) VALUES
  (:household_id, 'Gaji Bulanan', 'Monthly Salary', 'income', 'primer', '#4E9A74', 'briefcase'),
  (:household_id, 'Usaha Sampingan', 'Side Income', 'income', 'sekunder', '#5B8A8A', 'trending-up'),
  (:household_id, 'Belanja Pangan & Dapur', 'Groceries & Pantry', 'expense', 'primer', '#5C82A6', 'shopping-basket'),
  (:household_id, 'Listrik, Air & Internet', 'Utilities & Internet', 'expense', 'primer', '#6A949E', 'zap'),
  (:household_id, 'Pendidikan & Anak', 'Education & Kids', 'expense', 'primer', '#4D7B9A', 'graduation-cap'),
  (:household_id, 'Kesehatan', 'Healthcare', 'expense', 'primer', '#CF6F68', 'heart-pulse'),
  (:household_id, 'Transportasi & BBM', 'Transport & Fuel', 'expense', 'primer', '#70907C', 'car'),
  (:household_id, 'Cicilan & Tempat Tinggal', 'Housing & Mortgage', 'expense', 'primer', '#5B7083', 'home'),
  (:household_id, 'Perlengkapan Rumah', 'Household Supplies', 'expense', 'sekunder', '#C78A52', 'package'),
  (:household_id, 'Makan di Luar', 'Dining Out', 'expense', 'sekunder', '#D49A6A', 'utensils'),
  (:household_id, 'Hiburan & Liburan', 'Entertainment & Trips', 'expense', 'tersier', '#7E87A8', 'sparkles');
*/
