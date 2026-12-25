"use client";

import React, { useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import {
  Button,
  CategoryIcon,
  Modal,
  PriorityBadge,
} from "@/components/ui/Primitives";
import { computeCycleMetrics } from "@/lib/analytics";
import { formatIDR, getCategoryDisplayName, parseNumericInput } from "@/lib/format";
import type { Category, NeedPriority } from "@/types/sohegi";

const PASTEL_COLORS = [
  "#5C82A6",
  "#5B8A8A",
  "#4E9A74",
  "#C78A52",
  "#CF6F68",
  "#74809E",
  "#6E9279",
  "#D49B6A",
];

const ICON_OPTIONS = [
  "shopping-basket",
  "zap",
  "home",
  "graduation-cap",
  "heart-pulse",
  "car",
  "package",
  "utensils",
  "sparkles",
  "briefcase",
  "trending-up",
  "tag",
];

export function BudgetsCategoriesView() {
  const {
    state,
    locale,
    dict,
    selectedCycleKey,
    isAdmin,
    upsertBudget,
    saveCategory,
    deleteCategory,
  } = useApp();

  const [subTab, setSubTab] = useState<"budgets" | "categories">("budgets");
  const [editingBudgetCatId, setEditingBudgetCatId] = useState<string | null>(null);
  const [budgetRaw, setBudgetRaw] = useState("");

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [catNameId, setCatNameId] = useState("");
  const [catNameEn, setCatNameEn] = useState("");
  const [catType, setCatType] = useState<"income" | "expense">("expense");
  const [catPriority, setCatPriority] = useState<NeedPriority>("primer");
  const [catColor, setCatColor] = useState(PASTEL_COLORS[0]);
  const [catIcon, setCatIcon] = useState(ICON_OPTIONS[0]);

  const metrics = useMemo(
    () => computeCycleMetrics(state, selectedCycleKey, locale),
    [state, selectedCycleKey, locale]
  );

  const totalBudgeted = metrics.categoryBreakdown.reduce((a, b) => a + b.budgetLimit, 0);
  const totalSpent = metrics.categoryBreakdown.reduce((a, b) => a + b.spent, 0);
  const totalRemaining = totalBudgeted - totalSpent;

  const openCatForm = (cat?: Category) => {
    if (cat) {
      setEditingCat(cat);
      setCatNameId(cat.nameId);
      setCatNameEn(cat.nameEn);
      setCatType(cat.type);
      setCatPriority(cat.priority);
      setCatColor(cat.color);
      setCatIcon(cat.icon);
    } else {
      setEditingCat(null);
      setCatNameId("");
      setCatNameEn("");
      setCatType("expense");
      setCatPriority("primer");
      setCatColor(PASTEL_COLORS[0]);
      setCatIcon(ICON_OPTIONS[0]);
    }
    setCatModalOpen(true);
  };

  const handleSaveCat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catNameId.trim()) return;
    saveCategory({
      id: editingCat?.id,
      nameId: catNameId.trim(),
      nameEn: catNameEn.trim() || catNameId.trim(),
      type: catType,
      priority: catPriority,
      color: catColor,
      icon: catIcon,
      isActive: editingCat ? editingCat.isActive : true,
    });
    setCatModalOpen(false);
  };

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            {dict.budgets.title}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            {dict.budgets.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex p-1 rounded-xl bg-[var(--bg-subtle)]">
            <button
              type="button"
              onClick={() => setSubTab("budgets")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                subTab === "budgets"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              {dict.budgets.tabBudgets}
            </button>
            <button
              type="button"
              onClick={() => setSubTab("categories")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                subTab === "categories"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              {dict.budgets.tabCategories}
            </button>
          </div>
          {subTab === "categories" && isAdmin && (
            <Button size="sm" onClick={() => openCatForm()}>
              <Plus className="w-4 h-4" />
              {dict.actions.addCategory}
            </Button>
          )}
        </div>
      </div>

      {!isAdmin && (
        <div className="px-4 py-3 rounded-xl bg-[var(--pastel-warning-bg)] text-[var(--pastel-warning)] text-xs font-medium">
          {dict.roles.adminOnlyNote}
        </div>
      )}

      {subTab === "budgets" ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sohegi-card p-4">
              <p className="text-xs text-[var(--text-secondary)]">{dict.budgets.totalBudgeted}</p>
              <p className="text-xl font-bold tabular-nums mt-1 text-[var(--text-primary)]">
                {formatIDR(totalBudgeted)}
              </p>
            </div>
            <div className="sohegi-card p-4">
              <p className="text-xs text-[var(--text-secondary)]">{dict.budgets.totalSpent}</p>
              <p className="text-xl font-bold tabular-nums mt-1 text-[var(--pastel-expense)]">
                {formatIDR(totalSpent)}
              </p>
            </div>
            <div className="sohegi-card p-4">
              <p className="text-xs text-[var(--text-secondary)]">{dict.budgets.totalRemaining}</p>
              <p
                className="text-xl font-bold tabular-nums mt-1"
                style={{
                  color:
                    totalRemaining >= 0 ? "var(--pastel-income)" : "var(--pastel-expense)",
                }}
              >
                {formatIDR(totalRemaining)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {metrics.categoryBreakdown.map((item) => {
              const barColor =
                item.status === "over"
                  ? "var(--pastel-expense)"
                  : item.status === "warning"
                    ? "var(--pastel-warning)"
                    : "var(--pastel-income)";
              const statusLabel =
                item.status === "over"
                  ? dict.budgets.statusOver
                  : item.status === "warning"
                    ? dict.budgets.statusWarning
                    : item.status === "safe"
                      ? dict.budgets.statusSafe
                      : dict.budgets.noBudgetSet;

              const isEditing = editingBudgetCatId === item.category.id;

              return (
                <div key={item.category.id} className="sohegi-card p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: `${item.color}22`,
                          color: item.color,
                        }}
                      >
                        <CategoryIcon name={item.category.icon} className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[var(--text-primary)] truncate">
                          {item.name}
                        </p>
                        <div className="mt-0.5">
                          <PriorityBadge
                            priority={item.priority}
                            label={dict.priorities[item.priority]}
                          />
                        </div>
                      </div>
                    </div>

                    {isAdmin && !isEditing && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingBudgetCatId(item.category.id);
                          setBudgetRaw(String(item.budgetLimit || ""));
                        }}
                        className="text-[11px] font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer shrink-0"
                      >
                        {dict.budgets.editLimit}
                      </button>
                    )}
                  </div>

                  {isEditing ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={
                          parseNumericInput(budgetRaw) > 0
                            ? parseNumericInput(budgetRaw).toLocaleString("id-ID")
                            : ""
                        }
                        onChange={(e) => setBudgetRaw(e.target.value)}
                        className="sohegi-input text-xs py-1.5 tabular-nums font-semibold"
                        placeholder="0"
                        autoFocus
                      />
                      <Button
                        size="sm"
                        onClick={() => {
                          upsertBudget(
                            item.category.id,
                            selectedCycleKey,
                            parseNumericInput(budgetRaw)
                          );
                          setEditingBudgetCatId(null);
                        }}
                      >
                        {dict.actions.save}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingBudgetCatId(null)}
                      >
                        {dict.actions.cancel}
                      </Button>
                    </div>
                  ) : (
                    <>
                      <div className="h-2.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${item.budgetLimit > 0 ? Math.min(100, item.percentUsed) : 0}%`,
                            backgroundColor: barColor,
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-xs tabular-nums">
                        <span className="font-semibold text-[var(--text-primary)]">
                          {formatIDR(item.spent)}{" "}
                          <span className="text-[var(--text-muted)] font-normal">
                            / {item.budgetLimit > 0 ? formatIDR(item.budgetLimit) : "-"}
                          </span>
                        </span>
                        <span
                          className="text-[11px] font-semibold"
                          style={{ color: item.status === "none" ? "var(--text-muted)" : barColor }}
                        >
                          {statusLabel}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {state.categories.map((cat) => (
            <div
              key={cat.id}
              className="sohegi-card p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: `${cat.color}22`, color: cat.color }}
                >
                  <CategoryIcon name={cat.icon} className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[var(--text-primary)] truncate">
                    {getCategoryDisplayName(cat, locale)}
                  </p>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {dict.types[cat.type]}
                    </span>
                    <PriorityBadge priority={cat.priority} label={dict.priorities[cat.priority]} />
                  </div>
                </div>
              </div>
              {isAdmin && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openCatForm(cat)}
                    className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteCategory(cat.id)}
                    className="p-1.5 rounded-lg text-[var(--pastel-expense)] hover:bg-[var(--pastel-expense-bg)] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Category Modal */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={editingCat ? `${dict.actions.edit} ${dict.transactions.category}` : dict.actions.addCategory}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveCat} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
              {dict.budgets.catNameId} *
            </label>
            <input
              type="text"
              required
              value={catNameId}
              onChange={(e) => setCatNameId(e.target.value)}
              className="sohegi-input"
              placeholder="Contoh: Belanja Popok & Susu"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
              {dict.budgets.catNameEn}
            </label>
            <input
              type="text"
              value={catNameEn}
              onChange={(e) => setCatNameEn(e.target.value)}
              className="sohegi-input"
              placeholder="e.g. Baby Supplies"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Tipe
              </label>
              <select
                value={catType}
                onChange={(e) => setCatType(e.target.value as "income" | "expense")}
                className="sohegi-input"
              >
                <option value="expense">{dict.types.expense}</option>
                <option value="income">{dict.types.income}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                {dict.transactions.priority}
              </label>
              <select
                value={catPriority}
                onChange={(e) => setCatPriority(e.target.value as NeedPriority)}
                className="sohegi-input"
              >
                <option value="primer">{dict.priorities.primer}</option>
                <option value="sekunder">{dict.priorities.sekunder}</option>
                <option value="tersier">{dict.priorities.tersier}</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              {dict.budgets.catColor}
            </label>
            <div className="flex flex-wrap gap-2">
              {PASTEL_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCatColor(c)}
                  className={`w-7 h-7 rounded-full cursor-pointer transition-transform ${
                    catColor === c ? "ring-2 ring-offset-2 ring-[var(--text-primary)] scale-105" : ""
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              Icon
            </label>
            <div className="grid grid-cols-6 gap-2">
              {ICON_OPTIONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setCatIcon(ic)}
                  className={`h-9 rounded-xl flex items-center justify-center border cursor-pointer ${
                    catIcon === ic
                      ? "border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]"
                      : "border-[var(--border-subtle)] text-[var(--text-secondary)]"
                  }`}
                >
                  <CategoryIcon name={ic} className="w-4 h-4" />
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <Button type="button" variant="secondary" onClick={() => setCatModalOpen(false)}>
              {dict.actions.cancel}
            </Button>
            <Button type="submit">{dict.actions.save}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
