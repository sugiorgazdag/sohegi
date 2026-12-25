"use client";

import React, { useMemo, useState } from "react";
import { ArrowLeftRight, Pencil, Plus } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { Button, Modal, WalletTypeIcon } from "@/components/ui/Primitives";
import { computeWalletSummaries, getActiveTransactions } from "@/lib/analytics";
import { formatDateLabel, formatIDR, parseNumericInput } from "@/lib/format";
import type { Wallet, WalletType } from "@/types/sohegi";

const WALLET_COLORS = ["#5C82A6", "#5B8A8A", "#4E9A74", "#C78A52", "#74809E", "#CF6F68"];

export function WalletsView() {
  const {
    state,
    locale,
    dict,
    isAdmin,
    saveWallet,
    openNewTransactionModal,
  } = useApp();

  const summaries = useMemo(
    () => computeWalletSummaries(state.wallets, state.transactions),
    [state.wallets, state.transactions]
  );

  const [selectedWalletId, setSelectedWalletId] = useState<string>(state.wallets[0]?.id || "");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<Wallet | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<WalletType>("bank");
  const [openingRaw, setOpeningRaw] = useState("");
  const [color, setColor] = useState(WALLET_COLORS[0]);

  const totalAll = summaries
    .filter((s) => s.wallet.isActive)
    .reduce((acc, s) => acc + s.currentBalance, 0);

  const walletLedger = useMemo(() => {
    return getActiveTransactions(state.transactions)
      .filter(
        (t) =>
          t.walletId === selectedWalletId ||
          t.transferToWalletId === selectedWalletId
      )
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 12);
  }, [state.transactions, selectedWalletId]);

  const openForm = (w?: Wallet) => {
    if (w) {
      setEditingWallet(w);
      setName(w.name);
      setType(w.type);
      setOpeningRaw(String(w.openingBalance));
      setColor(w.color);
    } else {
      setEditingWallet(null);
      setName("");
      setType("bank");
      setOpeningRaw("");
      setColor(WALLET_COLORS[0]);
    }
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    saveWallet({
      id: editingWallet?.id,
      name: name.trim(),
      type,
      openingBalance: parseNumericInput(openingRaw),
      color,
      isActive: editingWallet ? editingWallet.isActive : true,
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            {dict.wallets.title}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            {dict.wallets.subtitle}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => openNewTransactionModal("transfer")}>
            <ArrowLeftRight className="w-4 h-4" />
            {dict.actions.transfer}
          </Button>
          {isAdmin && (
            <Button onClick={() => openForm()}>
              <Plus className="w-4 h-4" />
              {dict.actions.addWallet}
            </Button>
          )}
        </div>
      </div>

      {/* Consolidated Total */}
      <div className="sohegi-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            {dict.dashboard.totalBalance} ({summaries.length} {dict.wallets.title})
          </p>
          <p className="text-3xl font-bold tracking-tight text-[var(--text-primary)] tabular-nums mt-1">
            {formatIDR(totalAll)}
          </p>
        </div>
        <p className="text-xs text-[var(--text-muted)] max-w-xs">
          {dict.dashboard.allWalletsNote}
        </p>
      </div>

      {/* Wallet Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {summaries.map((item) => {
          const isSelected = item.wallet.id === selectedWalletId;
          return (
            <div
              key={item.wallet.id}
              onClick={() => setSelectedWalletId(item.wallet.id)}
              className={`sohegi-card sohegi-card-interactive p-5 space-y-4 cursor-pointer ${
                isSelected ? "ring-2 ring-[var(--accent-primary)]" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: item.wallet.color }}
                  >
                    <WalletTypeIcon type={item.wallet.type} className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[var(--text-primary)]">
                      {item.wallet.name}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {dict.walletTypes[item.wallet.type]}
                    </p>
                  </div>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openForm(item.wallet);
                    }}
                    className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {dict.wallets.currentBalance}
                </p>
                <p className="text-xl font-bold tabular-nums text-[var(--text-primary)]">
                  {formatIDR(item.currentBalance)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-[var(--border-subtle)] text-xs tabular-nums">
                <div>
                  <span className="text-[var(--text-muted)] block text-[11px]">
                    {dict.wallets.inflow}
                  </span>
                  <span className="font-semibold text-[var(--pastel-income)]">
                    +{formatIDR(item.inflow)}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)] block text-[11px]">
                    {dict.wallets.outflow}
                  </span>
                  <span className="font-semibold text-[var(--pastel-expense)]">
                    -{formatIDR(item.outflow)}
                  </span>
                </div>
              </div>
              {item.pendingDebt > 0 && (
                <p className="text-[11px] font-semibold text-[var(--pastel-warning)] tabular-nums">
                  {dict.wallets.debtPending}: {formatIDR(item.pendingDebt)}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Selected Wallet Ledger */}
      <div className="sohegi-card overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <h2 className="text-sm font-bold text-[var(--text-primary)]">
            {dict.wallets.ledgerTitle}:{" "}
            <span className="text-[var(--accent-primary)]">
              {state.wallets.find((w) => w.id === selectedWalletId)?.name}
            </span>
          </h2>
        </div>
        <div className="divide-y divide-[var(--border-subtle)]">
          {walletLedger.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-8 text-center">
              {dict.transactions.emptyTitle}
            </p>
          ) : (
            walletLedger.map((t) => {
              const isIncoming =
                (t.type === "income" && t.walletId === selectedWalletId) ||
                (t.type === "transfer" && t.transferToWalletId === selectedWalletId);
              return (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-3 px-5 py-3 text-sm"
                >
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">{t.merchant}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {formatDateLabel(t.date, locale)} · {dict.types[t.type]} ·{" "}
                      {dict.status[t.paymentStatus]}
                    </p>
                  </div>
                  <span
                    className="font-bold tabular-nums"
                    style={{
                      color:
                        t.paymentStatus === "debt"
                          ? "var(--pastel-warning)"
                          : isIncoming
                            ? "var(--pastel-income)"
                            : "var(--pastel-expense)",
                    }}
                  >
                    {isIncoming ? "+" : "-"}
                    {formatIDR(t.amount)}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Wallet Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingWallet ? `${dict.actions.edit} ${dict.transactions.wallet}` : dict.actions.addWallet}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
              Nama Dompet / Rekening *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="sohegi-input"
              placeholder="Contoh: Bank Jago Keluarga"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Jenis
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as WalletType)}
                className="sohegi-input"
              >
                {(["bank", "cash", "ewallet", "savings", "credit"] as WalletType[]).map((wt) => (
                  <option key={wt} value={wt}>
                    {dict.walletTypes[wt]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                {dict.wallets.openingBalance}
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={
                  parseNumericInput(openingRaw) > 0
                    ? parseNumericInput(openingRaw).toLocaleString("id-ID")
                    : ""
                }
                onChange={(e) => setOpeningRaw(e.target.value)}
                className="sohegi-input tabular-nums font-semibold"
                placeholder="0"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              {dict.budgets.catColor}
            </label>
            <div className="flex flex-wrap gap-2">
              {WALLET_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-7 h-7 rounded-full cursor-pointer ${
                    color === c ? "ring-2 ring-offset-2 ring-[var(--text-primary)]" : ""
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              {dict.actions.cancel}
            </Button>
            <Button type="submit">{dict.actions.save}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
