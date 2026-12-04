import type { ReactNode } from "react";

type BadgeProps = {
  children: ReactNode;
  variant?: "neutral" | "brand" | "success" | "warning";
};

export function Badge({ children, variant = "neutral" }: BadgeProps) {
  const variants = {
    neutral: "border-line bg-surface-soft text-muted",
    brand: "border-brand/40 bg-brand-soft text-brand",
    success: "border-success/40 bg-success-soft text-success",
    warning: "border-warning/40 bg-warning-soft text-warning",
  };

  return (
    <span
      className={`inline-flex w-fit items-center rounded-[var(--radius-control)] border px-2.5 py-1 text-xs font-semibold leading-5 ${variants[variant]}`}
    >
      {children}
    </span>
  );
}
