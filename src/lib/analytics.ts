import {
  getCycleFromKey,
  getRecentCycleKeys,
  isDateInRange,
  shiftCycleKey,
} from "@/lib/cycle";
import { getCategoryDisplayName } from "@/lib/format";
import type {
  Budget,
  Category,
  ExportFilter,
  Locale,
  NeedPriority,
  PaydayCycle,
  SohegiState,
  Transaction,
  Wallet,
} from "@/types/sohegi";

export interface WalletBalanceSummary {
  wallet: Wallet;
  inflow: number;
  outflow: number;
  pendingDebt: number;
  currentBalance: number;
}

export interface CategoryExpenseSummary {
  category: Category;
  name: string;
  color: string;
  priority: NeedPriority;
  spent: number;
  paidSpent: number;
  debtSpent: number;
  budgetLimit: number;
  remaining: number;
  percentUsed: number;
  status: "safe" | "warning" | "over" | "none";
}

export interface CycleMetrics {
  cycle: PaydayCycle;
  incomePaid: number;
  incomeTotal: number;
  expensePaid: number;
  expenseDebt: number;
  expenseTotal: number;
  netCashflow: number;
  prevIncomeTotal: number;
  prevExpenseTotal: number;
  prevNetCashflow: number;
  totalActiveBalance: number;
  dailySafeToSpend: number;
  prioritySplit: Record<NeedPriority, number>;
  categoryBreakdown: CategoryExpenseSummary[];
  trend: Array<{
    cycleKey: string;
    label: string;
    income: number;
    expense: number;
    net: number;
  }>;
  activeDebts: Transaction[];
  cycleTransactions: Transaction[];
}

export function getActiveTransactions(transactions: Transaction[]): Transaction[] {
  return transactions.filter((t) => !t.deletedAt);
}

export function getRecycleBinTransactions(transactions: Transaction[]): Transaction[] {
  return transactions
    .filter((t) => Boolean(t.deletedAt))
    .sort((a, b) => (b.deletedAt || "").localeCompare(a.deletedAt || ""));
}

export function computeWalletSummaries(
  wallets: Wallet[],
  transactions: Transaction[]
): WalletBalanceSummary[] {
  const active = getActiveTransactions(transactions);
  return wallets.map((wallet) => {
    let inflow = 0;
    let outflow = 0;
    let pendingDebt = 0;

    for (const tx of active) {
      if (tx.type === "income" && tx.walletId === wallet.id) {
        if (tx.paymentStatus === "paid") inflow += tx.amount;
      } else if (tx.type === "expense" && tx.walletId === wallet.id) {
        if (tx.paymentStatus === "paid") {
          outflow += tx.amount;
        } else {
          pendingDebt += tx.amount;
        }
      } else if (tx.type === "transfer") {
        if (tx.walletId === wallet.id && tx.paymentStatus === "paid") {
          outflow += tx.amount;
        }
        if (tx.transferToWalletId === wallet.id && tx.paymentStatus === "paid") {
          inflow += tx.amount;
        }
      }
    }

    return {
      wallet,
      inflow,
      outflow,
      pendingDebt,
      currentBalance: wallet.openingBalance + inflow - outflow,
    };
  });
}

export function computeCategoryBudgets(
  categories: Category[],
  budgets: Budget[],
  cycleTransactions: Transaction[],
  cycleKey: string,
  locale: Locale
): CategoryExpenseSummary[] {
  const expenseCats = categories.filter((c) => c.type === "expense" && c.isActive);
  return expenseCats
    .map((category) => {
      const catTxs = cycleTransactions.filter(
        (t) => t.type === "expense" && t.categoryId === category.id
      );
      const paidSpent = catTxs
        .filter((t) => t.paymentStatus === "paid")
        .reduce((acc, t) => acc + t.amount, 0);
      const debtSpent = catTxs
        .filter((t) => t.paymentStatus === "debt")
        .reduce((acc, t) => acc + t.amount, 0);
      const spent = paidSpent + debtSpent;

      const budget = budgets.find(
        (b) => b.categoryId === category.id && b.cycleKey === cycleKey
      );
      const budgetLimit = budget?.limitAmount ?? 0;
      const remaining = budgetLimit - spent;
      const percentUsed = budgetLimit > 0 ? Math.round((spent / budgetLimit) * 100) : 0;

      let status: CategoryExpenseSummary["status"] = "none";
      if (budgetLimit > 0) {
        if (spent > budgetLimit) status = "over";
        else if (percentUsed >= 80) status = "warning";
        else status = "safe";
      }

      return {
        category,
        name: getCategoryDisplayName(category, locale),
        color: category.color,
        priority: category.priority,
        spent,
        paidSpent,
        debtSpent,
        budgetLimit,
        remaining,
        percentUsed,
        status,
      };
    })
    .sort((a, b) => b.spent - a.spent || b.budgetLimit - a.budgetLimit);
}

