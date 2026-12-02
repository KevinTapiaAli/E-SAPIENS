import type { ReactNode } from "react";
import { Icon } from "./icon";

type StatePanelProps = {
  type?: "empty" | "error" | "loading";
  title: string;
  description: string;
  action?: ReactNode;
  as?: "h1" | "h2" | "h3";
  compact?: boolean;
};
export function StatePanel({
  type = "empty",
  title,
  description,
  action,
  as: Heading = "h2",
  compact = false,
}: StatePanelProps) {
  const styles = {
    empty: "bg-surface border-line",
    error: "bg-danger-soft border-danger",
    loading: "bg-surface border-line",
  };
  return (
    <div
      role={
        type === "error" ? "alert" : type === "loading" ? "status" : undefined
      }
      aria-live={type === "loading" ? "polite" : undefined}
      className={`rounded-2xl border ${compact ? "px-4 py-5" : "px-6 py-10 text-center"} ${styles[type]}`}
    >
      <span
        className={`flex items-center justify-center rounded-full ${compact ? "h-9 w-9" : "mx-auto h-12 w-12"} ${type === "error" ? "bg-surface text-danger" : "bg-brand-soft text-brand"}`}
      >
        <Icon
          name={
            type === "empty" ? "search" : type === "loading" ? "clock" : "info"
          }
          className="h-6 w-6"
        />
      </span>
      <Heading
        className={`${compact ? "mt-3 text-base" : "mt-5 text-xl"} font-semibold text-ink`}
      >
        {title}
      </Heading>
      <p
        className={
          compact
            ? "mt-2 text-sm leading-6 text-muted"
            : "mx-auto mt-3 max-w-md leading-7 text-muted"
        }
      >
        {description}
      </p>
      {action && <div className={compact ? "mt-3" : "mt-6"}>{action}</div>}
    </div>
  );
}
