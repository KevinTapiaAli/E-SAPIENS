import type { AttendanceState } from "@esapiens/contracts";
import { Icon, type IconName } from "@/shared/ui/icon";

/** Below this percent the student sees an orange alert. */
export const attendanceAlertThreshold = 80;

export const attendanceStyles: Record<
  AttendanceState,
  { label: string; icon: IconName; text: string; soft: string; stroke: string }
> = {
  presente: {
    label: "Asistió",
    icon: "check",
    text: "text-success",
    soft: "bg-success-soft",
    stroke: "var(--progress-fill)",
  },
  tarde: {
    label: "Llegó tarde",
    icon: "clock",
    text: "text-warning",
    soft: "bg-warning-soft",
    stroke: "var(--warning)",
  },
  ausente: {
    label: "No asistió",
    icon: "close",
    text: "text-danger",
    soft: "bg-danger-soft",
    stroke: "var(--danger)",
  },
  justificado: {
    label: "Justificado",
    icon: "clipboard",
    text: "text-brand",
    soft: "bg-brand-soft",
    stroke: "var(--brand)",
  },
};

export function AttendanceStateLabel({ state }: { state: AttendanceState }) {
  const style = attendanceStyles[state];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[var(--radius-control)] px-2 py-1 text-xs font-semibold ${style.text} ${style.soft}`}
    >
      <Icon name={style.icon} className="h-4 w-4 shrink-0" />
      {style.label}
    </span>
  );
}
