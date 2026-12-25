"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { dateForDayInCycle, getActiveCycleKey, getCycleFromKey } from "@/lib/cycle";
import { formatIDR, generateId, getDaysUntilRecyclePurge } from "@/lib/format";
import { getDictionary, type Dictionary } from "@/lib/i18n";
import { createSeedState } from "@/lib/seed-data";
import { isSupabaseConfigured } from "@/lib/supabase";
import type {
  AuditAction,
  AuditLog,
  Budget,
  Category,
  HouseholdMember,
  Locale,
  NavTab,
  NeedPriority,
  PaymentStatus,
  ReceiptAttachment,
  RecurringRule,
  SohegiState,
  ThemeMode,
  Transaction,
  TransactionType,
  Wallet,
} from "@/types/sohegi";

const STORAGE_KEY = "sohegi_state_v1";
const THEME_KEY = "sohegi_theme";
const LOCALE_KEY = "sohegi_locale";

export interface ToastMessage {
  id: string;
  text: string;
  tone: "success" | "info" | "warning" | "error";
}

export interface TransactionInput {
  type: TransactionType;
  priority: NeedPriority;
  amount: number;
  date: string;
  walletId: string;
  transferToWalletId?: string;
  categoryId?: string;
  merchant: string;
  paymentStatus: PaymentStatus;
  dueDate?: string;
  notes?: string;
  receipt?: ReceiptAttachment;
}

interface AppContextValue {
  state: SohegiState;
  hydrated: boolean;
  isLiveSupabase: boolean;
  locale: Locale;
  setLocale: (loc: Locale) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  dict: Dictionary;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  selectedCycleKey: string;
  setSelectedCycleKey: (key: string) => void;
  activeMember: HouseholdMember;
  isAdmin: boolean;
  switchMember: (memberId: string) => void;
  // Modal triggers
  openNewTransactionModal: (presetType?: TransactionType, presetWalletId?: string) => void;
  openEditTransactionModal: (tx: Transaction) => void;
  openReceiptPreview: (tx: Transaction) => void;
  closeTransactionModal: () => void;
  closeReceiptPreview: () => void;
  txModalOpen: boolean;
  txModalPresetType: TransactionType;
  txModalPresetWalletId?: string;
  editingTx: Transaction | null;
  previewReceiptTx: Transaction | null;
  // CRUD actions
  addTransaction: (input: TransactionInput) => void;
  updateTransaction: (id: string, input: TransactionInput) => void;
  softDeleteTransaction: (id: string) => void;
  restoreTransaction: (id: string) => void;
  hardDeleteTransaction: (id: string) => void;
  settleDebt: (id: string) => void;
  upsertBudget: (categoryId: string, cycleKey: string, limitAmount: number) => void;
  saveCategory: (cat: Omit<Category, "id"> & { id?: string }) => void;
  deleteCategory: (id: string) => boolean;
  saveWallet: (wallet: Omit<Wallet, "id"> & { id?: string }) => void;
  toggleWalletActive: (id: string) => void;
  saveRecurringRule: (rule: Omit<RecurringRule, "id"> & { id?: string }) => void;
  deleteRecurringRule: (id: string) => void;
  generateRecurringForCycle: (ruleId?: string) => void;
  updateHouseholdSettings: (patch: { name: string; cycleStartDay: number }) => void;
  resetDemoData: () => void;
  pushToast: (text: string, tone?: ToastMessage["tone"]) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function pruneExpiredBin(state: SohegiState): SohegiState {
  const retention = state.household.retentionDays || 30;
  const kept = state.transactions.filter((t) => {
    if (!t.deletedAt) return true;
    return getDaysUntilRecyclePurge(t.deletedAt, retention) > 0;
  });
  return kept.length === state.transactions.length ? state : { ...state, transactions: kept };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [boot, setBoot] = useState<{
    state: SohegiState;
    cycleKey: string;
    locale: Locale;
    theme: ThemeMode;
  } | null>(null);

  useEffect(() => {
    let locale: Locale = "id";
    let theme: ThemeMode = "light";
    try {
      const savedLocale = localStorage.getItem(LOCALE_KEY);
      if (savedLocale === "id" || savedLocale === "en") {
        locale = savedLocale;
        document.documentElement.lang = savedLocale;
      }
      theme = document.documentElement.classList.contains("dark") ? "dark" : "light";

      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SohegiState;
        if (parsed && parsed.household && Array.isArray(parsed.transactions)) {
          const cleaned = pruneExpiredBin(parsed);
          setBoot({
            state: cleaned,
            cycleKey: getActiveCycleKey(cleaned.household.cycleStartDay || 25),
            locale,
            theme,
          });
          return;
        }
      }
    } catch {
      // Fallback to fresh seed data if storage is corrupted
    }
    const fresh = createSeedState();
    setBoot({
      state: fresh,
      cycleKey: getActiveCycleKey(fresh.household.cycleStartDay || 25),
      locale,
      theme,
    });
  }, []);

