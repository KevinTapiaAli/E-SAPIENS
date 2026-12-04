import type { TeacherAttendanceSession } from "@esapiens/contracts";
import { readPrivateApi } from "@/features/auth/server";
import { isAcademicCourses } from "@/features/portal/server";
import { ActionLink } from "@/shared/ui/action-link";
import { DashboardPanel } from "@/shared/ui/dashboard-panel";
import { Icon } from "@/shared/ui/icon";
import { isTeacherAttendanceSessions } from "./server";

/** Dashboard card: attendance of the teacher's most recent finished class. */
export async function TeacherAttendanceCard({ base }: { base: string }) {
  const courses = await readPrivateApi(
    "academic/courses?q=&role=docente",
    isAcademicCourses,
  );
  const items = courses.data?.items.slice(0, 8) ?? [];
  const lists = await Promise.all(
    items.map(async (course) => ({
      course,
      sessions: (
        await readPrivateApi(
          `academic/teaching/${course.id}/attendance/sessions?role=docente`,
          isTeacherAttendanceSessions,
        )
      ).data,
    })),
  );
  let last:
    | { course: (typeof items)[number]; session: TeacherAttendanceSession }
    | undefined;
  for (const { course, sessions } of lists)
    for (const session of sessions ?? [])
      if (
        session.status === "finalizada" &&
        (!last || session.startsAt > last.session.startsAt)
      )
        last = { course, session };
  const attended = last ? last.session.present + last.session.late : 0;
  return (
    <DashboardPanel
      id="teacher-attendance"
      title="Asistencia de la última clase"
      tone={last?.session.pendingRegistration ? "alert" : "progress"}
      icon="check"
    >
      {!courses.data ? (
        <p className="mt-3 text-sm text-muted">
          No pudimos consultar la asistencia.
        </p>
      ) : !last ? (
        <p className="mt-3 text-sm text-muted">
          Todavía no tienes clases finalizadas.
        </p>
      ) : last.session.pendingRegistration ? (
        <p className="mt-3 text-sm text-ink">
          <strong>Pendiente de registrar:</strong> {last.session.title} ·{" "}
          {last.course.title}
        </p>
      ) : (
        <>
          <p className="mt-3 text-3xl font-bold tabular-nums">
            {attended}/{last.session.enrolled}{" "}
            <span className="text-lg">
              (
              {last.session.percent === null
                ? "—"
                : `${last.session.percent.toLocaleString("es-BO")} %`}
              )
            </span>
          </p>
          <p className="mt-1 text-sm text-muted">
            {last.session.title} · {last.course.title}
          </p>
        </>
      )}
      <div className="mt-3">
        <ActionLink
          href={`${base}/asistencia${last ? `?materia=${last.course.id}&sesion=${last.session.id}#registro-asistencia` : ""}`}
          variant="secondary"
        >
          {last?.session.pendingRegistration
            ? "Registrar asistencia"
            : "Ver asistencia"}{" "}
          <Icon name="arrow" />
        </ActionLink>
      </div>
    </DashboardPanel>
  );
}
