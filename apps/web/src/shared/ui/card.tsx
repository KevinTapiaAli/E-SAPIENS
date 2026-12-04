import type { ReactNode } from "react";

/** Top stripe color: blue academic, green progress, orange pending/alerts. */
export type CardTone = "academic" | "progress" | "alert";

type CardProps = {
  children: ReactNode;
  interactive?: boolean;
  tone?: CardTone;
  className?: string;
};

export function Card({
  children,
  interactive = false,
  tone = "academic",
  className = "",
}: CardProps) {
  return (
    <div
      data-tone={tone}
      className={[
        "ui-card p-6",
        interactive ? "interactive-card" : "",
        className,
      ].join(" ")}
    >
      {children}
    </div>
  );
}
