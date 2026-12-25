"use client";

import React from "react";
import { Download } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { Button, Modal } from "@/components/ui/Primitives";
import { formatDateLabel, formatFileSize, formatIDR } from "@/lib/format";

export function ReceiptPreviewModal() {
  const { previewReceiptTx, closeReceiptPreview, locale, dict } = useApp();
  if (!previewReceiptTx || !previewReceiptTx.receipt) return null;

  const { receipt } = previewReceiptTx;
  const isPdf = receipt.type === "application/pdf";

  const handleDownload = () => {
    const a = document.createElement("a");
    a.href = receipt.dataUrl;
    a.download = receipt.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <Modal
      open={Boolean(previewReceiptTx)}
      onClose={closeReceiptPreview}
      title={dict.actions.viewReceipt}
      subtitle={`${previewReceiptTx.merchant} • ${formatDateLabel(previewReceiptTx.date, locale)} • ${formatIDR(previewReceiptTx.amount)}`}
      maxWidth="max-w-xl"
    >
      <div className="space-y-4">
        <div className="rounded-2xl overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex items-center justify-center min-h-[260px] max-h-[60vh]">
          {isPdf ? (
            <iframe
              src={receipt.dataUrl}
              title={receipt.name}
              className="w-full h-[55vh]"
            />
          ) : (
            <img
              src={receipt.dataUrl}
              alt={receipt.name}
              className="max-h-[58vh] w-auto object-contain"
            />
          )}
        </div>
        <div className="flex items-center justify-between gap-3">
          <div className="text-xs text-[var(--text-secondary)] truncate">
            {receipt.name} ({formatFileSize(receipt.size)})
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={handleDownload}>
              <Download className="w-3.5 h-3.5" />
              Download
            </Button>
            <Button variant="primary" size="sm" onClick={closeReceiptPreview}>
              {dict.actions.close}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
