import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  computeCategoryBudgets,
  computeWalletSummaries,
  filterTransactionsForExport,
} from "@/lib/analytics";
import { formatDateLabel, formatIDR, getCategoryDisplayName } from "@/lib/format";
import { getDictionary } from "@/lib/i18n";
import type { ExportFilter, Locale, SohegiState } from "@/types/sohegi";

interface AutoTableDoc extends jsPDF {
  lastAutoTable?: { finalY: number };
}

export async function exportSohegiPdf(
  state: SohegiState,
  filter: ExportFilter,
  locale: Locale,
  actorName: string
): Promise<void> {
  const dict = getDictionary(locale);
  const { transactions, periodLabel } = filterTransactionsForExport(state, filter);
  const walletSummaries = computeWalletSummaries(state.wallets, state.transactions);
  const totalBalance = walletSummaries
    .filter((w) => w.wallet.isActive)
    .reduce((acc, w) => acc + w.currentBalance, 0);

  const incomeTotal = transactions
    .filter((t) => t.type === "income")
    .reduce((acc, t) => acc + t.amount, 0);
  const expenseTotal = transactions
    .filter((t) => t.type === "expense")
    .reduce((acc, t) => acc + t.amount, 0);
  const debtTotal = transactions
    .filter((t) => t.type === "expense" && t.paymentStatus === "debt")
    .reduce((acc, t) => acc + t.amount, 0);
  const netCashflow = incomeTotal - expenseTotal;

  const primerTotal = transactions
    .filter((t) => t.type === "expense" && t.priority === "primer")
    .reduce((acc, t) => acc + t.amount, 0);
  const sekunderTotal = transactions
    .filter((t) => t.type === "expense" && t.priority === "sekunder")
    .reduce((acc, t) => acc + t.amount, 0);
  const tersierTotal = transactions
    .filter((t) => t.type === "expense" && t.priority === "tersier")
    .reduce((acc, t) => acc + t.amount, 0);

  const doc: AutoTableDoc = new jsPDF({
    orientation: filter.pdfOrientation,
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  // Soft pastel sage-teal header banner
  doc.setFillColor(91, 138, 138);
  doc.rect(0, 0, pageWidth, 28, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("SOHEGI", margin, 13);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(
    `${state.household.name}  •  ${locale === "id" ? "Laporan Keuangan Rumah Tangga" : "Household Finance Report"}`,
    margin,
    20.5
  );

  doc.setFontSize(8.5);
  doc.text(
    `${locale === "id" ? "Periode" : "Period"}: ${periodLabel}`,
    pageWidth - margin,
    12,
    { align: "right" }
  );
  doc.text(
    `${locale === "id" ? "Dicetak" : "Generated"}: ${formatDateLabel(new Date().toISOString(), locale)} (${actorName})`,
    pageWidth - margin,
    18.5,
    { align: "right" }
  );

  // KPI summary row
  const kpiTop = 34;
  const gap = 3;
  const kpiCount = 5;
  const boxWidth = (contentWidth - gap * (kpiCount - 1)) / kpiCount;

  const kpis = [
    { label: dict.dashboard.cycleIncome, value: formatIDR(incomeTotal), bg: [232, 245, 238] as const, fg: [47, 110, 78] as const },
    { label: dict.dashboard.cycleExpense, value: formatIDR(expenseTotal), bg: [252, 236, 235] as const, fg: [158, 67, 61] as const },
    { label: dict.dashboard.netCashflow, value: formatIDR(netCashflow), bg: [231, 242, 241] as const, fg: [47, 92, 92] as const },
    { label: dict.dashboard.activeDebt, value: formatIDR(debtTotal), bg: [252, 245, 230] as const, fg: [148, 102, 26] as const },
    { label: dict.dashboard.totalBalance, value: formatIDR(totalBalance), bg: [235, 242, 248] as const, fg: [55, 89, 122] as const },
  ];

  kpis.forEach((kpi, idx) => {
    const x = margin + idx * (boxWidth + gap);
    doc.setFillColor(kpi.bg[0], kpi.bg[1], kpi.bg[2]);
    doc.roundedRect(x, kpiTop, boxWidth, 18, 2.5, 2.5, "F");

    doc.setTextColor(94, 107, 118);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.8);
    doc.text(kpi.label, x + 3, kpiTop + 6);

    doc.setTextColor(kpi.fg[0], kpi.fg[1], kpi.fg[2]);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text(kpi.value, x + 3, kpiTop + 13.5);
  });

  // Primer vs Sekunder vs Tersier visual bar
  const splitTop = 58;
  doc.setTextColor(31, 41, 51);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(dict.dashboard.prioritySplit, margin, splitTop);

  const barY = splitTop + 3.5;
  const barH = 5;
  const expSum = Math.max(1, primerTotal + sekunderTotal + tersierTotal);
  const pW = (primerTotal / expSum) * contentWidth;
  const sW = (sekunderTotal / expSum) * contentWidth;
  const tW = Math.max(0, contentWidth - pW - sW);

  doc.setFillColor(240, 238, 232);
  doc.roundedRect(margin, barY, contentWidth, barH, 1.5, 1.5, "F");
  if (expenseTotal > 0) {
    if (pW > 0) {
      doc.setFillColor(92, 130, 166);
      doc.rect(margin, barY, pW, barH, "F");
    }
    if (sW > 0) {
      doc.setFillColor(199, 138, 82);
      doc.rect(margin + pW, barY, sW, barH, "F");
    }
    if (tW > 0) {
      doc.setFillColor(116, 128, 158);
      doc.rect(margin + pW + sW, barY, tW, barH, "F");
    }
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(94, 107, 118);
  const pct = (v: number) => (expenseTotal > 0 ? `${Math.round((v / expenseTotal) * 100)}%` : "0%");
  doc.text(
    `${dict.priorities.primer}: ${formatIDR(primerTotal)} (${pct(primerTotal)})   •   ` +
      `${dict.priorities.sekunder}: ${formatIDR(sekunderTotal)} (${pct(sekunderTotal)})   •   ` +
      `${dict.priorities.tersier}: ${formatIDR(tersierTotal)} (${pct(tersierTotal)})`,
    margin,
    barY + 10
  );

  // Category & Budget summary table
  const catRows = computeCategoryBudgets(
    state.categories,
    state.budgets,
    transactions,
    filter.cycleKey,
    locale
  ).filter((c) => c.spent > 0 || c.budgetLimit > 0);

  let nextY = barY + 16;
  if (catRows.length > 0) {
    doc.setTextColor(31, 41, 51);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(
      locale === "id" ? "Rekapitulasi Kategori & Anggaran" : "Category & Budget Summary",
      margin,
      nextY
    );

    autoTable(doc, {
      startY: nextY + 2.5,
      margin: { left: margin, right: margin },
      head: [
        [
          dict.transactions.category,
          dict.transactions.priority,
          dict.budgets.totalBudgeted,
          dict.dashboard.spent,
          dict.dashboard.remaining,
          "%",
        ],
      ],
      body: catRows.map((c) => [
        c.name,
        dict.priorities[c.priority],
        c.budgetLimit > 0 ? formatIDR(c.budgetLimit) : "-",
        formatIDR(c.spent),
        c.budgetLimit > 0 ? formatIDR(c.remaining) : "-",
        c.budgetLimit > 0 ? `${c.percentUsed}%` : "-",
      ]),
      styles: { fontSize: 7.8, cellPadding: 2.2, textColor: [31, 41, 51] },
      headStyles: { fillColor: [91, 138, 138], textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [248, 247, 244] },
      columnStyles: {
        2: { halign: "right" },
        3: { halign: "right" },
        4: { halign: "right" },
        5: { halign: "center" },
      },
    });
    nextY = (doc.lastAutoTable?.finalY ?? nextY) + 8;
  }

  // Detail Transaction Table
  doc.setTextColor(31, 41, 51);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(
    `${locale === "id" ? "Detail Transaksi" : "Transaction Details"} (${transactions.length})`,
    margin,
    nextY
  );

  const walletMap = new Map(state.wallets.map((w) => [w.id, w.name]));
  const catMap = new Map(state.categories.map((c) => [c.id, c]));

  autoTable(doc, {
    startY: nextY + 2.5,
    margin: { left: margin, right: margin },
    head: [
      [
        dict.transactions.date,
        dict.transactions.merchant,
        dict.transactions.category,
        dict.transactions.wallet,
        dict.transactions.priority,
        dict.transactions.status,
        dict.transactions.amount,
      ],
    ],
    body: transactions.map((t) => {
      const walletName =
        t.type === "transfer"
          ? `${walletMap.get(t.walletId) || "-"} -> ${walletMap.get(t.transferToWalletId || "") || "-"}`
          : walletMap.get(t.walletId) || "-";
      const catName =
        t.type === "transfer"
          ? dict.types.transfer
          : getCategoryDisplayName(catMap.get(t.categoryId || ""), locale);
      const prefix = t.type === "income" ? "+" : t.type === "expense" ? "-" : "";
      return [
        t.date,
        t.merchant,
        catName,
        walletName,
        t.type === "transfer" ? "-" : dict.priorities[t.priority],
        dict.status[t.paymentStatus],
        `${prefix}${formatIDR(t.amount)}`,
      ];
    }),
    styles: { fontSize: 7.4, cellPadding: 2, textColor: [31, 41, 51] },
    headStyles: { fillColor: [92, 130, 166], textColor: 255, fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 247, 244] },
    columnStyles: {
      6: { halign: "right", fontStyle: "bold" },
    },
  });

  // Page footers
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    const ph = doc.internal.pageSize.getHeight();
    doc.setFontSize(7.5);
    doc.setTextColor(138, 150, 161);
    doc.text(
      `SOHEGI • ${state.household.name} • ${dict.dashboard.allWalletsNote}`,
      margin,
      ph - 7
    );
    doc.text(`${i} / ${pageCount}`, pageWidth - margin, ph - 7, { align: "right" });
  }

  const safeName = `SOHEGI-Report-${filter.cycleKey}.pdf`;
  doc.save(safeName);
}
