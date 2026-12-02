import Link from "next/link";
import type {
  AgendaEvent,
  SessionUser,
  TeacherDeliveryReport,
} from "@esapiens/contracts";
import { readPrivateApi } from "@/features/auth/server";
import { formatAccountDate } from "@/features/auth/format-date";
import { isResourceId } from "@/features/classroom/server";
import { ExcelDownload } from "@/features/management/excel-download";
import {
  agendaLabels,
  dateInZone,
  eventPath,
  validAgenda,
} from "@/features/portal/agenda-data";
import { isRecord } from "@/shared/api/public-api";
import { ActionLink } from "@/shared/ui/action-link";
import { DashboardPanel } from "@/shared/ui/dashboard-panel";
import { HorizontalBar } from "@/shared/ui/horizontal-bar";
import { Icon } from "@/shared/ui/icon";
import { StatePanel } from "@/shared/ui/state-panel";
import styles from "@/shared/ui/dashboard.module.css";

const base = "/portal/docente";
const number = new Intl.NumberFormat("es-BO", { maximumFractionDigits: 2 });
const dayFormat = new Intl.DateTimeFormat("es-BO", {
  dateStyle: "medium",
  timeZone: "UTC",
});
const filterKeys = ["courseId", "from", "to"] as const;
export type TeacherDashboardFilters = Partial<
  Record<(typeof filterKeys)[number] | "page", string>
>;

const uuid = (v: unknown) => typeof v === "string" && isResourceId(v);
const count = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 0;
const courseEntry = (v: unknown): v is Record<string, unknown> =>
  isRecord(v) && uuid(v.courseId) && typeof v.course === "string";
const isReport = (v: unknown): v is TeacherDeliveryReport =>
  isRecord(v) &&
  count(v.total) &&
  count(v.page) &&
  v.page > 0 &&
  count(v.pageSize) &&
  v.pageSize > 0 &&
  Array.isArray(v.courses) &&
  v.courses.every(courseEntry) &&
  Array.isArray(v.counts) &&
  v.counts.every(
    (item: unknown) =>
      courseEntry(item) && count(item.pending) && count(item.graded),
  ) &&
  Array.isArray(v.rows) &&
  v.rows.every(
    (item: unknown) =>
      courseEntry(item) &&
      uuid(item.id) &&
      uuid(item.taskId) &&
      typeof item.task === "string" &&
      typeof item.student === "string" &&
      typeof item.submittedAt === "string" &&
      Number.isFinite(Date.parse(item.submittedAt)) &&
      count(item.attempt) &&
      item.attempt > 0 &&
      (item.grade === null ||
        (typeof item.grade === "number" &&
          item.grade >= 0 &&
          item.grade <= 100)),
  );

