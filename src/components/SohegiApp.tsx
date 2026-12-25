"use client";

import React, { useMemo, useState } from "react";
import {
  CalendarSync,
  ChevronLeft,
  ChevronRight,
  FileDown,
  History,
  LayoutDashboard,
  ListOrdered,
  Menu,
  Moon,
  PieChart,
  Plus,
  Settings,
  Shield,
  Sun,
  Trash2,
  User,
  Wallet,
  X,
} from "lucide-react";
import { AppProvider, useApp } from "@/components/AppProvider";
import { ReceiptPreviewModal } from "@/components/modals/ReceiptPreviewModal";
import { TransactionModal } from "@/components/modals/TransactionModal";
import { BrandLogo } from "@/components/ui/Primitives";
import { AuditLogView } from "@/components/views/AuditLogView";
import { BudgetsCategoriesView } from "@/components/views/BudgetsCategoriesView";
import { DashboardView } from "@/components/views/DashboardView";
import { ExportView } from "@/components/views/ExportView";
import { RecycleBinView } from "@/components/views/RecycleBinView";
import { RecurringView } from "@/components/views/RecurringView";
import { SettingsView } from "@/components/views/SettingsView";
import { TransactionsView } from "@/components/views/TransactionsView";
import { WalletsView } from "@/components/views/WalletsView";
import { getRecycleBinTransactions } from "@/lib/analytics";
import { getCycleFromKey, shiftCycleKey } from "@/lib/cycle";
import type { NavTab } from "@/types/sohegi";

