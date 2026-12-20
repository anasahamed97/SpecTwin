import React from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "destructive";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-[var(--accent-hover)] text-white hover:bg-[var(--accent)] border border-transparent shadow-sm disabled:bg-slate-800 disabled:text-slate-500",
  secondary:
    "border border-[var(--border-default)] bg-[var(--bg-overlay)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-slate-800 disabled:opacity-50",
  ghost:
    "border border-transparent bg-transparent text-[var(--text-muted)] hover:bg-slate-800/70 hover:text-[var(--text-primary)] disabled:opacity-50",
  destructive:
    "border border-red-800/70 bg-red-950/50 text-red-200 hover:bg-red-900/60 disabled:opacity-50",
};

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: "sm" | "md";
}

export function Button({
  variant = "secondary",
  size = "md",
  className = "",
  ...props
}: ButtonProps) {
  const sizeClass =
    size === "sm"
      ? "min-h-[34px] px-3 py-1.5 text-xs"
      : "min-h-[40px] px-4 py-2 text-sm";

  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-[var(--radius-control)] font-medium transition-colors duration-150 disabled:cursor-not-allowed ${sizeClass} ${BUTTON_VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}

export type BadgeTone =
  | "neutral"
  | "confirmed"
  | "unclear"
  | "missing"
  | "info"
  | "edited"
  | "dashed-warning";

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral:
    "border-[var(--border-default)] bg-slate-800/80 text-[var(--text-secondary)]",
  confirmed:
    "border-[var(--confirmed-border)] bg-[var(--confirmed-bg)] text-[var(--confirmed)]",
  unclear:
    "border-[var(--unclear-border)] bg-[var(--unclear-bg)] text-[var(--unclear)]",
  missing:
    "border-[var(--missing-border)] bg-[var(--missing-bg)] text-[var(--missing)]",
  info: "border-[var(--info-border)] bg-[var(--info-bg)] text-[var(--info)]",
  edited: "border-purple-500/40 bg-purple-950/50 text-purple-200",
  "dashed-warning":
    "border-dashed border-[var(--unclear-border)] bg-[var(--unclear-bg)] text-[var(--unclear)]",
};

export function Badge({
  tone = "neutral",
  className = "",
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium leading-4 ${BADGE_TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function SectionHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h3 className="text-[15px] font-semibold tracking-tight text-[var(--text-primary)]">
          {title}
        </h3>
        {description && (
          <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-muted)]">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </div>
  );
}

export function StatTile({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: string | number;
  tone?: "neutral" | "confirmed" | "unclear" | "missing" | "info";
}) {
  const valueColors = {
    neutral: "text-[var(--text-primary)]",
    confirmed: "text-[var(--confirmed)]",
    unclear: "text-[var(--unclear)]",
    missing: "text-[var(--missing)]",
    info: "text-[var(--info)]",
  };

  return (
    <div className="rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3 py-2">
      <div className="text-[11px] font-medium text-[var(--text-muted)]">
        {label}
      </div>
      <div
        className={`mt-0.5 font-mono text-base font-semibold tabular-nums ${valueColors[tone]}`}
      >
        {value}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="rounded-[var(--radius-card)] border border-dashed border-[var(--border-default)] bg-[var(--bg-raised)]/60 px-6 py-8 text-center">
      <p className="text-sm font-medium text-[var(--text-secondary)]">
        {title}
      </p>
      {description && (
        <p className="mt-1 text-xs text-[var(--text-muted)]">{description}</p>
      )}
    </div>
  );
}
