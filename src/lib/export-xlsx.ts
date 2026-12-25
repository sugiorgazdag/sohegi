import ExcelJS from "exceljs";
import {
  computeCategoryBudgets,
  computeWalletSummaries,
  filterTransactionsForExport,
} from "@/lib/analytics";
import { getCategoryDisplayName } from "@/lib/format";
import { getDictionary } from "@/lib/i18n";
import type { ExportFilter, Locale, SohegiState } from "@/types/sohegi";

const IDR_FORMAT = '"Rp "#,##0;-"Rp "#,##0;"Rp "0';
const HEADER_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FF5B8A8A" },
};
const SUBTLE_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFF0EEE8" },
};
const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FFE0DDD5" } },
  left: { style: "thin", color: { argb: "FFE0DDD5" } },
  bottom: { style: "thin", color: { argb: "FFE0DDD5" } },
  right: { style: "thin", color: { argb: "FFE0DDD5" } },
};

function styleHeaderRow(row: ExcelJS.Row) {
  row.height = 24;
  row.eachCell((cell) => {
    cell.fill = HEADER_FILL;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10, name: "Calibri" };
    cell.alignment = { vertical: "middle", horizontal: "left" };
    cell.border = THIN_BORDER;
  });
}

export async function exportSohegiXlsx(
  state: SohegiState,
  filter: ExportFilter,
  locale: Locale,
  actorName: string
): Promise<void> {
  const dict = getDictionary(locale);
  const { transactions, periodLabel } = filterTransactionsForExport(state, filter);
  const walletMap = new Map(state.wallets.map((w) => [w.id, w.name]));
  const catMap = new Map(state.categories.map((c) => [c.id, c]));

  const workbook = new ExcelJS.Workbook();
  workbook.creator = `SOHEGI (${actorName})`;
  workbook.created = new Date();

  const sSummaryName = locale === "id" ? "Ringkasan" : "Summary";
  const sDetailName = locale === "id" ? "Detail Transaksi" : "Transactions";
  const sCategoryName = locale === "id" ? "Rekap Kategori" : "Category Budget";
  const sWalletsName = locale === "id" ? "Dompet & Saldo" : "Wallets";
  const sDebtName = locale === "id" ? "Hutang Aktif" : "Unpaid Debts";

  const wsSummary = workbook.addWorksheet(sSummaryName);
  const wsDetail = workbook.addWorksheet(sDetailName);
  const wsCategory = workbook.addWorksheet(sCategoryName);
  const wsWallets = workbook.addWorksheet(sWalletsName);
  const wsDebts = workbook.addWorksheet(sDebtName);

  // SHEET 2: Detail Transaksi (created first logically for formula references)
  wsDetail.columns = [
    { header: "ID", key: "id", width: 14 },
    { header: dict.transactions.date, key: "date", width: 13 },
    { header: locale === "id" ? "Tipe" : "Type", key: "type", width: 13 },
    { header: dict.transactions.priority, key: "priority", width: 13 },
    { header: dict.transactions.category, key: "category", width: 24 },
    { header: dict.transactions.merchant, key: "merchant", width: 28 },
    { header: dict.transactions.wallet, key: "wallet", width: 20 },
    { header: dict.transactions.status, key: "status", width: 12 },
    { header: dict.transactions.dueDate, key: "dueDate", width: 14 },
    { header: dict.transactions.amount, key: "amount", width: 18 },
    { header: dict.transactions.receipt, key: "receipt", width: 12 },
    { header: dict.transactions.createdBy, key: "actor", width: 18 },
    { header: dict.transactions.notes, key: "notes", width: 32 },
  ];
  styleHeaderRow(wsDetail.getRow(1));

  transactions.forEach((t) => {
    const walletName =
      t.type === "transfer"
        ? `${walletMap.get(t.walletId) || "-"} -> ${walletMap.get(t.transferToWalletId || "") || "-"}`
        : walletMap.get(t.walletId) || "-";
    const catName =
      t.type === "transfer"
        ? dict.types.transfer
        : getCategoryDisplayName(catMap.get(t.categoryId || ""), locale);

    const row = wsDetail.addRow({
      id: t.id,
      date: t.date,
      type: dict.types[t.type],
      priority: t.type === "transfer" ? "-" : dict.priorities[t.priority],
      category: catName,
      merchant: t.merchant,
      wallet: walletName,
      status: dict.status[t.paymentStatus],
      dueDate: t.dueDate || "-",
      amount: t.amount,
      receipt: t.receipt ? (locale === "id" ? "Ada" : "Yes") : "-",
      actor: t.createdByName,
      notes: t.notes || "",
    });
    row.getCell("amount").numFmt = IDR_FORMAT;
    row.eachCell((cell) => {
      cell.border = THIN_BORDER;
      cell.font = { size: 10, name: "Calibri" };
    });
  });

  const lastDetailRow = Math.max(2, transactions.length + 1);
  wsDetail.autoFilter = {
    from: "A1",
    to: `M${lastDetailRow}`,
  };
  wsDetail.views = [{ state: "frozen", ySplit: 1 }];

  // SHEET 1: Ringkasan (with live Excel formulas!)
  wsSummary.columns = [
    { width: 34 },
    { width: 22 },
    { width: 16 },
  ];
  const titleRow = wsSummary.addRow(["SOHEGI — " + state.household.name, "", ""]);
  wsSummary.mergeCells("A1:C1");
  titleRow.height = 30;
  titleRow.getCell(1).font = { bold: true, size: 16, color: { argb: "FFFFFFFF" }, name: "Calibri" };
  titleRow.getCell(1).fill = HEADER_FILL;
  titleRow.getCell(1).alignment = { vertical: "middle", horizontal: "left", indent: 1 };

  wsSummary.addRow([locale === "id" ? "Periode Laporan" : "Report Period", periodLabel, ""]);
  wsSummary.addRow([locale === "id" ? "Dicetak Oleh" : "Generated By", actorName, ""]);
  wsSummary.addRow([locale === "id" ? "Mata Uang" : "Currency", "IDR (Rupiah)", ""]);
  wsSummary.addRow([]);

  const kpiHeader = wsSummary.addRow([
    locale === "id" ? "Indikator Keuangan" : "Financial Metric",
    locale === "id" ? "Nominal (Formula Aktif)" : "Amount (Live Formula)",
    locale === "id" ? "Catatan" : "Notes",
  ]);
  styleHeaderRow(kpiHeader);

  const detailRef = `'${sDetailName}'`;
  const incomeLabel = dict.types.income;
  const expenseLabel = dict.types.expense;
  const debtLabel = dict.status.debt;
  const paidLabel = dict.status.paid;

  const summaryRows: Array<{ label: string; formula: string; note: string; fmt?: string }> = [
    {
      label: dict.dashboard.cycleIncome,
      formula: `SUMIF(${detailRef}!C2:C${lastDetailRow},"${incomeLabel}",${detailRef}!J2:J${lastDetailRow})`,
      note: locale === "id" ? "Rumus SUMIF otomatis" : "Live SUMIF",
    },
    {
      label: dict.dashboard.cycleExpense,
      formula: `SUMIF(${detailRef}!C2:C${lastDetailRow},"${expenseLabel}",${detailRef}!J2:J${lastDetailRow})`,
      note: locale === "id" ? "Transfer tidak dihitung" : "Excludes transfers",
    },
    {
      label: dict.dashboard.netCashflow,
      formula: "B7-B8",
      note: locale === "id" ? "Pemasukan - Pengeluaran" : "Income - Expenses",
    },
    {
      label: `${dict.priorities.primer} (${expenseLabel})`,
      formula: `SUMIFS(${detailRef}!J2:J${lastDetailRow},${detailRef}!C2:C${lastDetailRow},"${expenseLabel}",${detailRef}!D2:D${lastDetailRow},"${dict.priorities.primer}")`,
      note: dict.priorities.descPrimer,
    },
    {
      label: `${dict.priorities.sekunder} (${expenseLabel})`,
      formula: `SUMIFS(${detailRef}!J2:J${lastDetailRow},${detailRef}!C2:C${lastDetailRow},"${expenseLabel}",${detailRef}!D2:D${lastDetailRow},"${dict.priorities.sekunder}")`,
      note: dict.priorities.descSekunder,
    },
    {
      label: `${dict.priorities.tersier} (${expenseLabel})`,
      formula: `SUMIFS(${detailRef}!J2:J${lastDetailRow},${detailRef}!C2:C${lastDetailRow},"${expenseLabel}",${detailRef}!D2:D${lastDetailRow},"${dict.priorities.tersier}")`,
      note: dict.priorities.descTersier,
    },
    {
      label: `${expenseLabel} — ${paidLabel}`,
      formula: `SUMIFS(${detailRef}!J2:J${lastDetailRow},${detailRef}!C2:C${lastDetailRow},"${expenseLabel}",${detailRef}!H2:H${lastDetailRow},"${paidLabel}")`,
      note: "",
    },
    {
      label: `${expenseLabel} — ${debtLabel}`,
      formula: `SUMIFS(${detailRef}!J2:J${lastDetailRow},${detailRef}!C2:C${lastDetailRow},"${expenseLabel}",${detailRef}!H2:H${lastDetailRow},"${debtLabel}")`,
      note: locale === "id" ? "Belum mengurangi saldo riil" : "Not yet deducted from balance",
    },
    {
      label: locale === "id" ? "Jumlah Baris Transaksi" : "Total Transaction Rows",
      formula: `COUNTA(${detailRef}!A2:A${lastDetailRow})`,
      note: "",
      fmt: "#,##0",
    },
  ];

  summaryRows.forEach((item, idx) => {
    const r = wsSummary.addRow([
      item.label,
      { formula: item.formula },
      item.note,
    ]);
    r.getCell(2).numFmt = item.fmt || IDR_FORMAT;
    r.getCell(2).font = { bold: idx === 2, size: 10.5, name: "Calibri" };
    if (idx === 2) {
      r.eachCell((cell) => {
        cell.fill = SUBTLE_FILL;
      });
    }
    r.eachCell((cell) => {
      cell.border = THIN_BORDER;
    });
  });

  // SHEET 3: Rekap Kategori & Budget (with SUMIFS formulas!)
  wsCategory.columns = [
    { header: dict.transactions.category, width: 26 },
    { header: dict.transactions.priority, width: 14 },
    { header: dict.budgets.totalBudgeted, width: 18 },
    { header: dict.dashboard.spent, width: 18 },
    { header: dict.dashboard.remaining, width: 18 },
    { header: "%", width: 12 },
  ];
  styleHeaderRow(wsCategory.getRow(1));

  const catSummary = computeCategoryBudgets(
    state.categories,
    state.budgets,
    transactions,
    filter.cycleKey,
    locale
  );

  catSummary.forEach((c, index) => {
    const rIdx = index + 2;
    const row = wsCategory.addRow([
      c.name,
      dict.priorities[c.priority],
      c.budgetLimit,
      {
        formula: `SUMIFS(${detailRef}!J2:J${lastDetailRow},${detailRef}!C2:C${lastDetailRow},"${expenseLabel}",${detailRef}!E2:E${lastDetailRow},A${rIdx})`,
      },
      { formula: `C${rIdx}-D${rIdx}` },
      { formula: `IF(C${rIdx}>0,D${rIdx}/C${rIdx},0)` },
    ]);
    row.getCell(3).numFmt = IDR_FORMAT;
    row.getCell(4).numFmt = IDR_FORMAT;
    row.getCell(5).numFmt = IDR_FORMAT;
    row.getCell(6).numFmt = "0.0%";
    row.eachCell((cell) => {
      cell.border = THIN_BORDER;
      cell.font = { size: 10, name: "Calibri" };
    });
  });

  // SHEET 4: Dompet & Saldo
  wsWallets.columns = [
    { header: dict.transactions.wallet, width: 24 },
    { header: locale === "id" ? "Jenis" : "Type", width: 16 },
    { header: dict.wallets.openingBalance, width: 18 },
    { header: dict.wallets.inflow, width: 18 },
    { header: dict.wallets.outflow, width: 18 },
    { header: dict.wallets.currentBalance, width: 20 },
    { header: dict.wallets.debtPending, width: 18 },
  ];
  styleHeaderRow(wsWallets.getRow(1));

  const walletSummaries = computeWalletSummaries(state.wallets, state.transactions);
  walletSummaries.forEach((ws, idx) => {
    const rIdx = idx + 2;
    const row = wsWallets.addRow([
      ws.wallet.name,
      dict.walletTypes[ws.wallet.type],
      ws.wallet.openingBalance,
      ws.inflow,
      ws.outflow,
      { formula: `C${rIdx}+D${rIdx}-E${rIdx}` },
      ws.pendingDebt,
    ]);
    [3, 4, 5, 6, 7].forEach((c) => {
      row.getCell(c).numFmt = IDR_FORMAT;
    });
    row.getCell(6).font = { bold: true, size: 10, name: "Calibri" };
    row.eachCell((cell) => {
      cell.border = THIN_BORDER;
    });
  });

  // SHEET 5: Hutang Belum Lunas
  wsDebts.columns = [
    { header: dict.transactions.date, width: 13 },
    { header: dict.transactions.dueDate, width: 14 },
    { header: dict.transactions.merchant, width: 28 },
    { header: dict.transactions.category, width: 22 },
    { header: dict.transactions.wallet, width: 20 },
    { header: dict.transactions.amount, width: 18 },
    { header: dict.transactions.notes, width: 32 },
  ];
  styleHeaderRow(wsDebts.getRow(1));

  const debtTxs = transactions.filter(
    (t) => t.type === "expense" && t.paymentStatus === "debt"
  );
  debtTxs.forEach((t) => {
    const row = wsDebts.addRow([
      t.date,
      t.dueDate || "-",
      t.merchant,
      getCategoryDisplayName(catMap.get(t.categoryId || ""), locale),
      walletMap.get(t.walletId) || "-",
      t.amount,
      t.notes || "",
    ]);
    row.getCell(6).numFmt = IDR_FORMAT;
    row.eachCell((cell) => {
      cell.border = THIN_BORDER;
    });
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `SOHEGI-Report-${filter.cycleKey}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