function SohegiShell() {
  const {
    state,
    locale,
    setLocale,
    theme,
    toggleTheme,
    dict,
    activeTab,
    setActiveTab,
    selectedCycleKey,
    setSelectedCycleKey,
    activeMember,
    switchMember,
    isLiveSupabase,
    openNewTransactionModal,
    toasts,
    dismissToast,
  } = useApp();

  const [drawerOpen, setDrawerOpen] = useState(false);

  const cycle = useMemo(
    () => getCycleFromKey(selectedCycleKey, state.household.cycleStartDay),
    [selectedCycleKey, state.household.cycleStartDay]
  );

  const binCount = useMemo(
    () => getRecycleBinTransactions(state.transactions).length,
    [state.transactions]
  );

  const navItems: Array<{ id: NavTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: "dashboard", label: dict.nav.dashboard, icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: "transactions", label: dict.nav.transactions, icon: <ListOrdered className="w-4 h-4" /> },
    { id: "budgets", label: dict.nav.budgets, icon: <PieChart className="w-4 h-4" /> },
    { id: "wallets", label: dict.nav.wallets, icon: <Wallet className="w-4 h-4" /> },
    { id: "recurring", label: dict.nav.recurring, icon: <CalendarSync className="w-4 h-4" /> },
    { id: "export", label: dict.nav.export, icon: <FileDown className="w-4 h-4" /> },
    {
      id: "bin",
      label: dict.nav.bin,
      icon: <Trash2 className="w-4 h-4" />,
      badge: binCount > 0 ? binCount : undefined,
    },
    { id: "audit", label: dict.nav.audit, icon: <History className="w-4 h-4" /> },
    { id: "settings", label: dict.nav.settings, icon: <Settings className="w-4 h-4" /> },
  ];

  const handleNav = (id: NavTab) => {
    setActiveTab(id);
    setDrawerOpen(false);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const renderView = () => {
    switch (activeTab) {
      case "transactions":
        return <TransactionsView />;
      case "budgets":
        return <BudgetsCategoriesView />;
      case "wallets":
        return <WalletsView />;
      case "recurring":
        return <RecurringView />;
      case "export":
        return <ExportView />;
      case "bin":
        return <RecycleBinView />;
      case "audit":
        return <AuditLogView />;
      case "settings":
        return <SettingsView />;
      default:
        return <DashboardView />;
    }
  };

  const nextMember =
    state.members.find((m) => m.id !== activeMember.id) ?? state.members[0];

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] z-30">
        <div className="px-5 py-5 flex items-center gap-3">
          <BrandLogo size={36} />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-base font-bold tracking-tight text-[var(--text-primary)]">
                SOHEGI
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] truncate">
              {state.household.name}
            </p>
          </div>
        </div>

        <div className="px-4 mb-3">
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold"
            style={{
              backgroundColor: isLiveSupabase
                ? "var(--pastel-income-bg)"
                : "var(--accent-primary-soft)",
              color: isLiveSupabase
                ? "var(--pastel-income)"
                : "var(--accent-primary-text)",
            }}
          >
            {isLiveSupabase ? dict.supabaseBadge : dict.demoBadge}
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 space-y-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)] font-semibold"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[var(--pastel-warning-bg)] text-[var(--pastel-warning)] tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Active Role Switcher Footer */}
        <div className="p-3 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => switchMember(nextMember.id)}
            className="w-full p-2.5 rounded-xl bg-[var(--bg-subtle)]/70 hover:bg-[var(--bg-subtle)] transition-colors flex items-center justify-between gap-2 cursor-pointer text-left"
            title={`${dict.roles.switchingAs} -> ${nextMember.name}`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
                style={{ backgroundColor: activeMember.avatarColor }}
              >
                {activeMember.name.slice(0, 1)}
              </div>
              <div className="min-w-0 leading-tight">
                <p className="text-xs font-bold text-[var(--text-primary)] truncate">
                  {activeMember.name}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] flex items-center gap-1">
                  {activeMember.role === "admin" ? (
                    <Shield className="w-3 h-3 text-[var(--accent-primary)]" />
                  ) : (
                    <User className="w-3 h-3 text-[var(--pastel-sekunder)]" />
                  )}
                  {dict.roles[activeMember.role]}
                </p>
              </div>
            </div>
            <span className="text-[10px] font-semibold text-[var(--accent-primary)] shrink-0">
              Switch
            </span>
          </button>
        </div>
      </aside>

      {/* Tablet Icon Rail */}
      <aside className="hidden md:flex lg:hidden md:flex-col md:w-18 md:fixed md:inset-y-0 md:left-0 bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] z-30 items-center py-4 gap-3">
        <BrandLogo size={34} />
        <nav className="flex-1 flex flex-col items-center gap-1.5 mt-2">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                onClick={() => handleNav(item.id)}
                className={`relative w-10 h-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                  active
                    ? "bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                {item.icon}
                {item.badge !== undefined && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full text-[9px] font-bold flex items-center justify-center bg-[var(--pastel-warning)] text-white">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Mobile Drawer for Extra Tabs */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden bg-black/40 backdrop-blur-[2px]"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="w-72 max-w-[82vw] h-full bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] p-4 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <BrandLogo size={32} />
                <div>
                  <p className="text-sm font-bold text-[var(--text-primary)]">SOHEGI</p>
                  <p className="text-[11px] text-[var(--text-muted)]">{state.household.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 rounded-lg text-[var(--text-muted)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 space-y-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium ${
                    activeTab === item.id
                      ? "bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)] font-semibold"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    {item.label}
                  </span>
                  {item.badge !== undefined && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[var(--pastel-warning-bg)] text-[var(--pastel-warning)]">
                      {item.badge}
                    </span>
                  )}
                </button>
              ))}
            </nav>
            <button
              type="button"
              onClick={() => switchMember(nextMember.id)}
              className="mt-4 p-3 rounded-xl bg-[var(--bg-subtle)] flex items-center justify-between"
            >
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                {activeMember.name} ({dict.roles[activeMember.role]})
              </span>
              <span className="text-[11px] font-semibold text-[var(--accent-primary)]">
                Switch
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 md:pl-18 lg:pl-64">
        {/* Sticky Topbar */}
        <header className="sticky top-0 z-20 bg-[var(--bg-surface)]/90 backdrop-blur-md border-b border-[var(--border-subtle)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="md:hidden p-2 -ml-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                aria-label="Menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="md:hidden">
                <BrandLogo size={28} />
              </div>

              {/* Payday Cycle Switcher */}
              <div className="flex items-center gap-1 bg-[var(--bg-subtle)] rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => setSelectedCycleKey(shiftCycleKey(selectedCycleKey, -1))}
                  className="p-1 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] cursor-pointer"
                  aria-label="Previous cycle"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="px-2 leading-tight text-center min-w-[116px] sm:min-w-[170px]">
                  <p className="text-xs font-bold text-[var(--text-primary)] whitespace-nowrap">
                    {locale === "id" ? cycle.labelId : cycle.labelEn}
                  </p>
                  <p className="text-[10px] text-[var(--text-muted)] hidden sm:block">
                    {cycle.daysRemaining > 0
                      ? `${cycle.daysRemaining} ${dict.cycle.daysLeft}`
                      : dict.cycle.completed}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCycleKey(shiftCycleKey(selectedCycleKey, 1))}
                  className="p-1 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] cursor-pointer"
                  aria-label="Next cycle"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-2 shrink-0">
              {/* Bilingual ID/EN toggle */}
              <button
                type="button"
                onClick={() => setLocale(locale === "id" ? "en" : "id")}
                className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--border-subtle)] cursor-pointer transition-colors"
                title="Switch Language (ID / EN)"
              >
                {locale.toUpperCase()}
              </button>

              {/* Light / Dark Pastel Toggle */}
              <button
                type="button"
                onClick={toggleTheme}
                className="p-2 rounded-xl bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--border-subtle)] cursor-pointer transition-colors"
                aria-label="Toggle theme"
              >
                {theme === "light" ? (
                  <Moon className="w-4 h-4" />
                ) : (
                  <Sun className="w-4 h-4" />
                )}
              </button>

              {/* Role Pill (Tablet/Desktop shortcut) */}
              <button
                type="button"
                onClick={() => switchMember(nextMember.id)}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--border-subtle)] cursor-pointer"
                title={`Switch to ${nextMember.name}`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: activeMember.avatarColor }}
                />
                {activeMember.name.split(" ")[0]} · {dict.roles[activeMember.role]}
              </button>
            </div>
          </div>
        </header>

        {/* Page Container */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-6 pb-24 md:pb-8">
          {renderView()}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--bg-surface)]/95 backdrop-blur-md border-t border-[var(--border-subtle)] px-2 h-16 flex items-center justify-around">
        <MobileNavBtn
          label={dict.navShort.dashboard}
          icon={<LayoutDashboard className="w-4 h-4" />}
          active={activeTab === "dashboard"}
          onClick={() => handleNav("dashboard")}
        />
        <MobileNavBtn
          label={dict.navShort.transactions}
          icon={<ListOrdered className="w-4 h-4" />}
          active={activeTab === "transactions"}
          onClick={() => handleNav("transactions")}
        />
        <button
          type="button"
          onClick={() => openNewTransactionModal("expense")}
          aria-label={dict.actions.addTransaction}
          className="-mt-6 w-12 h-12 rounded-2xl bg-[var(--accent-primary)] text-white shadow-lg flex items-center justify-center active:scale-95 transition-transform"
        >
          <Plus className="w-6 h-6" />
        </button>
        <MobileNavBtn
          label={dict.navShort.budgets}
          icon={<PieChart className="w-4 h-4" />}
          active={activeTab === "budgets"}
          onClick={() => handleNav("budgets")}
        />
        <MobileNavBtn
          label={dict.navShort.export}
          icon={<FileDown className="w-4 h-4" />}
          active={activeTab === "export"}
          onClick={() => handleNav("export")}
        />
      </nav>

      {/* Modals */}
      <TransactionModal />
      <ReceiptPreviewModal />

      {/* Toast Notifications */}
      <div className="fixed bottom-20 md:bottom-5 right-4 z-50 flex flex-col gap-2 max-w-xs w-full pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto animate-fade-up px-4 py-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-lg flex items-center justify-between gap-2 text-xs font-semibold"
            style={{
              borderLeftWidth: "3px",
              borderLeftColor:
                t.tone === "error"
                  ? "var(--pastel-expense)"
                  : t.tone === "warning"
                    ? "var(--pastel-warning)"
                    : t.tone === "info"
                      ? "var(--pastel-primer)"
                      : "var(--pastel-income)",
            }}
          >
            <span className="text-[var(--text-primary)]">{t.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function MobileNavBtn({
  label,
  icon,
  active,
  onClick,
}: {
  label: string;
  icon: React.ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded-xl text-[10px] font-semibold ${
        active ? "text-[var(--accent-primary)]" : "text-[var(--text-muted)]"
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

export function SohegiApp() {
  return (
    <AppProvider>
      <SohegiShell />
    </AppProvider>
  );
}