  if (!boot) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-secondary)]">
        <div className="flex flex-col items-center gap-3">
          <img
            src="/icons/sohegi-icon.png"
            alt="SOHEGI"
            width={48}
            height={48}
            className="rounded-2xl shadow-sm animate-pulse"
          />
          <p className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
            SOHEGI
          </p>
        </div>
      </div>
    );
  }

  return (
    <AppStateProvider
      initialState={boot.state}
      initialCycleKey={boot.cycleKey}
      initialLocale={boot.locale}
      initialTheme={boot.theme}
    >
      {children}
    </AppStateProvider>
  );
}

function AppStateProvider({
  initialState,
  initialCycleKey,
  initialLocale,
  initialTheme,
  children,
}: {
  initialState: SohegiState;
  initialCycleKey: string;
  initialLocale: Locale;
  initialTheme: ThemeMode;
  children: React.ReactNode;
}) {
  const [state, setState] = useState<SohegiState>(initialState);
  const hydrated = true;
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const [theme, setThemeState] = useState<ThemeMode>(initialTheme);
  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
  const [selectedCycleKey, setSelectedCycleKey] = useState<string>(initialCycleKey);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalPresetType, setTxModalPresetType] = useState<TransactionType>("expense");
  const [txModalPresetWalletId, setTxModalPresetWalletId] = useState<string | undefined>();
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [previewReceiptTx, setPreviewReceiptTx] = useState<Transaction | null>(null);

  const dict = useMemo(() => getDictionary(locale), [locale]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((text: string, tone: ToastMessage["tone"] = "success") => {
    const id = generateId("toast");
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  // Persist changes to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      pushToast(
        locale === "id"
          ? "Penyimpanan browser hampir penuh. Hapus lampiran lama atau hubungkan Supabase."
          : "Browser storage is nearly full. Remove old receipts or connect Supabase.",
        "warning"
      );
    }
  }, [state, locale, pushToast]);

  const setLocale = useCallback((loc: Locale) => {
    setLocaleState(loc);
    try {
      localStorage.setItem(LOCALE_KEY, loc);
      document.documentElement.lang = loc;
    } catch {}
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: ThemeMode = prev === "light" ? "dark" : "light";
      document.documentElement.classList.toggle("dark", next === "dark");
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch {}
      return next;
    });
  }, []);

  const activeMember = useMemo(
    () => state.members.find((m) => m.id === state.activeMemberId) ?? state.members[0],
    [state.members, state.activeMemberId]
  );

  const isAdmin = activeMember.role === "admin";

  const appendAudit = useCallback(
    (
      prev: SohegiState,
      entityType: AuditLog["entityType"],
      action: AuditAction,
      summary: string,
      entityId?: string,
      changes?: AuditLog["changes"]
    ): AuditLog[] => {
      const actor = prev.members.find((m) => m.id === prev.activeMemberId) ?? prev.members[0];
      const entry: AuditLog = {
        id: generateId("aud"),
        entityType,
        entityId,
        action,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        summary,
        changes,
        createdAt: new Date().toISOString(),
      };
      return [entry, ...prev.auditLogs].slice(0, 200);
    },
    []
  );

  const switchMember = useCallback(
    (memberId: string) => {
      setState((prev) => ({ ...prev, activeMemberId: memberId }));
      const target = state.members.find((m) => m.id === memberId);
      if (target) {
        pushToast(`${dict.toast.roleSwitched} ${target.name} (${dict.roles[target.role]})`, "info");
      }
    },
    [state.members, dict, pushToast]
  );

  const openNewTransactionModal = useCallback(
    (presetType: TransactionType = "expense", presetWalletId?: string) => {
      setEditingTx(null);
      setTxModalPresetType(presetType);
      setTxModalPresetWalletId(presetWalletId);
      setTxModalOpen(true);
    },
    []
  );

  const openEditTransactionModal = useCallback((tx: Transaction) => {
    setEditingTx(tx);
    setTxModalPresetType(tx.type);
    setTxModalPresetWalletId(tx.walletId);
    setTxModalOpen(true);
  }, []);

  const closeTransactionModal = useCallback(() => {
    setTxModalOpen(false);
    setEditingTx(null);
  }, []);

  const openReceiptPreview = useCallback((tx: Transaction) => {
    setPreviewReceiptTx(tx);
  }, []);

  const closeReceiptPreview = useCallback(() => {
    setPreviewReceiptTx(null);
  }, []);

  const addTransaction = useCallback(
    (input: TransactionInput) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const actor = prev.members.find((m) => m.id === prev.activeMemberId) ?? prev.members[0];
        const newTx: Transaction = {
          id: generateId("tx"),
          ...input,
          createdById: actor.id,
          createdByName: actor.name,
          createdByRole: actor.role,
          createdAt: now,
          updatedAt: now,
        };
        const summary = `${dict.types[input.type]}: ${input.merchant} — ${formatIDR(input.amount)}`;
        return {
          ...prev,
          transactions: [newTx, ...prev.transactions],
          auditLogs: appendAudit(prev, "transaction", "CREATE", summary, newTx.id),
        };
      });
      pushToast(dict.toast.txCreated);
    },
    [appendAudit, dict, pushToast]
  );

  const updateTransaction = useCallback(
    (id: string, input: TransactionInput) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const existing = prev.transactions.find((t) => t.id === id);
        if (!existing) return prev;
        const actor = prev.members.find((m) => m.id === prev.activeMemberId) ?? prev.members[0];

        const changes: AuditLog["changes"] = [];
        if (existing.amount !== input.amount) {
          changes.push({ field: dict.transactions.amount, before: formatIDR(existing.amount), after: formatIDR(input.amount) });
        }
        if (existing.merchant !== input.merchant) {
          changes.push({ field: dict.transactions.merchant, before: existing.merchant, after: input.merchant });
        }
        if (existing.date !== input.date) {
          changes.push({ field: dict.transactions.date, before: existing.date, after: input.date });
        }
        if (existing.paymentStatus !== input.paymentStatus) {
          changes.push({ field: dict.transactions.status, before: dict.status[existing.paymentStatus], after: dict.status[input.paymentStatus] });
        }
        if (existing.priority !== input.priority) {
          changes.push({ field: dict.transactions.priority, before: dict.priorities[existing.priority], after: dict.priorities[input.priority] });
        }

        const updated: Transaction = {
          ...existing,
          ...input,
          updatedByName: actor.name,
          updatedAt: now,
        };
        return {
          ...prev,
          transactions: prev.transactions.map((t) => (t.id === id ? updated : t)),
          auditLogs: appendAudit(
            prev,
            "transaction",
            "UPDATE",
            `${dict.actions.edit}: ${input.merchant}`,
            id,
            changes
          ),
        };
      });
      pushToast(dict.toast.txUpdated);
    },
    [appendAudit, dict, pushToast]
  );

  const softDeleteTransaction = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const target = prev.transactions.find((t) => t.id === id);
        if (!target) return prev;
        const actor = prev.members.find((m) => m.id === prev.activeMemberId) ?? prev.members[0];
        return {
          ...prev,
          transactions: prev.transactions.map((t) =>
            t.id === id ? { ...t, deletedAt: now, deletedByName: actor.name, updatedAt: now } : t
          ),
          auditLogs: appendAudit(
            prev,
            "transaction",
            "SOFT_DELETE",
            `${target.merchant} — ${formatIDR(target.amount)}`,
            id
          ),
        };
      });
      pushToast(dict.toast.txSoftDeleted, "info");
    },
    [appendAudit, dict, pushToast]
  );

  const restoreTransaction = useCallback(
    (id: string) => {
      if (!isAdmin) {
        pushToast(dict.roles.adminOnlyNote, "warning");
        return;
      }
      const now = new Date().toISOString();
      setState((prev) => {
        const target = prev.transactions.find((t) => t.id === id);
        if (!target) return prev;
        return {
          ...prev,
          transactions: prev.transactions.map((t) =>
            t.id === id
              ? { ...t, deletedAt: undefined, deletedByName: undefined, updatedAt: now }
              : t
          ),
          auditLogs: appendAudit(
            prev,
            "transaction",
            "RESTORE",
            `${target.merchant} — ${formatIDR(target.amount)}`,
            id
          ),
        };
      });
      pushToast(dict.toast.txRestored);
    },
    [isAdmin, appendAudit, dict, pushToast]
  );

  const hardDeleteTransaction = useCallback(
    (id: string) => {
      if (!isAdmin) {
        pushToast(dict.roles.adminOnlyNote, "warning");
        return;
      }
      setState((prev) => {
        const target = prev.transactions.find((t) => t.id === id);
        if (!target) return prev;
        return {
          ...prev,
          transactions: prev.transactions.filter((t) => t.id !== id),
          auditLogs: appendAudit(
            prev,
            "transaction",
            "HARD_DELETE",
            `${target.merchant} — ${formatIDR(target.amount)}`,
            id
          ),
        };
      });
      pushToast(dict.toast.txHardDeleted, "warning");
    },
    [isAdmin, appendAudit, dict, pushToast]
  );

  const settleDebt = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const target = prev.transactions.find((t) => t.id === id);
        if (!target) return prev;
        const actor = prev.members.find((m) => m.id === prev.activeMemberId) ?? prev.members[0];
        return {
          ...prev,
          transactions: prev.transactions.map((t) =>
            t.id === id
              ? { ...t, paymentStatus: "paid", updatedByName: actor.name, updatedAt: now }
              : t
          ),
          auditLogs: appendAudit(
            prev,
            "transaction",
            "SETTLE_DEBT",
            `${target.merchant} — ${formatIDR(target.amount)}`,
            id,
            [{ field: dict.transactions.status, before: dict.status.debt, after: dict.status.paid }]
          ),
        };
      });
      pushToast(dict.toast.debtSettled);
    },
    [appendAudit, dict, pushToast]
  );

  const upsertBudget = useCallback(
    (categoryId: string, cycleKey: string, limitAmount: number) => {
      if (!isAdmin) {
        pushToast(dict.roles.adminOnlyNote, "warning");
        return;
      }
      setState((prev) => {
        const cat = prev.categories.find((c) => c.id === categoryId);
        const existing = prev.budgets.find(
          (b) => b.categoryId === categoryId && b.cycleKey === cycleKey
        );
        const nextBudgets: Budget[] = existing
          ? prev.budgets.map((b) =>
              b.id === existing.id ? { ...b, limitAmount } : b
            )
          : [
              ...prev.budgets,
              { id: generateId("bud"), categoryId, cycleKey, limitAmount },
            ];
        return {
          ...prev,
          budgets: nextBudgets,
          auditLogs: appendAudit(
            prev,
            "budget",
            existing ? "UPDATE" : "CREATE",
            `${cat?.nameId ?? categoryId} (${cycleKey}): ${formatIDR(limitAmount)}`,
            categoryId
          ),
        };
      });
      pushToast(dict.toast.budgetSaved);
    },
    [isAdmin, appendAudit, dict, pushToast]
  );

  const saveCategory = useCallback(
    (input: Omit<Category, "id"> & { id?: string }) => {
      if (!isAdmin) {
        pushToast(dict.roles.adminOnlyNote, "warning");
        return;
      }
      setState((prev) => {
        const isEdit = Boolean(input.id);
        const id = input.id || generateId("cat");
        const nextCat: Category = { ...input, id };
        const categories = isEdit
          ? prev.categories.map((c) => (c.id === id ? nextCat : c))
          : [...prev.categories, nextCat];
        return {
          ...prev,
          categories,
          auditLogs: appendAudit(
            prev,
            "category",
            isEdit ? "UPDATE" : "CREATE",
            `${nextCat.nameId} (${nextCat.priority})`,
            id
          ),
        };
      });
      pushToast(dict.toast.categorySaved);
    },
    [isAdmin, appendAudit, dict, pushToast]
  );

  const deleteCategory = useCallback(
    (id: string): boolean => {
      if (!isAdmin) {
        pushToast(dict.roles.adminOnlyNote, "warning");
        return false;
      }
      const inUse = state.transactions.some((t) => !t.deletedAt && t.categoryId === id);
      if (inUse) {
        pushToast(dict.budgets.catInUse, "warning");
        return false;
      }
      setState((prev) => {
        const target = prev.categories.find((c) => c.id === id);
        return {
          ...prev,
          categories: prev.categories.filter((c) => c.id !== id),
          budgets: prev.budgets.filter((b) => b.categoryId !== id),
          auditLogs: appendAudit(
            prev,
            "category",
            "HARD_DELETE",
            target?.nameId ?? id,
            id
          ),
        };
      });
      pushToast(dict.toast.categoryDeleted);
      return true;
    },
    [isAdmin, state.transactions, appendAudit, dict, pushToast]
  );

  const saveWallet = useCallback(
    (input: Omit<Wallet, "id"> & { id?: string }) => {
      if (!isAdmin) {
        pushToast(dict.roles.adminOnlyNote, "warning");
        return;
      }
      setState((prev) => {
        const isEdit = Boolean(input.id);
        const id = input.id || generateId("wal");
        const wallet: Wallet = { ...input, id };
        const wallets = isEdit
          ? prev.wallets.map((w) => (w.id === id ? wallet : w))
          : [...prev.wallets, wallet];
        return {
          ...prev,
          wallets,
          auditLogs: appendAudit(
            prev,
            "wallet",
            isEdit ? "UPDATE" : "CREATE",
            `${wallet.name} (${formatIDR(wallet.openingBalance)})`,
            id
          ),
        };
      });
      pushToast(dict.toast.walletSaved);
    },
    [isAdmin, appendAudit, dict, pushToast]
  );

  const toggleWalletActive = useCallback(
    (id: string) => {
      if (!isAdmin) {
        pushToast(dict.roles.adminOnlyNote, "warning");
        return;
      }
      setState((prev) => ({
        ...prev,
        wallets: prev.wallets.map((w) =>
          w.id === id ? { ...w, isActive: !w.isActive } : w
        ),
      }));
    },
    [isAdmin, dict, pushToast]
  );

  const saveRecurringRule = useCallback(
    (input: Omit<RecurringRule, "id"> & { id?: string }) => {
      setState((prev) => {
        const isEdit = Boolean(input.id);
        const id = input.id || generateId("rec");
        const rule: RecurringRule = { ...input, id };
        const recurringRules = isEdit
          ? prev.recurringRules.map((r) => (r.id === id ? rule : r))
          : [...prev.recurringRules, rule];
        return {
          ...prev,
          recurringRules,
          auditLogs: appendAudit(
            prev,
            "recurring",
            isEdit ? "UPDATE" : "CREATE",
            `${rule.merchant} — ${formatIDR(rule.amount)}`,
            id
          ),
        };
      });
      pushToast(dict.toast.recurringSaved);
    },
    [appendAudit, dict, pushToast]
  );

  const deleteRecurringRule = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.recurringRules.find((r) => r.id === id);
        return {
          ...prev,
          recurringRules: prev.recurringRules.filter((r) => r.id !== id),
          auditLogs: appendAudit(prev, "recurring", "HARD_DELETE", target?.merchant ?? id, id),
        };
      });
    },
    [appendAudit]
  );

  const generateRecurringForCycle = useCallback(
    (ruleId?: string) => {
      let generatedCount = 0;
      setState((prev) => {
        const cycle = getCycleFromKey(selectedCycleKey, prev.household.cycleStartDay);
        const actor = prev.members.find((m) => m.id === prev.activeMemberId) ?? prev.members[0];
        const targets = prev.recurringRules.filter((r) => {
          if (!r.isActive) return false;
          if (ruleId && r.id !== ruleId) return false;
          return r.lastGeneratedCycle !== selectedCycleKey;
        });

        if (targets.length === 0) return prev;
        generatedCount = targets.length;
        const now = new Date().toISOString();

        const newTxs: Transaction[] = targets.map((r) => ({
          id: generateId("tx"),
          type: r.type,
          priority: r.priority,
          amount: r.amount,
          date: dateForDayInCycle(cycle, r.dayOfMonth),
          walletId: r.walletId,
          categoryId: r.categoryId,
          recurringRuleId: r.id,
          merchant: r.merchant,
          paymentStatus: r.paymentStatus,
          notes: r.notes || (locale === "id" ? "Otomatis dari jadwal berulang" : "Auto-generated from recurring rule"),
          createdById: actor.id,
          createdByName: actor.name,
          createdByRole: actor.role,
          createdAt: now,
          updatedAt: now,
        }));

        const targetIds = new Set(targets.map((t) => t.id));
        return {
          ...prev,
          transactions: [...newTxs, ...prev.transactions],
          recurringRules: prev.recurringRules.map((r) =>
            targetIds.has(r.id) ? { ...r, lastGeneratedCycle: selectedCycleKey } : r
          ),
          auditLogs: appendAudit(
            prev,
            "recurring",
            "GENERATE_RECURRING",
            `${targets.length} item (${selectedCycleKey}): ${targets.map((t) => t.merchant).join(", ")}`
          ),
        };
      });

      if (generatedCount > 0) {
        pushToast(`${generatedCount} ${dict.toast.recurringGenerated}`);
      } else {
        pushToast(dict.toast.recurringNone, "info");
      }
    },
    [selectedCycleKey, locale, appendAudit, dict, pushToast]
  );

  const updateHouseholdSettings = useCallback(
    (patch: { name: string; cycleStartDay: number }) => {
      if (!isAdmin) {
        pushToast(dict.roles.adminOnlyNote, "warning");
        return;
      }
      const clampedDay = Math.min(28, Math.max(1, patch.cycleStartDay));
      setState((prev) => ({
        ...prev,
        household: {
          ...prev.household,
          name: patch.name.trim() || prev.household.name,
          cycleStartDay: clampedDay,
        },
        auditLogs: appendAudit(
          prev,
          "settings",
          "UPDATE",
          `${patch.name} (Cycle day: ${clampedDay})`
        ),
      }));
      setSelectedCycleKey(getActiveCycleKey(clampedDay));
      pushToast(dict.toast.settingsSaved);
    },
    [isAdmin, appendAudit, dict, pushToast]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createSeedState();
    setState(fresh);
    setSelectedCycleKey(getActiveCycleKey(fresh.household.cycleStartDay));
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {}
    pushToast(dict.toast.demoReset, "info");
  }, [dict, pushToast]);

  const value: AppContextValue = {
    state,
    hydrated,
    isLiveSupabase: isSupabaseConfigured,
    locale,
    setLocale,
    theme,
    toggleTheme,
    dict,
    activeTab,
    setActiveTab,
    selectedCycleKey,
    setSelectedCycleKey,
    activeMember,
    isAdmin,
    switchMember,
    openNewTransactionModal,
    openEditTransactionModal,
    openReceiptPreview,
    closeTransactionModal,
    closeReceiptPreview,
    txModalOpen,
    txModalPresetType,
    txModalPresetWalletId,
    editingTx,
    previewReceiptTx,
    addTransaction,
    updateTransaction,
    softDeleteTransaction,
    restoreTransaction,
    hardDeleteTransaction,
    settleDebt,
    upsertBudget,
    saveCategory,
    deleteCategory,
    saveWallet,
    toggleWalletActive,
    saveRecurringRule,
    deleteRecurringRule,
    generateRecurringForCycle,
    updateHouseholdSettings,
    resetDemoData,
    pushToast,
    toasts,
    dismissToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
