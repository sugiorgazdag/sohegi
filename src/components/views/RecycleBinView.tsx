"use client";

import React, { useMemo, useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { ConfirmModal } from "@/components/modals/ConfirmModal";
import { Button, EmptyState, PriorityBadge } from "@/components/ui/Primitives";
import { getRecycleBinTransactions } from "@/lib/analytics";
import {
  formatDateLabel,
  formatIDR,
  getDaysUntilRecyclePurge,
} from "@/lib/format";
import type { Transaction } from "@/types/sohegi";

export function RecycleBinView() {
  const {
    state,
    locale,
    dict,
    isAdmin,
    restoreTransaction,
    hardDeleteTransaction,
  } = useApp();

  const [hardDeleteTarget, setHardDeleteTarget] = useState<Transaction | null>(null);
  const items = useMemo(
    () => getRecycleBinTransactions(state.transactions),
    [state.transactions]
  );

  return (
    <div className="space-y-5 animate-fade-up">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
          {dict.bin.title}
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-0.5">
          {dict.bin.subtitle}
        </p>
      </div>

      {!isAdmin && (
        <div className="px-4 py-3 rounded-xl bg-[var(--pastel-warning-bg)] text-[var(--pastel-warning)] text-xs font-medium">
          {dict.roles.adminOnlyNote}
        </div>
      )}

      <div className="sohegi-card overflow-hidden">
        {items.length === 0 ? (
          <EmptyState
            icon={<Trash2 className="w-5 h-5" />}
            title={dict.bin.emptyTitle}
            description={dict.bin.emptyDesc}
          />
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {items.map((item) => {
              const daysLeft = getDaysUntilRecyclePurge(
                item.deletedAt,
                state.household.retentionDays || 30
              );
              return (
                <div
                  key={item.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-[var(--text-primary)]">
                        {item.merchant}
                      </p>
                      <PriorityBadge
                        priority={item.priority}
                        label={dict.priorities[item.priority]}
                      />
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--pastel-warning-bg)] text-[var(--pastel-warning)]">
                        {daysLeft} {dict.bin.daysRemaining}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      {formatDateLabel(item.date, locale)} · {formatIDR(item.amount)} ·{" "}
                      {dict.bin.deletedBy}: {item.deletedByName || "-"}
                    </p>
                  </div>

                  {isAdmin && (
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="soft"
                        onClick={() => restoreTransaction(item.id)}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        {dict.actions.restore}
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => setHardDeleteTarget(item)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {dict.actions.hardDelete}
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(hardDeleteTarget)}
        title={dict.bin.hardDeleteConfirmTitle}
        description={dict.bin.hardDeleteConfirmDesc}
        confirmLabel={dict.actions.hardDelete}
        cancelLabel={dict.actions.cancel}
        onConfirm={() => {
          if (hardDeleteTarget) hardDeleteTransaction(hardDeleteTarget.id);
        }}
        onClose={() => setHardDeleteTarget(null)}
      />
    </div>
  );
}
