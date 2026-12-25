"use client";

import React, { useMemo, useState } from "react";
import { ArrowRight, History } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { EmptyState } from "@/components/ui/Primitives";
import { formatDateTimeLabel } from "@/lib/format";
import type { AuditAction } from "@/types/sohegi";

const ACTION_COLORS: Record<AuditAction, { bg: string; fg: string }> = {
  CREATE: { bg: "var(--pastel-income-bg)", fg: "var(--pastel-income)" },
  UPDATE: { bg: "var(--pastel-primer-bg)", fg: "var(--pastel-primer)" },
  SOFT_DELETE: { bg: "var(--pastel-warning-bg)", fg: "var(--pastel-warning)" },
  RESTORE: { bg: "var(--accent-primary-soft)", fg: "var(--accent-primary-text)" },
  HARD_DELETE: { bg: "var(--pastel-expense-bg)", fg: "var(--pastel-expense)" },
  SETTLE_DEBT: { bg: "var(--pastel-income-bg)", fg: "var(--pastel-income)" },
  GENERATE_RECURRING: { bg: "var(--pastel-sekunder-bg)", fg: "var(--pastel-sekunder)" },
};

export function AuditLogView() {
  const { state, locale, dict } = useApp();
  const [actionFilter, setActionFilter] = useState<"all" | AuditAction>("all");
  const [actorFilter, setActorFilter] = useState("all");

  const filtered = useMemo(() => {
    return state.auditLogs
      .filter((l) => actionFilter === "all" || l.action === actionFilter)
      .filter((l) => actorFilter === "all" || l.actorId === actorFilter);
  }, [state.auditLogs, actionFilter, actorFilter]);

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            {dict.audit.title}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            {dict.audit.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value as "all" | AuditAction)}
            className="sohegi-input text-xs py-2 w-auto"
          >
            <option value="all">{dict.audit.allActions}</option>
            {(Object.keys(ACTION_COLORS) as AuditAction[]).map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <select
            value={actorFilter}
            onChange={(e) => setActorFilter(e.target.value)}
            className="sohegi-input text-xs py-2 w-auto"
          >
            <option value="all">{dict.audit.allActors}</option>
            {state.members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="sohegi-card overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<History className="w-5 h-5" />}
            title={dict.audit.emptyTitle}
          />
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {filtered.map((log) => {
              const badge = ACTION_COLORS[log.action];
              return (
                <div key={log.id} className="p-4 sm:px-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="px-2 py-0.5 rounded-full text-[11px] font-bold"
                        style={{ backgroundColor: badge.bg, color: badge.fg }}
                      >
                        {log.action}
                      </span>
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        {log.actorName} ({dict.roles[log.actorRole]})
                      </span>
                    </div>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {formatDateTimeLabel(log.createdAt, locale)}
                    </span>
                  </div>

                  <p className="text-sm text-[var(--text-primary)]">{log.summary}</p>

                  {log.changes && log.changes.length > 0 && (
                    <div className="rounded-xl bg-[var(--bg-subtle)]/70 p-3 space-y-1.5 text-xs">
                      {log.changes.map((ch, idx) => (
                        <div key={idx} className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[var(--text-secondary)]">
                            {ch.field}:
                          </span>
                          <span className="line-through text-[var(--pastel-expense)]">
                            {ch.before}
                          </span>
                          <ArrowRight className="w-3 h-3 text-[var(--text-muted)]" />
                          <span className="font-semibold text-[var(--pastel-income)]">
                            {ch.after}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
