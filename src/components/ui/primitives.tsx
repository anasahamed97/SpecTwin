import React from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "destructive" | "accent";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-[var(--ink)] text-white hover:bg-[var(--accent-hover)] border border-transparent shadow-sm disabled:bg-[#E3E7F2] disabled:text-[#5B627F] disabled:shadow-none",
  accent:
    "bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] border border-transparent shadow-sm disabled:bg-[#E3E7F2] disabled:text-[#5B627F]",
  secondary:
    "border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--ink)] hover:border-[var(--accent-border)] hover:bg-[var(--bg-soft)] disabled:opacity-50",
  ghost:
    "border border-transparent bg-transparent text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--ink)] disabled:opacity-50",
  destructive:
    "border border-[var(--missing-border)] bg-[var(--missing-tint)] text-[var(--missing-text)] hover:bg-red-100 disabled:opacity-50",
};

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: "sm" | "md" | "lg";
}

export function Button({
  variant = "secondary",
  size = "md",
  className = "",
  ...props
}: ButtonProps) {
  const sizeClass =
    size === "sm"
      ? "min-h-[38px] sm:min-h-[34px] px-3.5 py-1.5 text-xs"
      : size === "lg"
      ? "min-h-[48px] px-6 py-3 text-sm font-semibold"
      : "min-h-[44px] sm:min-h-[40px] px-4 py-2 text-sm";

  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-[var(--radius-control)] font-medium transition-all duration-150 disabled:cursor-not-allowed ${sizeClass} ${BUTTON_VARIANTS[variant]} ${className}`}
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
  | "accent"
  | "edited"
  | "dashed-warning";

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral:
    "border-[var(--border-default)] bg-[var(--bg-soft)] text-[var(--text-secondary)]",
  confirmed:
    "border-[var(--confirmed-border)] bg-[var(--confirmed-tint)] text-[var(--confirmed-text)]",
  unclear:
    "border-[var(--unclear-border)] bg-[var(--unclear-tint)] text-[var(--unclear-text)]",
  missing:
    "border-[var(--missing-border)] bg-[var(--missing-tint)] text-[var(--missing-text)]",
  info: "border-[var(--sky-border)] bg-[var(--sky-tint)] text-[var(--sky-text)]",
  accent:
    "border-[var(--accent-border)] bg-[var(--accent-tint)] text-[var(--accent-hover)]",
  edited: "border-purple-200 bg-purple-50 text-purple-800",
  "dashed-warning":
    "border-dashed border-[var(--unclear-border)] bg-[var(--unclear-tint)] text-[var(--unclear-text)]",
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
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold leading-4 ${BADGE_TONES[tone]} ${className}`}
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
        <h3 className="text-base font-semibold tracking-tight text-[var(--ink)]">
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

export function EmptyState({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="rounded-[var(--radius-card)] border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-10 text-center">
      <p className="text-sm font-semibold text-[var(--ink)]">{title}</p>
      {description && (
        <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
          {description}
        </p>
      )}
    </div>
  );
}
