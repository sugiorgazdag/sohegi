"use client";

import React, { useMemo, useState } from "react";
import { FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { Button } from "@/components/ui/Primitives";
import { filterTransactionsForExport } from "@/lib/analytics";
import { getCycleFromKey, getRecentCycleKeys } from "@/lib/cycle";
import { exportSohegiPdf } from "@/lib/export-pdf";
import { exportSohegiXlsx } from "@/lib/export-xlsx";
import { formatIDR, getCategoryDisplayName } from "@/lib/format";
import type { ExportFilter, NeedPriority, PaymentStatus, TransactionType } from "@/types/sohegi";

export function ExportView() {
  const { state, locale, dict, selectedCycleKey, activeMember, pushToast } = useApp();
  const initialCycle = getCycleFromKey(selectedCycleKey, state.household.cycleStartDay);

  const [filter, setFilter] = useState<ExportFilter>({
    mode: "cycle",
    cycleKey: selectedCycleKey,
    startDate: initialCycle.startDate,
    endDate: initialCycle.endDate,
    type: "all",
    priority: "all",
    paymentStatus: "all",
    walletId: "all",
    categoryId: "all",
    pdfOrientation: "portrait",
  });
  const [busyPdf, setBusyPdf] = useState(false);
  const [busyXlsx, setBusyXlsx] = useState(false);

  const cycleOptions = useMemo(() => {
    const keys = getRecentCycleKeys(selectedCycleKey, 8).reverse();
    return keys.map((k) => getCycleFromKey(k, state.household.cycleStartDay));
  }, [selectedCycleKey, state.household.cycleStartDay]);

  const preview = useMemo(
    () => filterTransactionsForExport(state, filter),
    [state, filter]
  );

  const incomeSum = preview.transactions
    .filter((t) => t.type === "income")
    .reduce((a, b) => a + b.amount, 0);
  const expenseSum = preview.transactions
    .filter((t) => t.type === "expense")
    .reduce((a, b) => a + b.amount, 0);
  const primerSum = preview.transactions
    .filter((t) => t.type === "expense" && t.priority === "primer")
    .reduce((a, b) => a + b.amount, 0);
  const sekunderSum = preview.transactions
    .filter((t) => t.type === "expense" && t.priority === "sekunder")
    .reduce((a, b) => a + b.amount, 0);

  const handleExportPdf = async () => {
    setBusyPdf(true);
    try {
      await exportSohegiPdf(state, filter, locale, activeMember.name);
      pushToast(dict.toast.exportPdfDone);
    } finally {
      setBusyPdf(false);
    }
  };

  const handleExportXlsx = async () => {
    setBusyXlsx(true);
    try {
      await exportSohegiXlsx(state, filter, locale, activeMember.name);
      pushToast(dict.toast.exportXlsxDone);
    } finally {
      setBusyXlsx(false);
    }
  };

  return (
    <div className="space-y-5 animate-fade-up">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
          {dict.export.title}
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-0.5">
          {dict.export.subtitle}
        </p>
      </div>

      {/* Filter Builder */}
      <div className="sohegi-card p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFilter((f) => ({ ...f, mode: "cycle" }))}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
              filter.mode === "cycle"
                ? "bg-[var(--accent-primary)] text-white"
                : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
            }`}
          >
            {dict.export.byCycle}
          </button>
          <button
            type="button"
            onClick={() => setFilter((f) => ({ ...f, mode: "custom" }))}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
              filter.mode === "custom"
                ? "bg-[var(--accent-primary)] text-white"
                : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
            }`}
          >
            {dict.export.customRange}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {filter.mode === "cycle" ? (
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                {dict.cycle.paydayCycle}
              </label>
              <select
                value={filter.cycleKey}
                onChange={(e) => setFilter((f) => ({ ...f, cycleKey: e.target.value }))}
                className="sohegi-input"
              >
                {cycleOptions.map((c) => (
                  <option key={c.key} value={c.key}>
                    {locale === "id" ? c.labelId : c.labelEn}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  {dict.export.startDate}
                </label>
                <input
                  type="date"
                  value={filter.startDate}
                  onChange={(e) => setFilter((f) => ({ ...f, startDate: e.target.value }))}
                  className="sohegi-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  {dict.export.endDate}
                </label>
                <input
                  type="date"
                  value={filter.endDate}
                  onChange={(e) => setFilter((f) => ({ ...f, endDate: e.target.value }))}
                  className="sohegi-input"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
              Tipe
            </label>
            <select
              value={filter.type}
              onChange={(e) =>
                setFilter((f) => ({ ...f, type: e.target.value as "all" | TransactionType }))
              }
              className="sohegi-input"
            >
              <option value="all">{dict.types.all}</option>
              <option value="income">{dict.types.income}</option>
              <option value="expense">{dict.types.expense}</option>
              <option value="transfer">{dict.types.transfer}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
              {dict.transactions.priority}
            </label>
            <select
              value={filter.priority}
              onChange={(e) =>
                setFilter((f) => ({ ...f, priority: e.target.value as "all" | NeedPriority }))
              }
              className="sohegi-input"
            >
              <option value="all">{dict.priorities.all}</option>
              <option value="primer">{dict.priorities.primer}</option>
              <option value="sekunder">{dict.priorities.sekunder}</option>
              <option value="tersier">{dict.priorities.tersier}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
              {dict.transactions.status}
            </label>
            <select
              value={filter.paymentStatus}
              onChange={(e) =>
                setFilter((f) => ({
                  ...f,
                  paymentStatus: e.target.value as "all" | PaymentStatus,
                }))
              }
              className="sohegi-input"
            >
              <option value="all">{dict.status.all}</option>
              <option value="paid">{dict.status.paid}</option>
              <option value="debt">{dict.status.debt}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
              {dict.transactions.wallet}
            </label>
            <select
              value={filter.walletId}
              onChange={(e) => setFilter((f) => ({ ...f, walletId: e.target.value }))}
              className="sohegi-input"
            >
              <option value="all">Semua Dompet</option>
              {state.wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
              {dict.transactions.category}
            </label>
            <select
              value={filter.categoryId}
              onChange={(e) => setFilter((f) => ({ ...f, categoryId: e.target.value }))}
              className="sohegi-input"
            >
              <option value="all">Semua Kategori</option>
              {state.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {getCategoryDisplayName(c, locale)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
              {dict.export.pdfOrientation}
            </label>
            <select
              value={filter.pdfOrientation}
              onChange={(e) =>
                setFilter((f) => ({
                  ...f,
                  pdfOrientation: e.target.value as "portrait" | "landscape",
                }))
              }
              className="sohegi-input"
            >
              <option value="portrait">{dict.export.portrait}</option>
              <option value="landscape">{dict.export.landscape}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Live Preview Metrics */}
      <div className="sohegi-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[var(--text-primary)]">
            {dict.export.previewTitle}
          </h2>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)]">
            {preview.transactions.length} {dict.transactions.summaryCount}
          </span>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-sm tabular-nums">
          <div className="p-3 rounded-xl bg-[var(--pastel-income-bg)]">
            <span className="text-[11px] text-[var(--text-secondary)] block">
              {dict.dashboard.cycleIncome}
            </span>
            <span className="font-bold text-[var(--pastel-income)]">{formatIDR(incomeSum)}</span>
          </div>
          <div className="p-3 rounded-xl bg-[var(--pastel-expense-bg)]">
            <span className="text-[11px] text-[var(--text-secondary)] block">
              {dict.dashboard.cycleExpense}
            </span>
            <span className="font-bold text-[var(--pastel-expense)]">{formatIDR(expenseSum)}</span>
          </div>
          <div className="p-3 rounded-xl bg-[var(--pastel-primer-bg)]">
            <span className="text-[11px] text-[var(--text-secondary)] block">
              {dict.priorities.primer}
            </span>
            <span className="font-bold text-[var(--pastel-primer)]">{formatIDR(primerSum)}</span>
          </div>
          <div className="p-3 rounded-xl bg-[var(--pastel-sekunder-bg)]">
            <span className="text-[11px] text-[var(--text-secondary)] block">
              {dict.priorities.sekunder}
            </span>
            <span className="font-bold text-[var(--pastel-sekunder)]">{formatIDR(sekunderSum)}</span>
          </div>
        </div>
      </div>

      {/* Export Action Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="sohegi-card p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: "var(--pastel-expense-bg)", color: "var(--pastel-expense)" }}
            >
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                {dict.export.pdfCardTitle}
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                {dict.export.pdfCardDesc}
              </p>
            </div>
          </div>
          <Button onClick={handleExportPdf} disabled={busyPdf}>
            {busyPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
            {dict.actions.downloadPdf}
          </Button>
        </div>

        <div className="sohegi-card p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: "var(--pastel-income-bg)", color: "var(--pastel-income)" }}
            >
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                {dict.export.xlsxCardTitle}
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                {dict.export.xlsxCardDesc}
              </p>
            </div>
          </div>
          <Button onClick={handleExportXlsx} disabled={busyXlsx} variant="soft">
            {busyXlsx ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="w-4 h-4" />
            )}
            {dict.actions.downloadXlsx}
          </Button>
        </div>
      </div>
    </div>
  );
}
