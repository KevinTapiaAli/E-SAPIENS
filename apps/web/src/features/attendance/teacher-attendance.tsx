import Link from "next/link";
import type { TeacherAttendanceSession } from "@esapiens/contracts";
import { readPrivateApi } from "@/features/auth/server";
import { isResourceId } from "@/features/classroom/server";
import { PortalHeading, PortalUnavailable } from "@/features/portal/portal-ui";
import { isAcademicCourses } from "@/features/portal/server";
import { Icon } from "@/shared/ui/icon";
import { StatePanel } from "@/shared/ui/state-panel";
import { AttendanceRosterForm } from "./attendance-roster-form";
import { attendanceAlertThreshold } from "./attendance-ui";
import {
  isTeacherAttendanceDetail,
  isTeacherAttendanceSessions,
} from "./server";

const statusLabels: Record<string, string> = {
  programada: "Programada",
  en_curso: "En curso",
  finalizada: "Finalizada",
  cancelada: "Cancelada",
};

const percentText = (session: TeacherAttendanceSession) =>
  session.percent === null
    ? "—"
    : `${session.percent.toLocaleString("es-BO")} %`;

function SessionStatus({ session }: { session: TeacherAttendanceSession }) {
  if (session.pendingRegistration)
    return (
      <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] bg-warning-soft px-2 py-1 text-xs font-semibold text-warning">
        <Icon name="clock" className="h-4 w-4 shrink-0" />
        Pendiente de registrar
      </span>
    );
  return (
    <span className="text-xs font-semibold text-muted">
      {statusLabels[session.status] ?? session.status}
    </span>
  );
}

/** Teacher view: sessions per assigned course and the roster of one session. */
export async function TeacherAttendanceView({
  role,
  selected,
  sessionId,
  timeZone,
}: {
  role: "docente";
  selected?: string;
  sessionId?: string;
  timeZone: string;
}) {
  const heading = (
    <PortalHeading
      eyebrow="Consultas y seguimiento"
      title="Asistencia"
      description="Registra la asistencia de cada clase y revisa el porcentaje por sesión."
    />
  );
  const courses = await readPrivateApi(
    `academic/courses?q=&role=${role}`,
    isAcademicCourses,
  );
  if (!courses.data)
    return (
      <>
        {heading}
        <PortalUnavailable />
      </>
    );
  if (!courses.data.items.length)
    return (
      <>
        {heading}
        <StatePanel
          type="empty"
          title="No tienes materias asignadas"
          description="Cuando te asignen una materia, aquí podrás registrar su asistencia."
        />
      </>
    );
  const course =
    courses.data.items.find((c) => c.id === selected) ?? courses.data.items[0];
  const base = `academic/teaching/${course.id}/attendance/sessions`;
  const [sessions, detail] = await Promise.all([
    readPrivateApi(`${base}?role=${role}`, isTeacherAttendanceSessions),
    sessionId && isResourceId(sessionId)
      ? readPrivateApi(
          `${base}/${sessionId}?role=${role}`,
          isTeacherAttendanceDetail,
        )
      : Promise.resolve(null),
  ]);
  const day = new Intl.DateTimeFormat("es-BO", {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const time = new Intl.DateTimeFormat("es-BO", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const hours = (s: TeacherAttendanceSession) =>
    `${time.format(new Date(s.startsAt))}–${time.format(new Date(s.endsAt))}`;
  return (
    <>
      {heading}
      <nav aria-label="Materias">
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {courses.data.items.map((c) => {
            const active = c.id === course.id;
            return (
              <li key={c.id}>
                <Link
                  href={`?materia=${c.id}`}
                  aria-current={active ? "page" : undefined}
                  data-tone="academic"
                  className={`ui-card interactive-card block h-full p-4 ${active ? "outline outline-2 outline-offset-2 outline-[var(--brand)]" : ""}`}
                >
                  <span className="block text-sm font-semibold text-ink">
                    {c.title}
                  </span>
                  <span className="mt-1 block text-xs text-muted">
                    {c.category}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <section
        aria-labelledby="sesiones-asistencia"
        data-tone="academic"
        className="ui-card mt-6 p-4 sm:p-6"
      >
        <h2 id="sesiones-asistencia" className="text-lg font-bold text-ink">
          Clases de {course.title}
        </h2>
        {!sessions.data ? (
          <PortalUnavailable />
        ) : !sessions.data.length ? (
          <p className="mt-4 rounded-[var(--radius-control)] bg-surface-soft p-4 text-sm text-muted">
            Esta materia todavía no tiene clases programadas.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="stack-table w-full min-w-[44rem] border-collapse text-left text-sm">
              <caption className="sr-only">
                Clases y asistencia de {course.title}
              </caption>
              <thead className="text-xs">
                <tr>
                  {[
                    "Fecha",
                    "Horario",
                    "Clase",
                    "Registrados",
                    "Asistencia",
                    "Estado",
                    "Acción",
                  ].map((label) => (
                    <th key={label} scope="col" className="px-3 py-3">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sessions.data.map((s) => {
                  const low =
                    s.percent !== null && s.percent < attendanceAlertThreshold;
                  return (
                    <tr
                      key={s.id}
                      className="border-b border-line"
                      aria-current={s.id === sessionId ? "true" : undefined}
                    >
                      <td data-label="Fecha" className="px-3 py-3">
                        {day.format(new Date(s.startsAt))}
                      </td>
                      <td data-label="Horario" className="px-3 py-3">
                        {hours(s)}
                      </td>
                      <th
                        data-label="Clase"
                        scope="row"
                        className="px-3 py-3 font-medium text-ink"
                      >
                        {s.title}
                      </th>
                      <td data-label="Registrados" className="px-3 py-3">
                        {s.recorded}/{s.enrolled}
                      </td>
                      <td
                        data-label="Asistencia"
                        className={`px-3 py-3 font-semibold ${low ? "text-warning" : "text-ink"}`}
                      >
                        {percentText(s)}
                        {low ? " · Baja" : ""}
                      </td>
                      <td data-label="Estado" className="px-3 py-3">
                        <SessionStatus session={s} />
                      </td>
                      <td data-label="Acción" className="px-3 py-3">
                        <Link
                          href={`?materia=${course.id}&sesion=${s.id}#registro-asistencia`}
                          className="text-link inline-flex min-h-11 items-center"
                        >
                          {s.editable
                            ? s.recorded
                              ? "Editar"
                              : "Registrar"
                            : "Ver"}
                          <span className="sr-only"> {s.title}</span>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {detail && (
        <section
          id="registro-asistencia"
          aria-labelledby="registro-titulo"
          data-tone="academic"
          className="ui-card mt-6 scroll-mt-24 p-4 sm:p-6"
        >
          {!detail.data ? (
            <PortalUnavailable />
          ) : (
            <>
              <h2 id="registro-titulo" className="text-lg font-bold text-ink">
                {detail.data.session.title}
              </h2>
              <p className="mt-1 text-sm text-muted">
                {day.format(new Date(detail.data.session.startsAt))} ·{" "}
                {hours(detail.data.session)} · Registrados{" "}
                {detail.data.session.recorded}/{detail.data.session.enrolled} ·
                Asistencia {percentText(detail.data.session)}
              </p>
              <AttendanceRosterForm
                key={detail.data.session.id}
                path={`teaching/${course.id}/attendance/sessions/${detail.data.session.id}?role=${role}`}
                detail={detail.data}
              />
            </>
          )}
        </section>
      )}
    </>
  );
}
