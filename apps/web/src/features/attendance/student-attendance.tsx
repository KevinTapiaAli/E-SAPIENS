import Link from "next/link";
import type {
  AttendanceState,
  StudentAttendance,
  StudentAttendanceCourse,
} from "@esapiens/contracts";
import { readPrivateApi } from "@/features/auth/server";
import { PortalHeading, PortalUnavailable } from "@/features/portal/portal-ui";
import { Icon, type IconName } from "@/shared/ui/icon";
import { StatePanel } from "@/shared/ui/state-panel";
import { attendanceStates, isStudentAttendance } from "./server";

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

const counts = (
  c: StudentAttendanceCourse,
): Record<AttendanceState, number> => ({
  presente: c.present,
  tarde: c.late,
  ausente: c.absent,
  justificado: c.justified,
});

export const formatPercent = (value: number | null) =>
  value === null ? "Sin clases aún" : `${value.toLocaleString("es-BO")} %`;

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

function AttendanceRing({ course }: { course: StudentAttendanceCourse }) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const values = counts(course);
  const total = course.finished;
  let offset = 0;
  const label = `${course.course}: ${formatPercent(course.percent)} de asistencia. ${attendanceStates
    .map((s) => `${values[s]} ${attendanceStyles[s].label.toLowerCase()}`)
    .join(", ")}.`;
  return (
    <svg
      viewBox="0 0 140 140"
      role="img"
      aria-label={label}
      className="h-44 w-44 shrink-0"
    >
      <circle
        cx="70"
        cy="70"
        r={radius}
        fill="none"
        stroke="var(--surface-soft)"
        strokeWidth="16"
      />
      {total > 0 &&
        attendanceStates.map((state) => {
          const length = (values[state] / total) * circumference;
          const segment = (
            <circle
              key={state}
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke={attendanceStyles[state].stroke}
              strokeWidth="16"
              strokeDasharray={`${length} ${circumference - length}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 70 70)"
            />
          );
          offset += length;
          return length > 0 ? segment : null;
        })}
      <text
        x="70"
        y="68"
        textAnchor="middle"
        className="fill-ink text-[22px] font-bold"
      >
        {course.percent === null
          ? "—"
          : `${course.percent.toLocaleString("es-BO")} %`}
      </text>
      <text
        x="70"
        y="88"
        textAnchor="middle"
        className="fill-muted text-[10px]"
      >
        asistencia
      </text>
    </svg>
  );
}

function CourseDetail({
  course,
  timeZone,
}: {
  course: StudentAttendanceCourse;
  timeZone: string;
}) {
  const values = counts(course);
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
  const attended = course.percent ?? 0;
  return (
    <section
      aria-labelledby="detalle-asistencia"
      data-tone="academic"
      className="ui-card mt-6 p-4 sm:p-6"
    >
      <h2 id="detalle-asistencia" className="text-lg font-bold text-ink">
        {course.course}
      </h2>
      <div className="mt-4 flex flex-col items-center gap-6 md:flex-row md:items-start">
        <AttendanceRing course={course} />
        <div className="w-full min-w-0 flex-1">
          <ul className="grid gap-2 sm:grid-cols-2" aria-label="Distribución">
            {attendanceStates.map((state) => (
              <li
                key={state}
                className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-line bg-surface-soft px-3 py-2 text-sm"
              >
                <AttendanceStateLabel state={state} />
                <span className="font-semibold text-ink">{values[state]}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5">
            <div className="flex justify-between text-xs font-semibold text-muted">
              <span>Asistencia {formatPercent(course.percent)}</span>
              <span>
                Ausencia{" "}
                {course.percent === null
                  ? "—"
                  : `${(Math.round((100 - attended) * 10) / 10).toLocaleString("es-BO")} %`}
              </span>
            </div>
            <div
              className="mt-2 flex h-3 overflow-hidden rounded-full bg-danger-soft"
              aria-hidden="true"
            >
              <span
                className="h-full"
                style={{
                  width: `${attended}%`,
                  background: "var(--progress-fill)",
                }}
              />
            </div>
            <p className="mt-2 text-xs text-muted">
              Asistencia = (asistió + llegó tarde) ÷ (clases finalizadas −
              justificadas). La falta justificada no penaliza.
            </p>
          </div>
        </div>
      </div>
      {course.sessions.length ? (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
            <caption className="sr-only">
              Historial de asistencia de {course.course}
            </caption>
            <thead className="text-xs">
              <tr>
                {[
                  "No.",
                  "Fecha",
                  "Hora de inicio",
                  "Hora de fin",
                  "Clase",
                  "Asistencia",
                  "Justificación",
                ].map((label) => (
                  <th key={label} scope="col" className="px-3 py-3">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {course.sessions.map((session, index) => (
                <tr key={session.id} className="border-b border-line">
                  <td className="px-3 py-3 text-muted">{index + 1}</td>
                  <td className="px-3 py-3">
                    {day.format(new Date(session.startsAt))}
                  </td>
                  <td className="px-3 py-3">
                    {time.format(new Date(session.startsAt))}
                  </td>
                  <td className="px-3 py-3">
                    {time.format(new Date(session.endsAt))}
                  </td>
                  <th scope="row" className="px-3 py-3 font-medium text-ink">
                    {session.title}
                  </th>
                  <td className="px-3 py-3">
                    <AttendanceStateLabel state={session.state} />
                    {!session.recorded && (
                      <span className="mt-1 block text-xs text-muted">
                        Sin registro del docente
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-muted">
                    {session.justification ?? "Sin justificación"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-6 rounded-[var(--radius-control)] bg-surface-soft p-4 text-sm text-muted">
          Esta materia todavía no tiene clases finalizadas.
        </p>
      )}
    </section>
  );
}

export async function StudentAttendanceView({
  selected,
  timeZone,
}: {
  selected?: string;
  timeZone: string;
}) {
  const { data } = await readPrivateApi<StudentAttendance>(
    "academic/my-attendance",
    isStudentAttendance,
  );
  const heading = (
    <PortalHeading
      eyebrow="Consultas y seguimiento"
      title="Mi asistencia"
      description="Tu asistencia por materia, con el detalle de cada clase finalizada."
    />
  );
  if (!data)
    return (
      <>
        {heading}
        <PortalUnavailable />
      </>
    );
  if (!data.courses.length)
    return (
      <>
        {heading}
        <StatePanel
          type="empty"
          title="Todavía no tienes materias activas"
          description="Cuando tengas una matrícula activa, aquí verás tu asistencia."
        />
      </>
    );
  const low = data.courses.filter(
    (c) => c.percent !== null && c.percent < attendanceAlertThreshold,
  );
  const current =
    data.courses.find((c) => c.courseId === selected) ?? data.courses[0];
  return (
    <>
      {heading}
      {low.length > 0 && (
        <div
          role="status"
          className="mb-5 flex gap-3 rounded-[var(--radius-card)] border border-warning bg-warning-soft p-4 text-sm text-warning"
        >
          <Icon name="info" className="mt-0.5 h-5 w-5 shrink-0" />
          <p>
            <strong>Atención:</strong> tu asistencia está por debajo del{" "}
            {attendanceAlertThreshold} % en{" "}
            {low
              .map((c) => `${c.course} (${formatPercent(c.percent)})`)
              .join(", ")}
            .
          </p>
        </div>
      )}
      <nav aria-label="Materias">
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {data.courses.map((course) => {
            const alert =
              course.percent !== null &&
              course.percent < attendanceAlertThreshold;
            const active = course.courseId === current.courseId;
            return (
              <li key={course.courseId}>
                <Link
                  href={`?materia=${course.courseId}`}
                  aria-current={active ? "page" : undefined}
                  data-tone={alert ? "alert" : "academic"}
                  className={`ui-card interactive-card block h-full p-4 ${active ? "outline outline-2 outline-offset-2 outline-[var(--brand)]" : ""}`}
                >
                  <span className="block text-sm font-semibold text-ink">
                    {course.course}
                  </span>
                  <span className="mt-2 block text-2xl font-bold text-ink">
                    {formatPercent(course.percent)}
                  </span>
                  <span className="mt-1 block text-xs text-muted">
                    {course.finished} clases finalizadas
                    {alert ? " · Por debajo del 80 %" : ""}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <CourseDetail course={current} timeZone={timeZone} />
    </>
  );
}
