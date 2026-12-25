export type Locale = "id" | "en";
export type ThemeMode = "light" | "dark";
export type UserRole = "admin" | "member";

export type TransactionType = "income" | "expense" | "transfer";
export type NeedPriority = "primer" | "sekunder" | "tersier";
export type PaymentStatus = "paid" | "debt";
export type WalletType = "cash" | "bank" | "ewallet" | "savings" | "credit";
export type RecurringFrequency = "weekly" | "monthly" | "yearly";

export type AuditAction =
  | "CREATE"
  | "UPDATE"
  | "SOFT_DELETE"
  | "RESTORE"
  | "HARD_DELETE"
  | "SETTLE_DEBT"
  | "GENERATE_RECURRING";

export type NavTab =
  | "dashboard"
  | "transactions"
  | "budgets"
  | "wallets"
  | "recurring"
  | "export"
  | "bin"
  | "audit"
  | "settings";

export interface HouseholdMember {
  id: string;
  name: string;
  label: string;
  email: string;
  role: UserRole;
  avatarColor: string;
}

export interface HouseholdSettings {
  id: string;
  name: string;
  currency: "IDR";
  cycleStartDay: number; // 1 - 28
  retentionDays: number; // 30
}

export interface Wallet {
  id: string;
  name: string;
  type: WalletType;
  openingBalance: number;
  color: string;
  isActive: boolean;
}

export interface Category {
  id: string;
  nameId: string;
  nameEn: string;
  type: "income" | "expense";
  priority: NeedPriority;
  color: string;
  icon: string;
  isActive: boolean;
}

export interface Budget {
  id: string;
  categoryId: string;
  cycleKey: string; // YYYY-MM (named after cycle end month)
  limitAmount: number;
}

export interface ReceiptAttachment {
  name: string;
  type: string;
  size: number;
  dataUrl: string; // Base64 data URL in demo mode or signed URL / storage path in Supabase
  storagePath?: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  priority: NeedPriority;
  amount: number; // Integer IDR
  date: string; // YYYY-MM-DD
  walletId: string;
  transferToWalletId?: string;
  categoryId?: string;
  recurringRuleId?: string;
  merchant: string;
  paymentStatus: PaymentStatus;
  dueDate?: string; // YYYY-MM-DD when paymentStatus === 'debt'
  notes?: string;
  receipt?: ReceiptAttachment;
  createdById: string;
  createdByName: string;
  createdByRole: UserRole;
  updatedByName?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
  deletedByName?: string;
}

export interface RecurringRule {
  id: string;
  type: "income" | "expense";
  priority: NeedPriority;
  amount: number;
  walletId: string;
  categoryId: string;
  merchant: string;
  notes?: string;
  paymentStatus: PaymentStatus;
  frequency: RecurringFrequency;
  dayOfMonth: number; // 1 - 28
  isActive: boolean;
  lastGeneratedCycle?: string;
}

export interface AuditLog {
  id: string;
  entityType: "transaction" | "wallet" | "category" | "budget" | "recurring" | "settings";
  entityId?: string;
  action: AuditAction;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  summary: string;
  changes?: Array<{ field: string; before: string; after: string }>;
  createdAt: string;
}

export interface SohegiState {
  household: HouseholdSettings;
  members: HouseholdMember[];
  activeMemberId: string;
  wallets: Wallet[];
  categories: Category[];
  budgets: Budget[];
  transactions: Transaction[];
  recurringRules: RecurringRule[];
  auditLogs: AuditLog[];
}

export interface PaydayCycle {
  key: string; // YYYY-MM (end month)
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  labelId: string;
  labelEn: string;
  shortLabelId: string;
  shortLabelEn: string;
  totalDays: number;
  daysElapsed: number;
  daysRemaining: number;
}

export interface ExportFilter {
  mode: "cycle" | "custom";
  cycleKey: string;
  startDate: string;
  endDate: string;
  type: "all" | TransactionType;
  priority: "all" | NeedPriority;
  paymentStatus: "all" | PaymentStatus;
  walletId: string; // "all" or id
  categoryId: string; // "all" or id
  pdfOrientation: "portrait" | "landscape";
}