export function computeCycleMetrics(
  state: SohegiState,
  cycleKey: string,
  locale: Locale
): CycleMetrics {
  const cycleStartDay = state.household.cycleStartDay;
  const cycle = getCycleFromKey(cycleKey, cycleStartDay);
  const prevCycleKey = shiftCycleKey(cycleKey, -1);
  const prevCycle = getCycleFromKey(prevCycleKey, cycleStartDay);

  const active = getActiveTransactions(state.transactions);
  const walletSummaries = computeWalletSummaries(state.wallets, state.transactions);
  const totalActiveBalance = walletSummaries
    .filter((w) => w.wallet.isActive)
    .reduce((acc, w) => acc + w.currentBalance, 0);

  const cycleTransactions = active
    .filter((t) => isDateInRange(t.date, cycle.startDate, cycle.endDate))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

  const prevTransactions = active.filter((t) =>
    isDateInRange(t.date, prevCycle.startDate, prevCycle.endDate)
  );

  const sumBy = (list: Transaction[], predicate: (t: Transaction) => boolean) =>
    list.filter(predicate).reduce((acc, t) => acc + t.amount, 0);

  const incomePaid = sumBy(cycleTransactions, (t) => t.type === "income" && t.paymentStatus === "paid");
  const incomeTotal = sumBy(cycleTransactions, (t) => t.type === "income");
  const expensePaid = sumBy(cycleTransactions, (t) => t.type === "expense" && t.paymentStatus === "paid");
  const expenseDebt = sumBy(cycleTransactions, (t) => t.type === "expense" && t.paymentStatus === "debt");
  const expenseTotal = expensePaid + expenseDebt;
  const netCashflow = incomeTotal - expenseTotal;

  const prevIncomeTotal = sumBy(prevTransactions, (t) => t.type === "income");
  const prevExpenseTotal = sumBy(prevTransactions, (t) => t.type === "expense");
  const prevNetCashflow = prevIncomeTotal - prevExpenseTotal;

  const prioritySplit: Record<NeedPriority, number> = {
    primer: sumBy(cycleTransactions, (t) => t.type === "expense" && t.priority === "primer"),
    sekunder: sumBy(cycleTransactions, (t) => t.type === "expense" && t.priority === "sekunder"),
    tersier: sumBy(cycleTransactions, (t) => t.type === "expense" && t.priority === "tersier"),
  };

  const categoryBreakdown = computeCategoryBudgets(
    state.categories,
    state.budgets,
    cycleTransactions,
    cycleKey,
    locale
  );

  const trendKeys = getRecentCycleKeys(cycleKey, 6);
  const trend = trendKeys.map((key) => {
    const c = getCycleFromKey(key, cycleStartDay);
    const list = active.filter((t) => isDateInRange(t.date, c.startDate, c.endDate));
    const income = sumBy(list, (t) => t.type === "income");
    const expense = sumBy(list, (t) => t.type === "expense");
    return {
      cycleKey: key,
      label: locale === "id" ? c.shortLabelId : c.shortLabelEn,
      income,
      expense,
      net: income - expense,
    };
  });

  const activeDebts = active
    .filter((t) => t.type === "expense" && t.paymentStatus === "debt")
    .sort((a, b) => (a.dueDate || a.date).localeCompare(b.dueDate || b.date));

  const divisor = Math.max(1, cycle.daysRemaining || 1);
  const remainingCycleFunds = Math.max(0, netCashflow);
  const dailySafeToSpend = Math.round(remainingCycleFunds / divisor);

  return {
    cycle,
    incomePaid,
    incomeTotal,
    expensePaid,
    expenseDebt,
    expenseTotal,
    netCashflow,
    prevIncomeTotal,
    prevExpenseTotal,
    prevNetCashflow,
    totalActiveBalance,
    dailySafeToSpend,
    prioritySplit,
    categoryBreakdown,
    trend,
    activeDebts,
    cycleTransactions,
  };
}

export function filterTransactionsForExport(
  state: SohegiState,
  filter: ExportFilter
): { transactions: Transaction[]; startDate: string; endDate: string; periodLabel: string } {
  const cycle = getCycleFromKey(filter.cycleKey, state.household.cycleStartDay);
  const startDate = filter.mode === "cycle" ? cycle.startDate : filter.startDate;
  const endDate = filter.mode === "cycle" ? cycle.endDate : filter.endDate;
  const periodLabel =
    filter.mode === "cycle"
      ? `${cycle.labelId} (${cycle.key})`
      : `${startDate} s/d ${endDate}`;

  const transactions = getActiveTransactions(state.transactions)
    .filter((t) => isDateInRange(t.date, startDate, endDate))
    .filter((t) => filter.type === "all" || t.type === filter.type)
    .filter((t) => filter.priority === "all" || t.priority === filter.priority)
    .filter((t) => filter.paymentStatus === "all" || t.paymentStatus === filter.paymentStatus)
    .filter(
      (t) =>
        filter.walletId === "all" ||
        t.walletId === filter.walletId ||
        t.transferToWalletId === filter.walletId
    )
    .filter((t) => filter.categoryId === "all" || t.categoryId === filter.categoryId)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));

  return { transactions, startDate, endDate, periodLabel };
}
