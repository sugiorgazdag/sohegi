"use client";

import React, { useState } from "react";
import { Cloud, Globe, Moon, RefreshCw, Shield, Sun, User } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { ConfirmModal } from "@/components/modals/ConfirmModal";
import { Button } from "@/components/ui/Primitives";

export function SettingsView() {
  const {
    state,
    locale,
    setLocale,
    theme,
    toggleTheme,
    dict,
    isAdmin,
    isLiveSupabase,
    activeMember,
    switchMember,
    updateHouseholdSettings,
    resetDemoData,
  } = useApp();

  const [name, setName] = useState(state.household.name);
  const [cycleDay, setCycleDay] = useState(state.household.cycleStartDay);
  const [resetOpen, setResetOpen] = useState(false);

  const handleSaveHousehold = (e: React.FormEvent) => {
    e.preventDefault();
    updateHouseholdSettings({ name, cycleStartDay: cycleDay });
  };

  return (
    <div className="space-y-5 animate-fade-up max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
          {dict.settings.title}
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-0.5">
          {dict.settings.subtitle}
        </p>
      </div>

      {/* Household Profile */}
      <form onSubmit={handleSaveHousehold} className="sohegi-card p-5 space-y-4">
        <h2 className="text-sm font-bold text-[var(--text-primary)]">
          {dict.settings.householdCard}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              {dict.settings.householdName}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={!isAdmin}
              className="sohegi-input disabled:opacity-60"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              {dict.settings.cycleDayLabel}
            </label>
            <input
              type="number"
              min={1}
              max={28}
              value={cycleDay}
              onChange={(e) => setCycleDay(Number(e.target.value))}
              disabled={!isAdmin}
              className="sohegi-input disabled:opacity-60"
            />
            <p className="text-[11px] text-[var(--text-muted)] mt-1">
              {dict.settings.cycleDayHint}
            </p>
          </div>
        </div>
        {isAdmin && (
          <div className="flex justify-end">
            <Button type="submit" size="sm">
              {dict.actions.save}
            </Button>
          </div>
        )}
      </form>

      {/* Household Members & Roles */}
      <div className="sohegi-card p-5 space-y-4">
        <h2 className="text-sm font-bold text-[var(--text-primary)]">
          {dict.settings.membersCard}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {state.members.map((m) => {
            const active = m.id === activeMember.id;
            return (
              <div
                key={m.id}
                onClick={() => switchMember(m.id)}
                className={`p-4 rounded-2xl border cursor-pointer transition-all flex items-center justify-between gap-3 ${
                  active
                    ? "border-[var(--accent-primary)] bg-[var(--accent-primary-soft)]/50"
                    : "border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm shrink-0"
                    style={{ backgroundColor: m.avatarColor }}
                  >
                    {m.name.slice(0, 1)}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[var(--text-primary)]">{m.name}</p>
                    <p className="text-xs text-[var(--text-muted)]">{m.email}</p>
                  </div>
                </div>
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0"
                  style={{
                    backgroundColor:
                      m.role === "admin"
                        ? "var(--accent-primary-soft)"
                        : "var(--pastel-sekunder-bg)",
                    color:
                      m.role === "admin"
                        ? "var(--accent-primary-text)"
                        : "var(--pastel-sekunder)",
                  }}
                >
                  {m.role === "admin" ? <Shield className="w-3 h-3" /> : <User className="w-3 h-3" />}
                  {dict.roles[m.role]}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Theme & Bilingual Preferences */}
      <div className="sohegi-card p-5 space-y-4">
        <h2 className="text-sm font-bold text-[var(--text-primary)]">
          {dict.settings.preferencesCard}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-xs font-semibold text-[var(--text-secondary)] block">
              {dict.settings.themeLabel}
            </label>
            <div className="flex gap-2">
              <Button
                variant={theme === "light" ? "primary" : "secondary"}
                size="sm"
                onClick={() => theme === "dark" && toggleTheme()}
              >
                <Sun className="w-3.5 h-3.5" />
                {dict.settings.light}
              </Button>
              <Button
                variant={theme === "dark" ? "primary" : "secondary"}
                size="sm"
                onClick={() => theme === "light" && toggleTheme()}
              >
                <Moon className="w-3.5 h-3.5" />
                {dict.settings.dark}
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-[var(--text-secondary)] block">
              {dict.settings.langLabel}
            </label>
            <div className="flex gap-2">
              <Button
                variant={locale === "id" ? "primary" : "secondary"}
                size="sm"
                onClick={() => setLocale("id")}
              >
                <Globe className="w-3.5 h-3.5" />
                Bahasa Indonesia
              </Button>
              <Button
                variant={locale === "en" ? "primary" : "secondary"}
                size="sm"
                onClick={() => setLocale("en")}
              >
                <Globe className="w-3.5 h-3.5" />
                English
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Supabase & Vercel Status */}
      <div className="sohegi-card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Cloud className="w-4 h-4 text-[var(--accent-primary)]" />
          <h2 className="text-sm font-bold text-[var(--text-primary)]">
            {dict.settings.supabaseCard}
          </h2>
        </div>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          {isLiveSupabase ? dict.settings.supabaseLive : dict.settings.supabaseDemo}
        </p>
        <div className="rounded-xl bg-[var(--bg-subtle)] p-3 text-[11px] font-mono text-[var(--text-secondary)] space-y-1">
          <div>1. supabase/migrations/0001_sohegi_schema.sql</div>
          <div>2. NEXT_PUBLIC_SUPABASE_URL &amp; NEXT_PUBLIC_SUPABASE_ANON_KEY</div>
          <div>3. Deploy to Vercel (region: sin1 Singapore)</div>
        </div>
        <div className="flex justify-end pt-1">
          <Button variant="danger" size="sm" onClick={() => setResetOpen(true)}>
            <RefreshCw className="w-3.5 h-3.5" />
            {dict.actions.resetDemo}
          </Button>
        </div>
      </div>

      <ConfirmModal
        open={resetOpen}
        title={dict.settings.resetConfirmTitle}
        description={dict.settings.resetConfirmDesc}
        confirmLabel={dict.actions.resetDemo}
        cancelLabel={dict.actions.cancel}
        onConfirm={resetDemoData}
        onClose={() => setResetOpen(false)}
      />
    </div>
  );
}
