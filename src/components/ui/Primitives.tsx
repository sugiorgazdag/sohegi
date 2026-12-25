"use client";

import React from "react";
import {
  Briefcase,
  Car,
  CreditCard,
  GraduationCap,
  HeartPulse,
  Home,
  Landmark,
  Package,
  PiggyBank,
  ShoppingBasket,
  Smartphone,
  Sparkles,
  Tag,
  TrendingUp,
  Utensils,
  Wallet as WalletIcon,
  X,
  Zap,
} from "lucide-react";
import type { NeedPriority, PaymentStatus, WalletType } from "@/types/sohegi";

export function BrandLogo({ size = 34 }: { size?: number }) {
  return (
    <img
      src="/icons/sohegi-icon.png"
      alt="SOHEGI"
      width={size}
      height={size}
      className="rounded-xl shrink-0 object-cover shadow-xs"
    />
  );
}

export function CategoryIcon({
  name,
  className = "w-4 h-4",
}: {
  name?: string;
  className?: string;
}) {
  switch (name) {
    case "briefcase":
      return <Briefcase className={className} />;
    case "trending-up":
      return <TrendingUp className={className} />;
    case "shopping-basket":
      return <ShoppingBasket className={className} />;
    case "zap":
      return <Zap className={className} />;
    case "home":
      return <Home className={className} />;
    case "graduation-cap":
      return <GraduationCap className={className} />;
    case "heart-pulse":
      return <HeartPulse className={className} />;
    case "car":
      return <Car className={className} />;
    case "package":
      return <Package className={className} />;
    case "utensils":
      return <Utensils className={className} />;
    case "sparkles":
      return <Sparkles className={className} />;
    default:
      return <Tag className={className} />;
  }
}

export function WalletTypeIcon({
  type,
  className = "w-4 h-4",
}: {
  type: WalletType;
  className?: string;
}) {
  switch (type) {
    case "bank":
      return <Landmark className={className} />;
    case "ewallet":
      return <Smartphone className={className} />;
    case "savings":
      return <PiggyBank className={className} />;
    case "credit":
      return <CreditCard className={className} />;
    default:
      return <WalletIcon className={className} />;
  }
}

export function PriorityBadge({
  priority,
  label,
}: {
  priority: NeedPriority;
  label: string;
}) {
  const styles: Record<NeedPriority, { bg: string; color: string }> = {
    primer: { bg: "var(--pastel-primer-bg)", color: "var(--pastel-primer)" },
    sekunder: { bg: "var(--pastel-sekunder-bg)", color: "var(--pastel-sekunder)" },
    tersier: { bg: "var(--pastel-tersier-bg)", color: "var(--pastel-tersier)" },
  };
  const s = styles[priority];
  return (
    <span
      className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold tracking-tight whitespace-nowrap"
      style={{ backgroundColor: s.bg, color: s.color }}
    >
      {label}
    </span>
  );
}

export function StatusBadge({
  status,
  label,
}: {
  status: PaymentStatus;
  label: string;
}) {
  const isDebt = status === "debt";
  return (
    <span
      className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap"
      style={{
        backgroundColor: isDebt ? "var(--pastel-warning-bg)" : "var(--pastel-income-bg)",
        color: isDebt ? "var(--pastel-warning)" : "var(--pastel-income)",
      }}
    >
      {label}
    </span>
  );
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "soft";
  size?: "sm" | "md" | "lg";
}) {
  const sizes = {
    sm: "px-3 py-1.5 text-xs rounded-xl gap-1.5",
    md: "px-4 py-2.5 text-sm rounded-xl gap-2",
    lg: "px-5 py-3 text-sm rounded-xl gap-2",
  };
  const variants = {
    primary:
      "bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-primary-hover)] shadow-xs",
    secondary:
      "bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]",
    soft:
      "bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)] hover:opacity-90",
    ghost:
      "bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
    danger:
      "bg-[var(--pastel-expense-bg)] text-[var(--pastel-expense)] hover:opacity-90",
  };

  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center font-semibold transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.99] whitespace-nowrap ${sizes[size]} ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  maxWidth = "max-w-lg",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/40 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`animate-modal-in w-full ${maxWidth} max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]`}
        style={{ boxShadow: "var(--shadow-modal)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 px-5 py-4 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)]">
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">{title}</h2>
            {subtitle && (
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6">
      <div className="w-12 h-12 rounded-2xl bg-[var(--bg-subtle)] text-[var(--text-muted)] flex items-center justify-center mb-3">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
      {description && (
        <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-xs">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
