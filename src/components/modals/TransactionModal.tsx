"use client";

import React, { useEffect, useState } from "react";
import { Paperclip, Trash2, Upload } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { Button, Modal } from "@/components/ui/Primitives";
import {
  formatFileSize,
  formatIDR,
  getCategoryDisplayName,
  getTodayISO,
  parseNumericInput,
} from "@/lib/format";
import type {
  NeedPriority,
  PaymentStatus,
  ReceiptAttachment,
  TransactionType,
} from "@/types/sohegi";

const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB

export function TransactionModal() {
  const {
    state,
    locale,
    dict,
    txModalOpen,
    txModalPresetType,
    txModalPresetWalletId,
    editingTx,
    closeTransactionModal,
    addTransaction,
    updateTransaction,
    pushToast,
  } = useApp();

  const [type, setType] = useState<TransactionType>("expense");
  const [amountRaw, setAmountRaw] = useState("");
  const [date, setDate] = useState("");
  const [walletId, setWalletId] = useState("");
  const [transferToWalletId, setTransferToWalletId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [priority, setPriority] = useState<NeedPriority>("primer");
  const [merchant, setMerchant] = useState("");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("paid");
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [receipt, setReceipt] = useState<ReceiptAttachment | undefined>();

  useEffect(() => {
    if (!txModalOpen) return;
    if (editingTx) {
      setType(editingTx.type);
      setAmountRaw(String(editingTx.amount));
      setDate(editingTx.date);
      setWalletId(editingTx.walletId);
      setTransferToWalletId(editingTx.transferToWalletId || "");
      setCategoryId(editingTx.categoryId || "");
      setPriority(editingTx.priority);
      setMerchant(editingTx.merchant);
      setPaymentStatus(editingTx.paymentStatus);
      setDueDate(editingTx.dueDate || "");
      setNotes(editingTx.notes || "");
      setReceipt(editingTx.receipt);
    } else {
      const defaultWallet = txModalPresetWalletId || state.wallets[0]?.id || "";
      const secondWallet = state.wallets.find((w) => w.id !== defaultWallet)?.id || "";
      const defaultCat = state.categories.find(
        (c) => c.type === (txModalPresetType === "income" ? "income" : "expense") && c.isActive
      );
      setType(txModalPresetType);
      setAmountRaw("");
      setDate(getTodayISO());
      setWalletId(defaultWallet);
      setTransferToWalletId(secondWallet);
      setCategoryId(defaultCat?.id || "");
      setPriority(defaultCat?.priority || "primer");
      setMerchant("");
      setPaymentStatus("paid");
      setDueDate("");
      setNotes("");
      setReceipt(undefined);
    }
  }, [txModalOpen, editingTx, txModalPresetType, txModalPresetWalletId, state.wallets, state.categories]);

  const filteredCategories = state.categories.filter(
    (c) => c.type === (type === "income" ? "income" : "expense") && c.isActive
  );

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    if (nextType !== "transfer") {
      const firstCat = state.categories.find((c) => c.type === nextType && c.isActive);
      setCategoryId(firstCat?.id || "");
      if (firstCat) setPriority(firstCat.priority);
    } else {
      setPaymentStatus("paid");
    }
  };

  const handleCategoryChange = (id: string) => {
    setCategoryId(id);
    const cat = state.categories.find((c) => c.id === id);
    if (cat) setPriority(cat.priority);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      pushToast(dict.toast.fileTooLarge, "error");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setReceipt({
          name: file.name,
          type: file.type,
          size: file.size,
          dataUrl: reader.result,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseNumericInput(amountRaw);
    if (amount <= 0) {
      pushToast(dict.toast.invalidAmount, "error");
      return;
    }
    if (type === "transfer" && walletId === transferToWalletId) {
      pushToast(
        locale === "id"
          ? "Dompet asal dan tujuan tidak boleh sama."
          : "Source and destination wallets must differ.",
        "error"
      );
      return;
    }

    const payload = {
      type,
      priority: type === "transfer" ? "primer" : priority,
      amount,
      date,
      walletId,
      transferToWalletId: type === "transfer" ? transferToWalletId : undefined,
      categoryId: type === "transfer" ? undefined : categoryId,
      merchant:
        merchant.trim() ||
        (type === "transfer"
          ? locale === "id"
            ? "Transfer Antar Dompet"
            : "Wallet Transfer"
          : locale === "id"
            ? "Tanpa Nama Toko"
            : "Unnamed Merchant"),
      paymentStatus: type === "transfer" ? "paid" : paymentStatus,
      dueDate: paymentStatus === "debt" && dueDate ? dueDate : undefined,
      notes: notes.trim() || undefined,
      receipt,
    };

    if (editingTx) {
      updateTransaction(editingTx.id, payload);
    } else {
      addTransaction(payload);
    }
    closeTransactionModal();
  };

  const numericPreview = parseNumericInput(amountRaw);

  return (
    <Modal
      open={txModalOpen}
      onClose={closeTransactionModal}
      title={
        editingTx
          ? `${dict.actions.edit} ${dict.nav.transactions}`
          : dict.actions.addTransaction
      }
      subtitle={dict.cycle.paydayCycle}
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Type Segmented Control */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[var(--bg-subtle)]">
          {(["expense", "income", "transfer"] as TransactionType[]).map((t) => {
            const active = type === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => handleTypeChange(t)}
                className={`py-2 px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  active
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {dict.types[t]}
              </button>
            );
          })}
        </div>

        {/* Amount & Date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              {dict.transactions.amount} *
            </label>
            <input
              type="text"
              inputMode="numeric"
              required
              placeholder="250000"
              value={numericPreview > 0 ? numericPreview.toLocaleString("id-ID") : ""}
              onChange={(e) => setAmountRaw(e.target.value)}
              className="sohegi-input font-bold tabular-nums text-base"
            />
            <span className="text-[11px] text-[var(--text-muted)] mt-1 block tabular-nums">
              {numericPreview > 0 ? formatIDR(numericPreview) : "IDR"}
            </span>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              {dict.transactions.date} *
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="sohegi-input"
            />
          </div>
        </div>

        {/* Merchant */}
        <div>
          <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
            {dict.transactions.merchant} *
          </label>
          <input
            type="text"
            required
            placeholder={
              type === "income"
                ? "Contoh: PT Nusantara / Usaha Katering"
                : type === "transfer"
                  ? "Contoh: Top-up GoPay Keluarga"
                  : "Contoh: Superindo / Pasar Pagi / PLN"
            }
            value={merchant}
            onChange={(e) => setMerchant(e.target.value)}
            className="sohegi-input"
          />
        </div>

        {/* Wallet(s) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              {dict.transactions.wallet} *
            </label>
            <select
              value={walletId}
              onChange={(e) => setWalletId(e.target.value)}
              className="sohegi-input"
            >
              {state.wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          {type === "transfer" ? (
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                {dict.transactions.toWallet} *
              </label>
              <select
                value={transferToWalletId}
                onChange={(e) => setTransferToWalletId(e.target.value)}
                className="sohegi-input"
              >
                {state.wallets
                  .filter((w) => w.id !== walletId)
                  .map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
              </select>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                {dict.transactions.category} *
              </label>
              <select
                value={categoryId}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="sohegi-input"
              >
                {filteredCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {getCategoryDisplayName(c, locale)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Classification (Primer / Sekunder / Tersier) & Status (Lunas / Hutang) */}
        {type !== "transfer" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                {dict.transactions.priority}
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(["primer", "sekunder", "tersier"] as NeedPriority[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`py-2 px-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      priority === p
                        ? "border-transparent shadow-xs"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                    }`}
                    style={
                      priority === p
                        ? {
                            backgroundColor: `var(--pastel-${p}-bg)`,
                            color: `var(--pastel-${p})`,
                          }
                        : undefined
                    }
                  >
                    {dict.priorities[p]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                {dict.transactions.status}
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(["paid", "debt"] as PaymentStatus[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setPaymentStatus(st)}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      paymentStatus === st
                        ? "border-transparent shadow-xs"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                    }`}
                    style={
                      paymentStatus === st
                        ? {
                            backgroundColor:
                              st === "paid"
                                ? "var(--pastel-income-bg)"
                                : "var(--pastel-warning-bg)",
                            color:
                              st === "paid"
                                ? "var(--pastel-income)"
                                : "var(--pastel-warning)",
                          }
                        : undefined
                    }
                  >
                    {dict.status[st]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Due Date if Debt */}
        {type !== "transfer" && paymentStatus === "debt" && (
          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              {dict.transactions.dueDate}
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="sohegi-input"
            />
          </div>
        )}

        {/* Notes */}
        <div>
          <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
            {dict.transactions.notes}
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={
              locale === "id"
                ? "Rincian barang atau catatan tambahan..."
                : "Item breakdown or optional note..."
            }
            className="sohegi-input resize-none"
          />
        </div>

        {/* Receipt Upload */}
        <div>
          <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
            {dict.transactions.receipt}
          </label>
          {receipt ? (
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)]">
              <div className="flex items-center gap-2.5 min-w-0">
                <Paperclip className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    {receipt.name}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {formatFileSize(receipt.size)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReceipt(undefined)}
                className="p-1.5 rounded-lg text-[var(--pastel-expense)] hover:bg-[var(--pastel-expense-bg)] cursor-pointer"
                aria-label="Remove receipt"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <label className="flex flex-col items-center justify-center gap-1.5 p-4 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)]/50 hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors text-center">
              <Upload className="w-4 h-4 text-[var(--accent-primary)]" />
              <span className="text-xs font-medium text-[var(--text-primary)]">
                {locale === "id" ? "Pilih foto atau PDF struk" : "Upload receipt photo or PDF"}
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">
                {dict.transactions.receiptHint}
              </span>
              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--border-subtle)]">
          <Button type="button" variant="secondary" onClick={closeTransactionModal}>
            {dict.actions.cancel}
          </Button>
          <Button type="submit" variant="primary">
            {dict.actions.save}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
