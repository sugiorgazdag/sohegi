"use client";

import React, { useMemo } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Paperclip,
  Plus,
  Scale,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useApp } from "@/components/AppProvider";
import {
  Button,
  CategoryIcon,
  PriorityBadge,
  StatusBadge,
} from "@/components/ui/Primitives";
import { computeCycleMetrics } from "@/lib/analytics";
import {
  formatCompactIDR,
  formatDateLabel,
  formatIDR,
  formatPercentDelta,
  getCategoryDisplayName,
} from "@/lib/format";

export function DashboardView() {
  const {
    state,
    locale,
    dict,
    selectedCycleKey,
    activeMember,
    setActiveTab,
    openNewTransactionModal,
    openEditTransactionModal,
    openReceiptPreview,
    settleDebt,
  } = useApp();

  const metrics = useMemo(
    () => computeCycleMetrics(state, selectedCycleKey, locale),
    [state, selectedCycleKey, locale]
  );

  const incomeDelta = formatPercentDelta(metrics.incomeTotal, metrics.prevIncomeTotal);
  const expenseDelta = formatPercentDelta(metrics.expenseTotal, metrics.prevExpenseTotal);
  const netDelta = formatPercentDelta(metrics.netCashflow, metrics.prevNetCashflow);

  const catMap = useMemo(
    () => new Map(state.categories.map((c) => [c.id, c])),
    [state.categories]
  );
  const walletMap = useMemo(
    () => new Map(state.wallets.map((w) => [w.id, w.name])),
    [state.wallets]
  );

  const donutData = metrics.categoryBreakdown.filter((c) => c.spent > 0).slice(0, 6);
  const priorityTotal = Math.max(
    1,
    metrics.prioritySplit.primer + metrics.prioritySplit.sekunder + metrics.prioritySplit.tersier
  );
  const pct = (v: number) =>
    metrics.expenseTotal > 0 ? Math.round((v / priorityTotal) * 100) : 0;

  const paidPct =
    metrics.expenseTotal > 0
      ? Math.round((metrics.expensePaid / metrics.expenseTotal) * 100)
      : 100;

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Greeting & Daily Safe-to-Spend Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            {dict.dashboard.greeting}, {activeMember.name.split(" ")[0]}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            {dict.dashboard.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="sohegi-card px-3.5 py-2 flex items-center gap-2.5">
            <CalendarClock className="w-4 h-4 text-[var(--accent-primary)]" />
            <div className="leading-tight">
              <p className="text-[11px] text-[var(--text-muted)]">
                {dict.dashboard.dailySafe}
              </p>
              <p className="text-sm font-bold text-[var(--text-primary)] tabular-nums">
                {formatIDR(metrics.dailySafeToSpend)}
              </p>
            </div>
          </div>
          <Button onClick={() => openNewTransactionModal("expense")}>
            <Plus className="w-4 h-4" />
            {dict.actions.addTransaction}
          </Button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <KpiCard
          label={dict.dashboard.totalBalance}
          value={formatIDR(metrics.totalActiveBalance)}
          sub={dict.wallets.title}
          icon={<Wallet className="w-4 h-4" />}
          iconBg="var(--pastel-primer-bg)"
          iconColor="var(--pastel-primer)"
        />
        <KpiCard
          label={dict.dashboard.cycleIncome}
          value={formatIDR(metrics.incomeTotal)}
          delta={incomeDelta.label}
          deltaPositive={incomeDelta.direction !== "down"}
          sub={dict.cycle.vsPrev}
          icon={<ArrowDownLeft className="w-4 h-4" />}
          iconBg="var(--pastel-income-bg)"
          iconColor="var(--pastel-income)"
        />
        <KpiCard
          label={dict.dashboard.cycleExpense}
          value={formatIDR(metrics.expenseTotal)}
          delta={expenseDelta.label}
          deltaPositive={expenseDelta.direction !== "up"}
          sub={dict.cycle.vsPrev}
          icon={<ArrowUpRight className="w-4 h-4" />}
          iconBg="var(--pastel-expense-bg)"
          iconColor="var(--pastel-expense)"
        />
        <KpiCard
          label={dict.dashboard.netCashflow}
          value={formatIDR(metrics.netCashflow)}
          delta={netDelta.label}
          deltaPositive={metrics.netCashflow >= 0}
          sub={dict.cycle.vsPrev}
          icon={<Scale className="w-4 h-4" />}
          iconBg="var(--accent-primary-soft)"
          iconColor="var(--accent-primary)"
        />
        <KpiCard
          label={dict.dashboard.activeDebt}
          value={formatIDR(
            metrics.activeDebts.reduce((acc, t) => acc + t.amount, 0)
          )}
          sub={`${metrics.activeDebts.length} ${dict.transactions.summaryCount}`}
          icon={<Clock className="w-4 h-4" />}
          iconBg="var(--pastel-warning-bg)"
          iconColor="var(--pastel-warning)"
          onClick={() => setActiveTab("transactions")}
        />
      </div>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* 6-Cycle Cashflow Bar Chart */}
        <div className="sohegi-card p-5 lg:col-span-2">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              {dict.dashboard.cashflowTrend}
            </h2>
            <div className="flex items-center gap-3 text-[11px] text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: "var(--pastel-income)" }} />
                {dict.types.income}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: "var(--pastel-expense)" }} />
                {dict.types.expense}
              </span>
            </div>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.trend} barGap={6} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "var(--text-secondary)", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => formatCompactIDR(Number(v)).replace("Rp ", "")}
                  tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "var(--bg-subtle)", opacity: 0.6 }}
                  contentStyle={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                    borderRadius: "12px",
                    fontSize: "12px",
                    color: "var(--text-primary)",
                  }}
                  formatter={(value) => formatIDR(Number(value))}
                />
                <Bar dataKey="income" name={dict.types.income} fill="#6CA98B" radius={[6, 6, 0, 0]} maxBarSize={28} />
                <Bar dataKey="expense" name={dict.types.expense} fill="#D98B85" radius={[6, 6, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Breakdown Donut */}
        <div className="sohegi-card p-5">
          <h2 className="text-sm font-bold text-[var(--text-primary)] mb-3">
            {dict.dashboard.categoryBreakdown}
          </h2>
          {donutData.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-16 text-center">
              {dict.dashboard.noExpenseData}
            </p>
          ) : (
            <>
              <div className="h-[180px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutData}
                      dataKey="spent"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {donutData.map((entry) => (
                        <Cell key={entry.category.id} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-subtle)",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                      formatter={(value) => formatIDR(Number(value))}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 mt-2">
                {donutData.slice(0, 5).map((item) => {
                  const share = metrics.expenseTotal > 0 ? Math.round((item.spent / metrics.expenseTotal) * 100) : 0;
                  return (
                    <div key={item.category.id} className="flex items-center justify-between text-xs gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="truncate text-[var(--text-secondary)]">{item.name}</span>
                      </div>
                      <span className="font-semibold text-[var(--text-primary)] tabular-nums whitespace-nowrap">
                        {share}% · {formatCompactIDR(item.spent)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Additional Insight Models Row: Primer vs Sekunder + Paid vs Debt + Budget Health */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Primer vs Sekunder vs Tersier */}
        <div className="sohegi-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              {dict.dashboard.prioritySplit}
            </h2>
            <span className="text-xs font-semibold text-[var(--text-muted)] tabular-nums">
              {formatCompactIDR(metrics.expenseTotal)}
            </span>
          </div>

          <div className="h-3.5 w-full rounded-full overflow-hidden flex bg-[var(--bg-subtle)]">
            {metrics.expenseTotal > 0 && (
              <>
                <div
                  className="h-full transition-all"
                  style={{
                    width: `${pct(metrics.prioritySplit.primer)}%`,
                    backgroundColor: "var(--pastel-primer)",
                  }}
                />
                <div
                  className="h-full transition-all"
                  style={{
                    width: `${pct(metrics.prioritySplit.sekunder)}%`,
                    backgroundColor: "var(--pastel-sekunder)",
                  }}
                />
                <div
                  className="h-full transition-all"
                  style={{
                    width: `${pct(metrics.prioritySplit.tersier)}%`,
                    backgroundColor: "var(--pastel-tersier)",
                  }}
                />
              </>
            )}
          </div>

          <div className="space-y-3">
            {(["primer", "sekunder", "tersier"] as const).map((p) => (
              <div key={p} className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <PriorityBadge priority={p} label={dict.priorities[p]} />
                  <span className="text-xs text-[var(--text-muted)] truncate hidden sm:inline">
                    {dict.priorities[
                      p === "primer" ? "descPrimer" : p === "sekunder" ? "descSekunder" : "descTersier"
                    ]}
                  </span>
                </div>
                <div className="text-right tabular-nums shrink-0">
                  <p className="text-xs font-bold text-[var(--text-primary)]">
                    {formatIDR(metrics.prioritySplit[p])}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {pct(metrics.prioritySplit[p])}%
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Paid vs Debt Status & Active Debts */}
        <div className="sohegi-card p-5 space-y-4">
          <h2 className="text-sm font-bold text-[var(--text-primary)]">
            {dict.dashboard.debtSummary}
          </h2>
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-[var(--pastel-income)] font-semibold">
                {dict.status.paid} ({paidPct}%)
              </span>
              <span className="text-[var(--pastel-warning)] font-semibold">
                {dict.status.debt} ({100 - paidPct}%)
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-[var(--bg-subtle)]">
              <div
                style={{ width: `${paidPct}%`, backgroundColor: "var(--pastel-income)" }}
              />
              <div
                style={{ width: `${100 - paidPct}%`, backgroundColor: "var(--pastel-warning)" }}
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            {metrics.activeDebts.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-4 text-center">
                {dict.dashboard.noDebts}
              </p>
            ) : (
              metrics.activeDebts.slice(0, 3).map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--bg-subtle)]/70"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                      {d.merchant}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {d.dueDate
                        ? `${dict.status.dueOn}: ${formatDateLabel(d.dueDate, locale)}`
                        : formatDateLabel(d.date, locale)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-bold tabular-nums text-[var(--pastel-warning)]">
                      {formatCompactIDR(d.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => settleDebt(d.id)}
                      className="p-1.5 rounded-lg bg-[var(--pastel-income-bg)] text-[var(--pastel-income)] hover:opacity-80 cursor-pointer"
                      title={dict.actions.markPaid}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Budget Health Bars */}
        <div className="sohegi-card p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              {dict.dashboard.budgetHealth}
            </h2>
            <button
              type="button"
              onClick={() => setActiveTab("budgets")}
              className="text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
            >
              {dict.dashboard.viewAll}
            </button>
          </div>
          <div className="space-y-3">
            {metrics.categoryBreakdown
              .filter((c) => c.budgetLimit > 0)
              .slice(0, 4)
              .map((c) => {
                const barColor =
                  c.status === "over"
                    ? "var(--pastel-expense)"
                    : c.status === "warning"
                      ? "var(--pastel-warning)"
                      : "var(--pastel-income)";
                return (
                  <div key={c.category.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-medium text-[var(--text-primary)] truncate">
                        {c.name}
                      </span>
                      <span className="tabular-nums text-[var(--text-secondary)] shrink-0">
                        {c.percentUsed}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, c.percentUsed)}%`,
                          backgroundColor: barColor,
                        }}
                      />
                    </div>
                    <div className="flex justify-between text-[11px] text-[var(--text-muted)] tabular-nums">
                      <span>{formatCompactIDR(c.spent)}</span>
                      <span>{formatCompactIDR(c.budgetLimit)}</span>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="sohegi-card overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <h2 className="text-sm font-bold text-[var(--text-primary)]">
            {dict.dashboard.recentTx}
          </h2>
          <button
            type="button"
            onClick={() => setActiveTab("transactions")}
            className="text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
          >
            {dict.dashboard.viewAll}
          </button>
        </div>

        <div className="divide-y divide-[var(--border-subtle)]">
          {metrics.cycleTransactions.slice(0, 6).map((t) => {
            const cat = catMap.get(t.categoryId || "");
            const amountColor =
              t.type === "income"
                ? "var(--pastel-income)"
                : t.type === "expense"
                  ? "var(--pastel-expense)"
                  : "var(--pastel-transfer)";
            const prefix = t.type === "income" ? "+" : t.type === "expense" ? "-" : "";
            return (
              <div
                key={t.id}
                className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-[var(--bg-subtle)]/50 transition-colors cursor-pointer"
                onClick={() => openEditTransactionModal(t)}
              >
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
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {t.merchant}
                      </p>
                      {t.receipt && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openReceiptPreview(t);
                          }}
                          className="p-0.5 rounded text-[var(--accent-primary)] hover:bg-[var(--accent-primary-soft)] cursor-pointer"
                          title={dict.actions.viewReceipt}
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-muted)] truncate">
                      {formatDateLabel(t.date, locale)} ·{" "}
                      {t.type === "transfer"
                        ? `${walletMap.get(t.walletId)} → ${walletMap.get(t.transferToWalletId || "")}`
                        : `${getCategoryDisplayName(cat, locale)} · ${walletMap.get(t.walletId)}`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="hidden sm:flex items-center gap-1.5">
                    {t.type !== "transfer" && (
                      <PriorityBadge priority={t.priority} label={dict.priorities[t.priority]} />
                    )}
                    <StatusBadge status={t.paymentStatus} label={dict.status[t.paymentStatus]} />
                  </div>
                  <span
                    className="text-sm font-bold tabular-nums whitespace-nowrap"
                    style={{ color: amountColor }}
                  >
                    {prefix}
                    {formatIDR(t.amount)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <p className="text-[11px] text-[var(--text-muted)] text-center">
        {dict.dashboard.allWalletsNote}
      </p>
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  delta,
  deltaPositive,
  icon,
  iconBg,
  iconColor,
  onClick,
}: {
  label: string;
  value: string;
  sub?: string;
  delta?: string;
  deltaPositive?: boolean;
  icon: React.ReactNode;
  iconBg: string;
  iconColor: string;
  onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className={`sohegi-card p-4 flex flex-col justify-between gap-3 ${
        onClick ? "sohegi-card-interactive cursor-pointer" : ""
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[var(--text-secondary)] leading-snug">
          {label}
        </span>
        <div
          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
          style={{ backgroundColor: iconBg, color: iconColor }}
        >
          {icon}
        </div>
      </div>
      <div>
        <p className="text-xl font-bold tracking-tight text-[var(--text-primary)] tabular-nums">
          {value}
        </p>
        <div className="flex items-center gap-1.5 mt-1">
          {delta && (
            <span
              className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums"
              style={{
                backgroundColor: deltaPositive
                  ? "var(--pastel-income-bg)"
                  : "var(--pastel-expense-bg)",
                color: deltaPositive ? "var(--pastel-income)" : "var(--pastel-expense)",
              }}
            >
              {delta}
            </span>
          )}
          {sub && (
            <span className="text-[11px] text-[var(--text-muted)] truncate">{sub}</span>
          )}
        </div>
      </div>
    </div>
  );
}
