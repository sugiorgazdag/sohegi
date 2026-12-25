"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Paperclip,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { ConfirmModal } from "@/components/modals/ConfirmModal";
import {
  Button,
  CategoryIcon,
  EmptyState,
  PriorityBadge,
  StatusBadge,
} from "@/components/ui/Primitives";
import { getActiveTransactions } from "@/lib/analytics";
import { getCycleFromKey, isDateInRange } from "@/lib/cycle";
import {
  formatDateLabel,
  formatIDR,
  getCategoryDisplayName,
} from "@/lib/format";
import type { NeedPriority, PaymentStatus, Transaction, TransactionType } from "@/types/sohegi";

export function TransactionsView() {
  const {
    state,
    locale,
    dict,
    selectedCycleKey,
    openNewTransactionModal,
    openEditTransactionModal,
    openReceiptPreview,
    softDeleteTransaction,
    settleDebt,
  } = useApp();

  const [scope, setScope] = useState<"cycle" | "all">("cycle");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | TransactionType>("all");
  const [priorityFilter, setPriorityFilter] = useState<"all" | NeedPriority>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | PaymentStatus>("all");
  const [walletFilter, setWalletFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);

  const cycle = useMemo(
    () => getCycleFromKey(selectedCycleKey, state.household.cycleStartDay),
    [selectedCycleKey, state.household.cycleStartDay]
  );

  const catMap = useMemo(
    () => new Map(state.categories.map((c) => [c.id, c])),
    [state.categories]
  );
  const walletMap = useMemo(
    () => new Map(state.wallets.map((w) => [w.id, w.name])),
    [state.wallets]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return getActiveTransactions(state.transactions)
      .filter((t) =>
        scope === "cycle" ? isDateInRange(t.date, cycle.startDate, cycle.endDate) : true
      )
      .filter((t) => typeFilter === "all" || t.type === typeFilter)
      .filter((t) => priorityFilter === "all" || t.priority === priorityFilter)
      .filter((t) => statusFilter === "all" || t.paymentStatus === statusFilter)
      .filter(
        (t) =>
          walletFilter === "all" ||
          t.walletId === walletFilter ||
          t.transferToWalletId === walletFilter
      )
      .filter((t) => categoryFilter === "all" || t.categoryId === categoryFilter)
      .filter((t) => {
        if (!q) return true;
        const catName = getCategoryDisplayName(catMap.get(t.categoryId || ""), locale).toLowerCase();
        return (
          t.merchant.toLowerCase().includes(q) ||
          (t.notes || "").toLowerCase().includes(q) ||
          t.createdByName.toLowerCase().includes(q) ||
          catName.includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [
    state.transactions,
    scope,
    cycle,
    typeFilter,
    priorityFilter,
    statusFilter,
    walletFilter,
    categoryFilter,
    search,
    catMap,
    locale,
  ]);

  const totalIn = filtered
    .filter((t) => t.type === "income")
    .reduce((a, b) => a + b.amount, 0);
  const totalOut = filtered
    .filter((t) => t.type === "expense")
    .reduce((a, b) => a + b.amount, 0);

  const resetFilters = () => {
    setSearch("");
    setTypeFilter("all");
    setPriorityFilter("all");
    setStatusFilter("all");
    setWalletFilter("all");
    setCategoryFilter("all");
  };

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            {dict.transactions.title}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            {dict.transactions.subtitle}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => openNewTransactionModal("transfer")}>
            {dict.actions.transfer}
          </Button>
          <Button onClick={() => openNewTransactionModal("expense")}>
            <Plus className="w-4 h-4" />
            {dict.actions.addTransaction}
          </Button>
        </div>
      </div>

      {/* Filters Card */}
      <div className="sohegi-card p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={dict.transactions.searchPlaceholder}
              className="sohegi-input pl-9"
            />
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-subtle)] shrink-0">
            <button
              type="button"
              onClick={() => setScope("cycle")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                scope === "cycle"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              {dict.cycle.paydayCycle}
            </button>
            <button
              type="button"
              onClick={() => setScope("all")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                scope === "all"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              {locale === "id" ? "Semua Data" : "All Time"}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as "all" | TransactionType)}
            className="sohegi-input text-xs py-2"
          >
            <option value="all">{dict.types.all}</option>
            <option value="income">{dict.types.income}</option>
            <option value="expense">{dict.types.expense}</option>
            <option value="transfer">{dict.types.transfer}</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as "all" | NeedPriority)}
            className="sohegi-input text-xs py-2"
          >
            <option value="all">{dict.priorities.all}</option>
            <option value="primer">{dict.priorities.primer}</option>
            <option value="sekunder">{dict.priorities.sekunder}</option>
            <option value="tersier">{dict.priorities.tersier}</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "all" | PaymentStatus)}
            className="sohegi-input text-xs py-2"
          >
            <option value="all">{dict.status.all}</option>
            <option value="paid">{dict.status.paid}</option>
            <option value="debt">{dict.status.debt}</option>
          </select>

          <select
            value={walletFilter}
            onChange={(e) => setWalletFilter(e.target.value)}
            className="sohegi-input text-xs py-2"
          >
            <option value="all">{dict.transactions.wallet} (All)</option>
            {state.wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="sohegi-input text-xs py-2"
          >
            <option value="all">{dict.transactions.category} (All)</option>
            {state.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {getCategoryDisplayName(c, locale)}
              </option>
            ))}
          </select>

          <Button variant="ghost" size="sm" onClick={resetFilters} className="w-full">
            <RotateCcw className="w-3.5 h-3.5" />
            {dict.actions.resetFilter}
          </Button>
        </div>

        {/* Summary strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)] text-xs">
          <span className="text-[var(--text-secondary)]">
            <strong className="text-[var(--text-primary)]">{filtered.length}</strong>{" "}
            {dict.transactions.summaryCount}
          </span>
          <div className="flex items-center gap-4 tabular-nums">
            <span className="text-[var(--pastel-income)] font-semibold">
              {dict.transactions.summaryIn}: +{formatIDR(totalIn)}
            </span>
            <span className="text-[var(--pastel-expense)] font-semibold">
              {dict.transactions.summaryOut}: -{formatIDR(totalOut)}
            </span>
          </div>
        </div>
      </div>

      {/* Ledger List / Table */}
      <div className="sohegi-card overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Search className="w-5 h-5" />}
            title={dict.transactions.emptyTitle}
            description={dict.transactions.emptyDesc}
            action={
              <Button size="sm" onClick={resetFilters} variant="secondary">
                {dict.actions.resetFilter}
              </Button>
            }
          />
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[var(--bg-subtle)]/70 border-b border-[var(--border-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                    <th className="py-3 px-3 font-semibold">{dict.transactions.date}</th>
                    <th className="py-3 px-3 font-semibold">{dict.transactions.merchant}</th>
                    <th className="py-3 px-3 font-semibold">{dict.transactions.category}</th>
                    <th className="py-3 px-3 font-semibold">{dict.transactions.wallet}</th>
                    <th className="py-3 px-3 font-semibold">{dict.transactions.priority}</th>
                    <th className="py-3 px-3 font-semibold">{dict.transactions.status}</th>
                    <th className="py-3 px-3 font-semibold text-right">{dict.transactions.amount}</th>
                    <th className="py-3 px-3 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                  {filtered.map((t) => {
                    const cat = catMap.get(t.categoryId || "");
                    const prefix = t.type === "income" ? "+" : t.type === "expense" ? "-" : "";
                    const color =
                      t.type === "income"
                        ? "var(--pastel-income)"
                        : t.type === "expense"
                          ? "var(--pastel-expense)"
                          : "var(--pastel-transfer)";
                    return (
                      <tr
                        key={t.id}
                        className="hover:bg-[var(--bg-subtle)]/40 transition-colors"
                      >
                        <td className="py-3 px-3 text-xs text-[var(--text-secondary)] whitespace-nowrap">
                          {formatDateLabel(t.date, locale)}
                        </td>
                        <td className="py-3 px-3 max-w-[190px]">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-[var(--text-primary)] truncate text-xs sm:text-sm">
                              {t.merchant}
                            </span>
                            {t.receipt && (
                              <button
                                type="button"
                                onClick={() => openReceiptPreview(t)}
                                className="p-1 rounded-lg text-[var(--accent-primary)] hover:bg-[var(--accent-primary-soft)] cursor-pointer shrink-0"
                                title={dict.actions.viewReceipt}
                              >
                                <Paperclip className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <p className="text-[11px] text-[var(--text-muted)] truncate">
                            {t.createdByName}
                            {t.notes ? ` · ${t.notes}` : ""}
                          </p>
                        </td>
                        <td className="py-3 px-3 text-xs whitespace-nowrap">
                          {t.type === "transfer" ? (
                            <span className="text-[var(--pastel-transfer)] font-semibold">
                              {dict.types.transfer}
                            </span>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <span
                                className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                                style={{
                                  backgroundColor: cat ? `${cat.color}22` : "var(--bg-subtle)",
                                  color: cat?.color || "var(--text-secondary)",
                                }}
                              >
                                <CategoryIcon name={cat?.icon} className="w-3.5 h-3.5" />
                              </span>
                              <span className="text-[var(--text-primary)]">
                                {getCategoryDisplayName(cat, locale)}
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-xs text-[var(--text-secondary)] whitespace-nowrap">
                          {t.type === "transfer"
                            ? `${walletMap.get(t.walletId)} → ${walletMap.get(t.transferToWalletId || "")}`
                            : walletMap.get(t.walletId)}
                        </td>
                        <td className="py-3 px-3">
                          {t.type === "transfer" ? (
                            <span className="text-xs text-[var(--text-muted)]">—</span>
                          ) : (
                            <PriorityBadge priority={t.priority} label={dict.priorities[t.priority]} />
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <StatusBadge status={t.paymentStatus} label={dict.status[t.paymentStatus]} />
                        </td>
                        <td
                          className="py-3 px-3 text-right font-bold tabular-nums whitespace-nowrap text-xs sm:text-sm"
                          style={{ color }}
                        >
                          {prefix}
                          {formatIDR(t.amount)}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center justify-end gap-1">
                            {t.paymentStatus === "debt" && (
                              <button
                                type="button"
                                onClick={() => settleDebt(t.id)}
                                title={dict.actions.markPaid}
                                className="p-1.5 rounded-lg text-[var(--pastel-income)] hover:bg-[var(--pastel-income-bg)] cursor-pointer"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditTransactionModal(t)}
                              title={dict.actions.edit}
                              className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(t)}
                              title={dict.actions.delete}
                              className="p-1.5 rounded-lg text-[var(--pastel-expense)] hover:bg-[var(--pastel-expense-bg)] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile & Tablet Stacked Cards */}
            <div className="lg:hidden divide-y divide-[var(--border-subtle)]">
              {filtered.map((t) => {
                const cat = catMap.get(t.categoryId || "");
                const prefix = t.type === "income" ? "+" : t.type === "expense" ? "-" : "";
                const color =
                  t.type === "income"
                    ? "var(--pastel-income)"
                    : t.type === "expense"
                      ? "var(--pastel-expense)"
                      : "var(--pastel-transfer)";
                return (
                  <div key={t.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: cat ? `${cat.color}22` : "var(--accent-primary-soft)",
                            color: cat ? cat.color : "var(--accent-primary)",
                          }}
                        >
                          <CategoryIcon name={cat?.icon} className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                            {t.merchant}
                          </p>
                          <p className="text-xs text-[var(--text-muted)]">
                            {formatDateLabel(t.date, locale)} · {walletMap.get(t.walletId)}
                          </p>
                        </div>
                      </div>
                      <span
                        className="text-sm font-bold tabular-nums shrink-0"
                        style={{ color }}
                      >
                        {prefix}
                        {formatIDR(t.amount)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {t.type !== "transfer" && (
                          <PriorityBadge priority={t.priority} label={dict.priorities[t.priority]} />
                        )}
                        <StatusBadge status={t.paymentStatus} label={dict.status[t.paymentStatus]} />
                        {t.receipt && (
                          <button
                            type="button"
                            onClick={() => openReceiptPreview(t)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)] cursor-pointer"
                          >
                            <Paperclip className="w-3 h-3" />
                            Struk
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        {t.paymentStatus === "debt" && (
                          <button
                            type="button"
                            onClick={() => settleDebt(t.id)}
                            className="p-1.5 rounded-lg text-[var(--pastel-income)] bg-[var(--pastel-income-bg)] cursor-pointer"
                            title={dict.actions.markPaid}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditTransactionModal(t)}
                          className="p-1.5 rounded-lg text-[var(--text-secondary)] bg-[var(--bg-subtle)] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(t)}
                          className="p-1.5 rounded-lg text-[var(--pastel-expense)] bg-[var(--pastel-expense-bg)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={dict.transactions.deleteConfirmTitle}
        description={dict.transactions.deleteConfirmDesc}
        confirmLabel={dict.actions.delete}
        cancelLabel={dict.actions.cancel}
        onConfirm={() => {
          if (deleteTarget) softDeleteTransaction(deleteTarget.id);
        }}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