function DeliveryChart({
  counts,
}: {
  counts: TeacherDeliveryReport["counts"];
}) {
  const max = counts.reduce(
    (value, course) => Math.max(value, course.pending, course.graded),
    1,
  );
  if (!counts.length)
    return (
      <p className="pt-4 text-sm text-muted">
        Las materias asignadas aparecerán aquí.
      </p>
    );
  return (
    <ul
      className="divide-y divide-line"
      aria-label="Entregas por materia y estado"
    >
      {counts.map((course) => (
        <li key={course.courseId} className="py-4">
          <h3 className="mb-2 text-sm font-semibold">{course.course}</h3>
          <div className="grid grid-cols-[6.75rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-sm">
            <span className="text-muted">Por revisar</span>
            <HorizontalBar value={course.pending} max={max} fill="bg-warning" />
            <strong className="text-right tabular-nums">
              {number.format(course.pending)}
            </strong>
            <span className="text-muted">Calificadas</span>
            <HorizontalBar
              value={course.graded}
              max={max}
              fill="bg-[var(--progress-fill)]"
            />
            <strong className="text-right tabular-nums">
              {number.format(course.graded)}
            </strong>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Upcoming({
  items,
  timeZone,
}: {
  items?: AgendaEvent[];
  timeZone: string;
}) {
  return (
    <DashboardPanel
      id="teacher-agenda"
      title="Próximas actividades"
      icon="calendar"
    >
      {items?.length ? (
        <ul className="divide-y divide-line">
          {items.slice(0, 4).map((event) => (
            <li key={`${event.kind}:${event.id}`} className="py-3.5">
              <p className="text-xs font-semibold text-brand">
                {agendaLabels[event.kind]}
              </p>
              <Link
                href={eventPath(event, "docente") ?? `${base}/agenda`}
                className="text-link block text-sm font-semibold"
              >
                {event.title}
              </Link>
              {event.course && (
                <p className="text-xs text-muted">{event.course}</p>
              )}
              <time
                dateTime={event.occursAt ?? event.day}
                className="mt-1 block text-xs text-muted"
              >
                {event.occursAt
                  ? formatAccountDate(event.occursAt, timeZone)
                  : dayFormat.format(new Date(`${event.day}T12:00:00Z`))}
              </time>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-4 text-sm text-muted">
          {items
            ? "Sin actividades previstas para los próximos 30 días."
            : "La agenda no está disponible en este momento."}
        </p>
      )}
      <Link
        href={`${base}/agenda`}
        className="text-link inline-flex min-h-11 items-center gap-2 text-sm"
      >
        Abrir mi agenda <Icon name="arrow" className="h-4 w-4" />
      </Link>
    </DashboardPanel>
  );
}

function DeliveryTable({
  report,
  filters,
  timeZone,
}: {
  report: TeacherDeliveryReport;
  filters: URLSearchParams;
  timeZone: string;
}) {
  const first = (report.page - 1) * report.pageSize;
  const href = (page: number) => {
    const params = new URLSearchParams(filters);
    if (page > 1) params.set("page", String(page));
    return `${base}${params.size ? `?${params}` : ""}#seguimiento-entregas`;
  };
  return (
    <DashboardPanel
      id="seguimiento-entregas"
      title="Seguimiento de entregas"
      icon="clipboard"
    >
      {report.rows.length ? (
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">
            Últimas entregas por estudiante y tarea en las materias y el periodo
            consultados
          </caption>
          <thead className="border-b border-line text-xs text-muted">
            <tr>
              <th scope="col" className="py-3 pr-2">
                Tarea y materia
              </th>
              <th scope="col" className="hidden px-3 py-3 md:table-cell">
                Estudiante
              </th>
              <th scope="col" className="hidden px-3 py-3 md:table-cell">
                Entregada
              </th>
              <th scope="col" className="w-24 py-3 text-right sm:w-32">
                Estado
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {report.rows.map((row) => {
              const date = formatAccountDate(row.submittedAt, timeZone);
              const detail = `${base}/cursos/${row.courseId}/tareas/${row.taskId}?entrega=${row.id}#entregas`;
              return (
                <tr key={row.id}>
                  <th scope="row" className="py-3 pr-2 align-top font-normal">
                    <Link
                      href={detail}
                      prefetch={false}
                      className="text-link block font-semibold"
                      aria-label={`Abrir ${row.task} · ${row.student}`}
                    >
                      {row.task}
                    </Link>
                    <span className="block text-xs text-muted">
                      {row.course}
                    </span>
                    <span className="mt-1 block text-xs md:hidden">
                      {row.student} · Intento {row.attempt}
                    </span>
                    <time
                      dateTime={row.submittedAt}
                      className="block text-xs text-muted md:hidden"
                    >
                      {date}
                    </time>
                  </th>
                  <td className="hidden px-3 py-3 align-top md:table-cell">
                    {row.student}
                  </td>
                  <td className="hidden px-3 py-3 align-top md:table-cell">
                    <time dateTime={row.submittedAt} className="text-muted">
                      {date}
                    </time>
                    <span className="block text-xs text-muted">
                      Intento {row.attempt}
                    </span>
                  </td>
                  <td className="py-3 text-right align-top">
                    <span
                      className={`inline-block rounded-full px-2 py-1 text-xs font-semibold ${row.grade === null ? "bg-warning-soft text-warning" : "bg-success-soft text-success"}`}
                    >
                      {row.grade === null ? "Por revisar" : "Calificada"}
                    </span>
                    {row.grade !== null && (
                      <span className="mt-1 block text-xs tabular-nums">
                        {number.format(row.grade)} / 100
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <div className="mt-4">
          <StatePanel
            compact
            as="h3"
            title={
              report.total
                ? "No hay entregas en esta página"
                : "Sin entregas para este filtro"
            }
            description={
              report.total
                ? "Vuelve a la primera página para ver las entregas del periodo."
                : "Cambia la materia o amplía el periodo para consultar otros envíos."
            }
          />
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line pt-4">
        <p className="text-xs text-muted tabular-nums">
          {report.rows.length
            ? `${number.format(first + 1)}–${number.format(first + report.rows.length)} de ${number.format(report.total)} entregas`
            : `${number.format(report.total)} entregas en total`}
        </p>
        {(report.page > 1 || first + report.rows.length < report.total) && (
          <nav
            aria-label="Páginas de entregas"
            className="flex flex-wrap gap-2"
          >
            {report.page > 1 && (
              <ActionLink
                href={href(report.rows.length ? report.page - 1 : 1)}
                variant="secondary"
              >
                {report.rows.length ? "Anterior" : "Primera página"}
              </ActionLink>
            )}
            {first + report.rows.length < report.total && (
              <ActionLink href={href(report.page + 1)} variant="secondary">
                Siguiente
              </ActionLink>
            )}
          </nav>
        )}
      </div>
    </DashboardPanel>
  );
}

export async function TeacherDashboard({
  user,
  filters,
}: {
  user: SessionUser;
  filters: TeacherDashboardFilters;
}) {
  const query = new URLSearchParams();
  for (const key of filterKeys) {
    const value = filters[key];
    if (typeof value === "string" && value) query.set(key, value);
  }
  const reportQuery = new URLSearchParams(query);
  if (typeof filters.page === "string" && filters.page)
    reportQuery.set("page", filters.page);
  const today = dateInZone(new Date(), user.timeZone);
  const agendaQuery = new URLSearchParams({
    role: "docente",
    view: "upcoming",
    day: today,
    month: today.slice(0, 7),
  });
  const [result, agenda] = await Promise.all([
    readPrivateApi(
      `academic/teaching/report/deliveries?${reportQuery}`,
      isReport,
    ),
    readPrivateApi(`academic/agenda?${agendaQuery}`, validAgenda),
  ]);
  const report = result.data;
  const pending = report?.counts.reduce(
    (sum, course) => sum + course.pending,
    0,
  );
  const course = report?.counts[0];
  const courseHref = course ? `${base}/cursos/${course.courseId}` : undefined;
  const from = query.get("from") ?? "";
  const to = query.get("to") ?? "";
  return (
    <div className="mx-auto max-w-6xl space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Hola, {user.firstName}
        </h1>
        {user.permissions.includes("dashboard.teacher") && (
          <ActionLink
            href={`${base}/seguimiento${course && query.has("courseId") ? `?courseId=${course.courseId}` : ""}`}
            variant="secondary"
          >
            <Icon name="users" /> Mis estudiantes
          </ActionLink>
        )}
      </div>
      {report && (
        <div className="grid min-w-0 gap-5 xl:grid-cols-[1.4fr_1fr]">
          <section aria-labelledby="teacher-pending" className={styles.hero}>
            <h2 id="teacher-pending" className="text-lg font-semibold">
              Entregas por revisar
            </h2>
            <p className="mt-1 text-5xl leading-tight font-bold tabular-nums">
              {number.format(pending ?? 0)}
            </p>
            <p className={`${styles.heroDetail} mt-1 text-sm`}>
              {pending
                ? "Últimos envíos sin nota en este filtro."
                : "Estás al día con las entregas de este filtro."}
            </p>
            <div className="mt-5">
              <ActionLink href="#seguimiento-entregas">
                Ver entregas <Icon name="arrow" />
              </ActionLink>
            </div>
          </section>
          <DashboardPanel
            id="teacher-actions"
            title="Accesos de la materia"
            icon="book"
          >
            {courseHref ? (
              <>
                <p className="mt-4 mb-3 font-semibold">{course?.course}</p>
                <div className="flex flex-wrap gap-2">
                  <ActionLink href={`${courseHref}/tareas`} variant="secondary">
                    Abrir tareas
                  </ActionLink>
                  <ActionLink
                    href={`${courseHref}/materiales?nuevo=1#publicar-material`}
                    variant="secondary"
                  >
                    Publicar materiales
                  </ActionLink>
                  <ActionLink
                    href={`${courseHref}/evaluaciones`}
                    variant="secondary"
                  >
                    Revisar evaluaciones
                  </ActionLink>
                </div>
              </>
            ) : (
              <p className="pt-4 text-sm text-muted">
                Los accesos se habilitan al recibir una materia asignada.
              </p>
            )}
          </DashboardPanel>
        </div>
      )}

      {!report ? (
        <StatePanel
          type="error"
          title={
            result.status === 404
              ? "Materia sin asignación"
              : result.status === 400
                ? "Revisa los filtros"
                : "No pudimos cargar las entregas"
          }
          description={
            result.status === 400
              ? "Introduce fechas válidas y verifica que el inicio del periodo sea anterior o igual a su fin."
              : "Abre el informe desde el inicio para consultar las materias de tu cuenta."
          }
          action={<ActionLink href={base}>Volver a mi inicio</ActionLink>}
        />
      ) : (
        <>
          <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[1.4fr_1fr]">
            <DashboardPanel
              id="teacher-chart"
              title="Entregas por materia"
              icon="chart"
            >
              <form
                method="get"
                action={base}
                aria-label="Filtrar entregas"
                className="mt-4 grid items-end gap-3 sm:grid-cols-2"
              >
                <label className="form-label sm:col-span-2">
                  Materia
                  <select
                    className="form-input"
                    name="courseId"
                    defaultValue={query.get("courseId") ?? ""}
                  >
                    <option value="">Todas las materias asignadas</option>
                    {report.courses.map((item) => (
                      <option key={item.courseId} value={item.courseId}>
                        {item.course}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="form-label">
                  Desde
                  <input
                    className="form-input"
                    type="date"
                    name="from"
                    min="2000-01-01"
                    max="2099-12-31"
                    defaultValue={from}
                  />
                </label>
                <label className="form-label">
                  Hasta
                  <input
                    className="form-input"
                    type="date"
                    name="to"
                    min="2000-01-01"
                    max="2099-12-31"
                    defaultValue={to}
                  />
                </label>
                <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                  <button type="submit" className="button button-primary">
                    Aplicar filtros
                  </button>
                  {query.size > 0 && (
                    <Link
                      href={base}
                      className="text-link inline-flex min-h-11 items-center text-sm"
                    >
                      Limpiar filtros
                    </Link>
                  )}
                </div>
              </form>
              <p className="mt-4 border-b border-line pb-3 text-xs text-muted">
                Por fecha de entrega en {user.timeZone}. El último día está
                incluido.
              </p>
              <DeliveryChart counts={report.counts} />
              <ExcelDownload
                kind="entregas"
                courseId={query.get("courseId") ?? undefined}
                from={from}
                to={to}
                label="Exportar entregas a Excel"
              />
            </DashboardPanel>
            <Upcoming items={agenda.data?.upcoming} timeZone={user.timeZone} />
          </div>
          <DeliveryTable
            report={report}
            filters={query}
            timeZone={user.timeZone}
          />
        </>
      )}
      {!report && (
        <Upcoming items={agenda.data?.upcoming} timeZone={user.timeZone} />
      )}
    </div>
  );
}
