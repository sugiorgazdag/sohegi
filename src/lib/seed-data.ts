import { addDays, format, parseISO } from "date-fns";
import { getActiveCycleKey, getCycleFromKey, shiftCycleKey } from "@/lib/cycle";
import type {
  AuditLog,
  Budget,
  Category,
  HouseholdMember,
  RecurringRule,
  SohegiState,
  Transaction,
  Wallet,
} from "@/types/sohegi";

function makeSampleDate(cycleStartDay: number, offsetCycles: number, offsetFromStart: number): string {
  const baseKey = getActiveCycleKey(cycleStartDay);
  const targetKey = shiftCycleKey(baseKey, offsetCycles);
  const cycle = getCycleFromKey(targetKey, cycleStartDay);
  const start = parseISO(cycle.startDate);
  const end = parseISO(cycle.endDate);
  const candidate = addDays(start, Math.max(0, offsetFromStart));
  const clamped = candidate > end ? end : candidate;
  return format(clamped, "yyyy-MM-dd");
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function makeSampleReceiptSvg(title: string, amount: string, date: string): string {
  const safeTitle = escapeXml(title);
  const safeAmount = escapeXml(amount);
  const safeDate = escapeXml(date);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="520" viewBox="0 0 420 520">
    <rect width="420" height="520" rx="16" fill="#FAF9F5"/>
    <rect x="20" y="20" width="380" height="480" rx="12" fill="#FFFFFF" stroke="#E5E1D8" stroke-width="2"/>
    <text x="210" y="72" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="22" fill="#2F5C5C">SOHEGI RECEIPT</text>
    <text x="210" y="98" text-anchor="middle" font-family="sans-serif" font-size="13" fill="#6E7B85">Contoh Struk / Sample Attachment</text>
    <line x1="48" y1="122" x2="372" y2="122" stroke="#D5D1C7" stroke-dasharray="6 5" stroke-width="1.5"/>
    <text x="48" y="162" font-family="sans-serif" font-size="13" fill="#5E6B76">Toko / Merchant</text>
    <text x="372" y="162" text-anchor="end" font-family="sans-serif" font-weight="600" font-size="14" fill="#1F2933">${safeTitle}</text>
    <text x="48" y="198" font-family="sans-serif" font-size="13" fill="#5E6B76">Tanggal</text>
    <text x="372" y="198" text-anchor="end" font-family="sans-serif" font-weight="600" font-size="14" fill="#1F2933">${safeDate}</text>
    <line x1="48" y1="228" x2="372" y2="228" stroke="#E6E3DB" stroke-width="1"/>
    <text x="48" y="268" font-family="sans-serif" font-size="13" fill="#1F2933">Kebutuhan Pokok Keluarga</text>
    <text x="372" y="268" text-anchor="end" font-family="sans-serif" font-size="13" fill="#1F2933">${safeAmount}</text>
    <line x1="48" y1="312" x2="372" y2="312" stroke="#D5D1C7" stroke-dasharray="6 5" stroke-width="1.5"/>
    <text x="48" y="356" font-family="sans-serif" font-weight="700" font-size="16" fill="#1F2933">TOTAL LUNAS</text>
    <text x="372" y="356" text-anchor="end" font-family="sans-serif" font-weight="700" font-size="18" fill="#4E9A74">${safeAmount}</text>
    <rect x="130" y="408" width="160" height="36" rx="18" fill="#E8F5EE"/>
    <text x="210" y="431" text-anchor="middle" font-family="sans-serif" font-weight="600" font-size="13" fill="#2F6E4E">TERVERIFIKASI</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function createSeedState(): SohegiState {
  const cycleStartDay = 25;
  const activeKey = getActiveCycleKey(cycleStartDay);

  const members: HouseholdMember[] = [
    {
      id: "mem_ayah",
      name: "Ayah (Budi)",
      label: "Kepala Rumah Tangga",
      email: "ayah@sohegi.family",
      role: "admin",
      avatarColor: "#5B8A8A",
    },
    {
      id: "mem_ibu",
      name: "Ibu (Siti)",
      label: "Bendahara Rumah Tangga",
      email: "ibu@sohegi.family",
      role: "member",
      avatarColor: "#C78A52",
    },
  ];

  const wallets: Wallet[] = [
    { id: "wal_bca", name: "BCA Utama", type: "bank", openingBalance: 16500000, color: "#5C82A6", isActive: true },
    { id: "wal_mandiri", name: "Mandiri Payroll", type: "bank", openingBalance: 7200000, color: "#5B8A8A", isActive: true },
    { id: "wal_cash", name: "Tunai Rumah", type: "cash", openingBalance: 2750000, color: "#4E9A74", isActive: true },
    { id: "wal_gopay", name: "GoPay Keluarga", type: "ewallet", openingBalance: 4200000, color: "#74809E", isActive: true },
    { id: "wal_savings", name: "Tabungan Darurat", type: "savings", openingBalance: 26500000, color: "#C78A52", isActive: true },
  ];

  const categories: Category[] = [
    { id: "cat_salary", nameId: "Gaji Bulanan", nameEn: "Monthly Salary", type: "income", priority: "primer", color: "#4E9A74", icon: "briefcase", isActive: true },
    { id: "cat_side", nameId: "Usaha & Bonus", nameEn: "Side Income & Bonus", type: "income", priority: "sekunder", color: "#5B8A8A", icon: "trending-up", isActive: true },
    { id: "cat_groceries", nameId: "Pangan & Dapur", nameEn: "Groceries & Pantry", type: "expense", priority: "primer", color: "#5C82A6", icon: "shopping-basket", isActive: true },
    { id: "cat_utilities", nameId: "Listrik, Air & Internet", nameEn: "Utilities & Internet", type: "expense", priority: "primer", color: "#5B8A8A", icon: "zap", isActive: true },
    { id: "cat_housing", nameId: "Cicilan & Hunian", nameEn: "Housing & Mortgage", type: "expense", priority: "primer", color: "#68788C", icon: "home", isActive: true },
    { id: "cat_education", nameId: "Sekolah & Anak", nameEn: "Education & Kids", type: "expense", priority: "primer", color: "#4D8299", icon: "graduation-cap", isActive: true },
    { id: "cat_health", nameId: "Kesehatan & Obat", nameEn: "Healthcare", type: "expense", priority: "primer", color: "#CF6F68", icon: "heart-pulse", isActive: true },
    { id: "cat_transport", nameId: "Transportasi & BBM", nameEn: "Transport & Fuel", type: "expense", priority: "primer", color: "#6E9279", icon: "car", isActive: true },
    { id: "cat_home_supplies", nameId: "Perlengkapan Rumah", nameEn: "Household Supplies", type: "expense", priority: "sekunder", color: "#C78A52", icon: "package", isActive: true },
    { id: "cat_dining", nameId: "Makan di Luar", nameEn: "Dining Out", type: "expense", priority: "sekunder", color: "#D49B6A", icon: "utensils", isActive: true },
    { id: "cat_leisure", nameId: "Rekreasi Keluarga", nameEn: "Family Leisure", type: "expense", priority: "tersier", color: "#74809E", icon: "sparkles", isActive: true },
  ];

  const budgetSeed: Array<[string, number]> = [
    ["cat_groceries", 4500000],
    ["cat_utilities", 1200000],
    ["cat_housing", 3500000],
    ["cat_education", 1800000],
    ["cat_health", 750000],
    ["cat_transport", 1200000],
    ["cat_home_supplies", 800000],
    ["cat_dining", 1000000],
    ["cat_leisure", 600000],
  ];

  const budgets: Budget[] = [];
  for (let offset = -2; offset <= 0; offset++) {
    const key = shiftCycleKey(activeKey, offset);
    budgetSeed.forEach(([categoryId, limitAmount]) => {
      budgets.push({
        id: `bud_${key}_${categoryId}`,
        categoryId,
        cycleKey: key,
        limitAmount,
      });
    });
  }

  const recurringRules: RecurringRule[] = [
    {
      id: "rec_salary_ayah",
      type: "income",
      priority: "primer",
      amount: 14500000,
      walletId: "wal_mandiri",
      categoryId: "cat_salary",
      merchant: "PT Nusantara Digital (Gaji Ayah)",
      notes: "Gaji bersih bulanan",
      paymentStatus: "paid",
      frequency: "monthly",
      dayOfMonth: 25,
      isActive: true,
      lastGeneratedCycle: activeKey,
    },
    {
      id: "rec_salary_ibu",
      type: "income",
      priority: "sekunder",
      amount: 4200000,
      walletId: "wal_bca",
      categoryId: "cat_side",
      merchant: "Usaha Katering Dapur Ibu",
      notes: "Pendapatan bersih rutin",
      paymentStatus: "paid",
      frequency: "monthly",
      dayOfMonth: 27,
      isActive: true,
      lastGeneratedCycle: activeKey,
    },
    {
      id: "rec_mortgage",
      type: "expense",
      priority: "primer",
      amount: 3500000,
      walletId: "wal_bca",
      categoryId: "cat_housing",
      merchant: "KPR Bank BCA",
      notes: "Angsuran rumah bulanan",
      paymentStatus: "paid",
      frequency: "monthly",
      dayOfMonth: 5,
      isActive: true,
      lastGeneratedCycle: activeKey,
    },
    {
      id: "rec_internet",
      type: "expense",
      priority: "primer",
      amount: 385000,
      walletId: "wal_gopay",
      categoryId: "cat_utilities",
      merchant: "IndiHome Fiber",
      notes: "Paket internet keluarga 50 Mbps",
      paymentStatus: "paid",
      frequency: "monthly",
      dayOfMonth: 15,
      isActive: true,
    },
    {
      id: "rec_school",
      type: "expense",
      priority: "primer",
      amount: 1350000,
      walletId: "wal_bca",
      categoryId: "cat_education",
      merchant: "SD Harapan Bangsa (SPP)",
      notes: "SPP bulanan anak",
      paymentStatus: "paid",
      frequency: "monthly",
      dayOfMonth: 10,
      isActive: true,
      lastGeneratedCycle: activeKey,
    },
  ];

  const createdNow = new Date().toISOString();
  const tx = (partial: Omit<Transaction, "createdAt" | "updatedAt">): Transaction => ({
    ...partial,
    createdAt: `${partial.date}T09:15:00.000Z`,
    updatedAt: `${partial.date}T09:15:00.000Z`,
  });

  const sampleGroceriesDate = makeSampleDate(cycleStartDay, 0, 4);
  const samplePlnDate = makeSampleDate(cycleStartDay, 0, 6);
  const dueSoonDate = format(addDays(new Date(), 4), "yyyy-MM-dd");
  const dueNextWeekDate = format(addDays(new Date(), 10), "yyyy-MM-dd");
  const softDeletedAt = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();

  const transactions: Transaction[] = [
    // Current active cycle (0)
    tx({
      id: "tx_c0_1",
      type: "income",
      priority: "primer",
      amount: 14500000,
      date: makeSampleDate(cycleStartDay, 0, 0),
      walletId: "wal_mandiri",
      categoryId: "cat_salary",
      recurringRuleId: "rec_salary_ayah",
      merchant: "PT Nusantara Digital (Gaji Ayah)",
      paymentStatus: "paid",
      notes: "Gaji siklus berjalan",
      createdById: "mem_ayah",
      createdByName: "Ayah (Budi)",
      createdByRole: "admin",
    }),
    tx({
      id: "tx_c0_2",
      type: "income",
      priority: "sekunder",
      amount: 4200000,
      date: makeSampleDate(cycleStartDay, 0, 2),
      walletId: "wal_bca",
      categoryId: "cat_side",
      recurringRuleId: "rec_salary_ibu",
      merchant: "Usaha Katering Dapur Ibu",
      paymentStatus: "paid",
      notes: "Setoran order mingguan",
      createdById: "mem_ibu",
      createdByName: "Ibu (Siti)",
      createdByRole: "member",
    }),
    tx({
      id: "tx_c0_3",
      type: "transfer",
      priority: "primer",
      amount: 1200000,
      date: makeSampleDate(cycleStartDay, 0, 3),
      walletId: "wal_mandiri",
      transferToWalletId: "wal_gopay",
      merchant: "Top-up GoPay Keluarga",
      paymentStatus: "paid",
      notes: "Untuk belanja harian & transportasi",
      createdById: "mem_ayah",
      createdByName: "Ayah (Budi)",
      createdByRole: "admin",
    }),
    tx({
      id: "tx_c0_4",
      type: "expense",
      priority: "primer",
      amount: 1685000,
      date: sampleGroceriesDate,
      walletId: "wal_bca",
      categoryId: "cat_groceries",
      merchant: "Superindo Buah Batu",
      paymentStatus: "paid",
      notes: "Beras 10kg, minyak goreng, susu anak, sayur & lauk",
      receipt: {
        name: "struk-superindo.svg",
        type: "image/svg+xml",
        size: 1840,
        dataUrl: makeSampleReceiptSvg("Superindo Buah Batu", "Rp 1.685.000", sampleGroceriesDate),
      },
      createdById: "mem_ibu",
      createdByName: "Ibu (Siti)",
      createdByRole: "member",
    }),
    tx({
      id: "tx_c0_5",
      type: "expense",
      priority: "primer",
      amount: 645000,
      date: samplePlnDate,
      walletId: "wal_gopay",
      categoryId: "cat_utilities",
      merchant: "PLN Token & PDAM",
      paymentStatus: "paid",
      notes: "Token listrik 500rb + tagihan air 145rb",
      receipt: {
        name: "bukti-pln-pdam.svg",
        type: "image/svg+xml",
        size: 1690,
        dataUrl: makeSampleReceiptSvg("PLN Token & PDAM", "Rp 645.000", samplePlnDate),
      },
      createdById: "mem_ayah",
      createdByName: "Ayah (Budi)",
      createdByRole: "admin",
    }),
    tx({
      id: "tx_c0_6",
      type: "expense",
      priority: "primer",
      amount: 3500000,
      date: makeSampleDate(cycleStartDay, 0, 8),
      walletId: "wal_bca",
      categoryId: "cat_housing",
      recurringRuleId: "rec_mortgage",
      merchant: "KPR Bank BCA",
      paymentStatus: "paid",
      notes: "Auto-debit rumah",
      createdById: "mem_ayah",
      createdByName: "Ayah (Budi)",
      createdByRole: "admin",
    }),
    tx({
      id: "tx_c0_7",
      type: "expense",
      priority: "primer",
      amount: 1350000,
      date: makeSampleDate(cycleStartDay, 0, 10),
      walletId: "wal_bca",
      categoryId: "cat_education",
      recurringRuleId: "rec_school",
      merchant: "SD Harapan Bangsa (SPP)",
      paymentStatus: "paid",
      notes: "Termasuk uang ekskul",
      createdById: "mem_ibu",
      createdByName: "Ibu (Siti)",
      createdByRole: "member",
    }),
    tx({
      id: "tx_c0_8",
      type: "expense",
      priority: "primer",
      amount: 1940000,
      date: makeSampleDate(cycleStartDay, 0, 12),
      walletId: "wal_cash",
      categoryId: "cat_groceries",
      merchant: "Pasar Tradisional Pagi",
      paymentStatus: "paid",
      notes: "Belanja sayur segar, buah, ayam, ikan mingguan",
      createdById: "mem_ibu",
      createdByName: "Ibu (Siti)",
      createdByRole: "member",
    }),
    tx({
      id: "tx_c0_9",
      type: "expense",
      priority: "primer",
      amount: 880000,
      date: makeSampleDate(cycleStartDay, 0, 13),
      walletId: "wal_gopay",
      categoryId: "cat_transport",
      merchant: "SPBU Pertamina & E-Toll",
      paymentStatus: "paid",
      notes: "BBM bulanan + saldo tol",
      createdById: "mem_ayah",
      createdByName: "Ayah (Budi)",
      createdByRole: "admin",
    }),
    tx({
      id: "tx_c0_10",
      type: "expense",
      priority: "sekunder",
      amount: 720000,
      date: makeSampleDate(cycleStartDay, 0, 14),
      walletId: "wal_bca",
      categoryId: "cat_home_supplies",
      merchant: "ACE Hardware",
      paymentStatus: "paid",
      notes: "Sabun cuci, lampu LED cadangan, alat pel",
      createdById: "mem_ibu",
      createdByName: "Ibu (Siti)",
      createdByRole: "member",
    }),
    tx({
      id: "tx_c0_11",
      type: "expense",
      priority: "sekunder",
      amount: 1120000,
      date: makeSampleDate(cycleStartDay, 0, 16),
      walletId: "wal_bca",
      categoryId: "cat_dining",
      merchant: "Warung Sunda & Kopi Keluarga",
      paymentStatus: "paid",
      notes: "Makan bersama akhir pekan + ulang tahun kakek",
      createdById: "mem_ayah",
      createdByName: "Ayah (Budi)",
      createdByRole: "admin",
    }),
    tx({
      id: "tx_c0_12",
      type: "expense",
      priority: "tersier",
      amount: 420000,
      date: makeSampleDate(cycleStartDay, 0, 17),
      walletId: "wal_gopay",
      categoryId: "cat_leisure",
      merchant: "Bioskop & Taman Bermain",
      paymentStatus: "paid",
      notes: "Liburan singkat keluarga",
      createdById: "mem_ibu",
      createdByName: "Ibu (Siti)",
      createdByRole: "member",
    }),
    tx({
      id: "tx_c0_13",
      type: "expense",
      priority: "primer",
      amount: 485000,
      date: makeSampleDate(cycleStartDay, 0, 18),
      walletId: "wal_bca",
      categoryId: "cat_health",
      merchant: "Apotek Kimia Farma & Dokter",
      paymentStatus: "debt",
      dueDate: dueSoonDate,
      notes: "Reimburse kantor / tagihan klinik anak belum dibayar",
      createdById: "mem_ibu",
      createdByName: "Ibu (Siti)",
      createdByRole: "member",
    }),
    tx({
      id: "tx_c0_14",
      type: "expense",
      priority: "primer",
      amount: 410000,
      date: makeSampleDate(cycleStartDay, 0, 19),
      walletId: "wal_mandiri",
      categoryId: "cat_utilities",
      merchant: "IndiHome Fiber & Gas 12kg",
      paymentStatus: "debt",
      dueDate: dueNextWeekDate,
      notes: "Menunggu pembayaran akhir pekan",
      createdById: "mem_ayah",
      createdByName: "Ayah (Budi)",
      createdByRole: "admin",
    }),
    // Soft-deleted example in Recycle Bin
    {
      id: "tx_deleted_1",
      type: "expense",
      priority: "sekunder",
      amount: 195000,
      date: makeSampleDate(cycleStartDay, 0, 11),
      walletId: "wal_gopay",
      categoryId: "cat_dining",
      merchant: "Pesanan Kopi (Dobel Input)",
      paymentStatus: "paid",
      notes: "Dihapus karena salah input dua kali",
      createdById: "mem_ibu",
      createdByName: "Ibu (Siti)",
      createdByRole: "member",
      createdAt: createdNow,
      updatedAt: softDeletedAt,
      deletedAt: softDeletedAt,
      deletedByName: "Ayah (Budi)",
    },
    // Historical cycles (-1 to -5) for rich 6-cycle cashflow trend chart
    ...[-1, -2, -3, -4, -5].flatMap((offset) => {
      const inc = 17800000 + (offset % 2 === 0 ? 1100000 : -450000);
      const expPrimer = 10400000 + Math.abs(offset) * 180000;
      const expSekunder = 2100000 + (Math.abs(offset) % 3) * 320000;
      const expTersier = 450000 + (Math.abs(offset) % 2) * 280000;
      return [
        tx({
          id: `tx_hist_${offset}_inc`,
          type: "income",
          priority: "primer",
          amount: inc,
          date: makeSampleDate(cycleStartDay, offset, 1),
          walletId: "wal_bca",
          categoryId: "cat_salary",
          merchant: "Gaji & Usaha Keluarga",
          paymentStatus: "paid",
          notes: "Rekap siklus historis",
          createdById: "mem_ayah",
          createdByName: "Ayah (Budi)",
          createdByRole: "admin",
        }),
        tx({
          id: `tx_hist_${offset}_p`,
          type: "expense",
          priority: "primer",
          amount: expPrimer,
          date: makeSampleDate(cycleStartDay, offset, 7),
          walletId: "wal_bca",
          categoryId: "cat_groceries",
          merchant: "Kebutuhan Pokok Siklus",
          paymentStatus: "paid",
          notes: "Belanja dapur, listrik, KPR & sekolah",
          createdById: "mem_ibu",
          createdByName: "Ibu (Siti)",
          createdByRole: "member",
        }),
        tx({
          id: `tx_hist_${offset}_s`,
          type: "expense",
          priority: "sekunder",
          amount: expSekunder,
          date: makeSampleDate(cycleStartDay, offset, 14),
          walletId: "wal_bca",
          categoryId: "cat_dining",
          merchant: "Perlengkapan & Makan Luar",
          paymentStatus: "paid",
          createdById: "mem_ayah",
          createdByName: "Ayah (Budi)",
          createdByRole: "admin",
        }),
        tx({
          id: `tx_hist_${offset}_t`,
          type: "expense",
          priority: "tersier",
          amount: expTersier,
          date: makeSampleDate(cycleStartDay, offset, 20),
          walletId: "wal_gopay",
          categoryId: "cat_leisure",
          merchant: "Hiburan Keluarga",
          paymentStatus: "paid",
          createdById: "mem_ibu",
          createdByName: "Ibu (Siti)",
          createdByRole: "member",
        }),
      ];
    }),
  ];

  const auditLogs: AuditLog[] = [
    {
      id: "aud_1",
      entityType: "transaction",
      entityId: "tx_c0_1",
      action: "CREATE",
      actorId: "mem_ayah",
      actorName: "Ayah (Budi)",
      actorRole: "admin",
      summary: "Mencatat pemasukan PT Nusantara Digital (Gaji Ayah) — Rp 14.500.000",
      createdAt: `${makeSampleDate(cycleStartDay, 0, 0)}T08:00:00.000Z`,
    },
    {
      id: "aud_2",
      entityType: "transaction",
      entityId: "tx_c0_4",
      action: "CREATE",
      actorId: "mem_ibu",
      actorName: "Ibu (Siti)",
      actorRole: "member",
      summary: "Mencatat pengeluaran Superindo Buah Batu + lampiran struk — Rp 1.685.000",
      createdAt: `${sampleGroceriesDate}T11:20:00.000Z`,
    },
    {
      id: "aud_3",
      entityType: "transaction",
      entityId: "tx_c0_11",
      action: "UPDATE",
      actorId: "mem_ayah",
      actorName: "Ayah (Budi)",
      actorRole: "admin",
      summary: "Memperbarui nominal Warung Sunda & Kopi Keluarga",
      changes: [
        { field: "Nominal", before: "Rp 980.000", after: "Rp 1.120.000" },
        { field: "Catatan", before: "Makan bersama", after: "Makan bersama akhir pekan + ulang tahun kakek" },
      ],
      createdAt: `${makeSampleDate(cycleStartDay, 0, 16)}T19:40:00.000Z`,
    },
    {
      id: "aud_4",
      entityType: "transaction",
      entityId: "tx_deleted_1",
      action: "SOFT_DELETE",
      actorId: "mem_ayah",
      actorName: "Ayah (Budi)",
      actorRole: "admin",
      summary: "Memindahkan Pesanan Kopi (Dobel Input) ke Recycle Bin (30 hari)",
      createdAt: softDeletedAt,
    },
  ];

  return {
    household: {
      id: "hh_sohegi_default",
      name: "Keluarga Budi & Siti",
      currency: "IDR",
      cycleStartDay,
      retentionDays: 30,
    },
    members,
    activeMemberId: "mem_ayah",
    wallets,
    categories,
    budgets,
    transactions,
    recurringRules,
    auditLogs,
  };
}
