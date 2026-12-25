"use client";

import React, { useMemo, useState } from "react";
import { CalendarSync, Check, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import {
  Button,
  Modal,
  PriorityBadge,
  StatusBadge,
} from "@/components/ui/Primitives";
import { formatIDR, getCategoryDisplayName, parseNumericInput } from "@/lib/format";
import type {
  NeedPriority,
  PaymentStatus,
  RecurringFrequency,
  RecurringRule,
} from "@/types/sohegi";

export function RecurringView() {
  const {
    state,
    locale,
    dict,
    selectedCycleKey,
    saveRecurringRule,
    deleteRecurringRule,
    generateRecurringForCycle,
  } = useApp();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RecurringRule | null>(null);
  const [type, setType] = useState<"income" | "expense">("expense");
  const [priority, setPriority] = useState<NeedPriority>("primer");
  const [amountRaw, setAmountRaw] = useState("");
  const [walletId, setWalletId] = useState(state.wallets[0]?.id || "");
  const [categoryId, setCategoryId] = useState(
    state.categories.find((c) => c.type === "expense")?.id || ""
  );
  const [merchant, setMerchant] = useState("");
  const [frequency, setFrequency] = useState<RecurringFrequency>("monthly");
  const [dayOfMonth, setDayOfMonth] = useState(25);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("paid");
  const [notes, setNotes] = useState("");

  const catMap = useMemo(
    () => new Map(state.categories.map((c) => [c.id, c])),
    [state.categories]
  );
  const walletMap = useMemo(
    () => new Map(state.wallets.map((w) => [w.id, w.name])),
    [state.wallets]
  );

  const pendingCount = state.recurringRules.filter(
    (r) => r.isActive && r.lastGeneratedCycle !== selectedCycleKey
  ).length;

  const openForm = (rule?: RecurringRule) => {
    if (rule) {
      setEditing(rule);
      setType(rule.type);
      setPriority(rule.priority);
      setAmountRaw(String(rule.amount));
      setWalletId(rule.walletId);
      setCategoryId(rule.categoryId);
      setMerchant(rule.merchant);
      setFrequency(rule.frequency);
      setDayOfMonth(rule.dayOfMonth);
      setPaymentStatus(rule.paymentStatus);
      setNotes(rule.notes || "");
    } else {
      setEditing(null);
      setType("expense");
      setPriority("primer");
      setAmountRaw("");
      setWalletId(state.wallets[0]?.id || "");
      setCategoryId(state.categories.find((c) => c.type === "expense")?.id || "");
      setMerchant("");
      setFrequency("monthly");
      setDayOfMonth(state.household.cycleStartDay);
      setPaymentStatus("paid");
      setNotes("");
    }
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseNumericInput(amountRaw);
    if (amount <= 0 || !merchant.trim()) return;
    saveRecurringRule({
      id: editing?.id,
      type,
      priority,
      amount,
      walletId,
      categoryId,
      merchant: merchant.trim(),
      frequency,
      dayOfMonth: Math.min(28, Math.max(1, dayOfMonth)),
      paymentStatus,
      notes: notes.trim() || undefined,
      isActive: editing ? editing.isActive : true,
      lastGeneratedCycle: editing?.lastGeneratedCycle,
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            {dict.recurring.title}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            {dict.recurring.subtitle}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="soft"
            onClick={() => generateRecurringForCycle()}
            disabled={pendingCount === 0}
          >
            <Play className="w-4 h-4" />
            {dict.recurring.generateAll} ({pendingCount})
          </Button>
          <Button onClick={() => openForm()}>
            <Plus className="w-4 h-4" />
            {dict.actions.addRecurring}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {state.recurringRules.map((rule) => {
          const isGenerated = rule.lastGeneratedCycle === selectedCycleKey;
          const cat = catMap.get(rule.categoryId);
          return (
            <div key={rule.id} className="sohegi-card p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor:
                        rule.type === "income"
                          ? "var(--pastel-income-bg)"
                          : "var(--pastel-primer-bg)",
                      color:
                        rule.type === "income"
                          ? "var(--pastel-income)"
                          : "var(--pastel-primer)",
                    }}
                  >
                    <CalendarSync className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[var(--text-primary)] truncate">
                      {rule.merchant}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {dict.recurring[rule.frequency]} · tgl {rule.dayOfMonth} ·{" "}
                      {walletMap.get(rule.walletId)}
                    </p>
                  </div>
                </div>
                <span
                  className="text-sm font-bold tabular-nums shrink-0"
                  style={{
                    color:
                      rule.type === "income"
                        ? "var(--pastel-income)"
                        : "var(--pastel-expense)",
                  }}
                >
                  {rule.type === "income" ? "+" : "-"}
                  {formatIDR(rule.amount)}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <PriorityBadge priority={rule.priority} label={dict.priorities[rule.priority]} />
                <StatusBadge status={rule.paymentStatus} label={dict.status[rule.paymentStatus]} />
                <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                  {getCategoryDisplayName(cat, locale)}
                </span>
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold"
                  style={{
                    backgroundColor: isGenerated
                      ? "var(--pastel-income-bg)"
                      : "var(--pastel-warning-bg)",
                    color: isGenerated ? "var(--pastel-income)" : "var(--pastel-warning)",
                  }}
                >
                  {isGenerated && <Check className="w-3 h-3" />}
                  {isGenerated ? dict.recurring.generatedTag : dict.recurring.pendingTag}
                </span>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[var(--border-subtle)]">
                {!isGenerated && rule.isActive ? (
                  <Button
                    size="sm"
                    variant="soft"
                    onClick={() => generateRecurringForCycle(rule.id)}
                  >
                    <Play className="w-3.5 h-3.5" />
                    {dict.actions.generateNow}
                  </Button>
                ) : (
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {rule.isActive ? dict.recurring.active : dict.recurring.paused}
                  </span>
                )}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openForm(rule)}
                    className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteRecurringRule(rule.id)}
                    className="p-1.5 rounded-lg text-[var(--pastel-expense)] hover:bg-[var(--pastel-expense-bg)] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `${dict.actions.edit} ${dict.recurring.title}` : dict.actions.addRecurring}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <select
              value={type}
              onChange={(e) => {
                const nt = e.target.value as "income" | "expense";
                setType(nt);
                setCategoryId(state.categories.find((c) => c.type === nt)?.id || "");
              }}
              className="sohegi-input"
            >
              <option value="expense">{dict.types.expense}</option>
              <option value="income">{dict.types.income}</option>
            </select>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as NeedPriority)}
              className="sohegi-input"
            >
              <option value="primer">{dict.priorities.primer}</option>
              <option value="sekunder">{dict.priorities.sekunder}</option>
              <option value="tersier">{dict.priorities.tersier}</option>
            </select>
          </div>
          <input
            type="text"
            required
            value={merchant}
            onChange={(e) => setMerchant(e.target.value)}
            placeholder="Contoh: Listrik PLN / Gaji Ayah / SPP"
            className="sohegi-input"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              inputMode="numeric"
              required
              value={
                parseNumericInput(amountRaw) > 0
                  ? parseNumericInput(amountRaw).toLocaleString("id-ID")
                  : ""
              }
              onChange={(e) => setAmountRaw(e.target.value)}
              placeholder="Nominal IDR"
              className="sohegi-input tabular-nums font-semibold"
            />
            <select
              value={walletId}
              onChange={(e) => setWalletId(e.target.value)}
              className="sohegi-input"
            >
              {state.wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="sohegi-input"
            >
              {state.categories
                .filter((c) => c.type === type)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {getCategoryDisplayName(c, locale)}
                  </option>
                ))}
            </select>
            <select
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as RecurringFrequency)}
              className="sohegi-input"
            >
              <option value="monthly">{dict.recurring.monthly}</option>
              <option value="weekly">{dict.recurring.weekly}</option>
              <option value="yearly">{dict.recurring.yearly}</option>
            </select>
            <input
              type="number"
              min={1}
              max={28}
              value={dayOfMonth}
              onChange={(e) => setDayOfMonth(Number(e.target.value))}
              className="sohegi-input"
              title={dict.recurring.dayOfMonth}
            />
          </div>
          <select
            value={paymentStatus}
            onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
            className="sohegi-input"
          >
            <option value="paid">{dict.status.paid}</option>
            <option value="debt">{dict.status.debt}</option>
          </select>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              {dict.actions.cancel}
            </Button>
            <Button type="submit">{dict.actions.save}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
