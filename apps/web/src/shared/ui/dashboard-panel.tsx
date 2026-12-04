import type { ReactNode } from "react";
import { Icon, type IconName } from "./icon";
import type { CardTone } from "./card";

export function DashboardPanel({
  id,
  title,
  icon,
  tone = "academic",
  children,
}: {
  id: string;
  title: string;
  icon: IconName;
  tone?: CardTone;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      data-tone={tone}
      className="ui-card min-w-0 px-4 pb-5 sm:px-6"
    >
      <div className="flex items-center gap-3 border-b border-line py-4 sm:py-5">
        <span className="tone-chip grid h-10 w-10 shrink-0 place-items-center rounded-xl">
          <Icon name={icon} />
        </span>
        <h2 id={id} className="text-lg font-bold text-ink">
          {title}
        </h2>
      </div>
      {children}
    </section>
  );
}
