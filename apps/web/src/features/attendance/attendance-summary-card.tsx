import Link from "next/link";
import type { StudentAttendance } from "@esapiens/contracts";
import { DashboardPanel } from "@/shared/ui/dashboard-panel";
import { Icon } from "@/shared/ui/icon";
import { attendanceAlertThreshold, formatPercent } from "./student-attendance";

/** Dashboard card: overall attendance and the subjects below the threshold. */
export function AttendanceSummaryCard({
  attendance,
  href,
}: {
  attendance?: StudentAttendance;
  href: string;
}) {
  const low =
    attendance?.courses.filter(
      (c) => c.percent !== null && c.percent < attendanceAlertThreshold,
    ) ?? [];
  return (
    <div className="lg:col-span-2">
      <DashboardPanel
        id="student-attendance"
        title="Mi asistencia"
        tone={low.length ? "alert" : "progress"}
        icon="check"
      >
        {!attendance ? (
          <p className="pt-4 text-sm text-muted">
            No pudimos cargar tu asistencia. Vuelve a intentarlo más tarde.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3 pt-4">
            <p>
              <span className="block text-3xl font-bold text-ink">
                {formatPercent(attendance.overall.percent)}
              </span>
              <span className="text-sm text-muted">
                Asistencia general en {attendance.overall.finished} clases
                finalizadas
              </span>
            </p>
            {low.length > 0 && (
              <p className="flex max-w-xl gap-2 rounded-[var(--radius-control)] border border-warning bg-warning-soft px-3 py-2 text-sm text-warning">
                <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Por debajo del {attendanceAlertThreshold} %:{" "}
                  {low.map((c) => c.course).join(", ")}.
                </span>
              </p>
            )}
          </div>
        )}
        <Link
          href={href}
          className="text-link mt-3 inline-flex min-h-11 items-center gap-2 text-sm"
        >
          Ver mi asistencia <Icon name="arrow" className="h-4 w-4" />
        </Link>
      </DashboardPanel>
    </div>
  );
}
