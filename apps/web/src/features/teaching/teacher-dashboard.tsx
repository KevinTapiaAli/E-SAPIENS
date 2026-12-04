import Link from "next/link";
import type {
  AgendaEvent,
  SessionUser,
  TeacherDeliveryReport,
} from "@esapiens/contracts";
import { TeacherAttendanceCard } from "@/features/attendance/teacher-attendance-card";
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
import { isAcademicOverview } from "@/features/portal/server";
import { sectionDescriptions } from "@/features/portal/navigation";
import { PortalHeading } from "@/features/portal/portal-ui";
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
  Record<(typeof filterKeys)[number] | "page" | "state", string>
>;

function deliveryPeriod(from: string, to: string) {
  const format = (day: string) =>
    dayFormat.format(new Date(`${day}T12:00:00Z`));
  if (from && to) return `${format(from)} al ${format(to)}`;
  if (from) return `Desde el ${format(from)}`;
  if (to) return `Hasta el ${format(to)}`;
  return "Todo el periodo";
}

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
  pendingOnly,
}: {
  counts: TeacherDeliveryReport["counts"];
  pendingOnly: boolean;
}) {
  const max = counts.reduce(
    (value, course) =>
      Math.max(value, course.pending, pendingOnly ? 0 : course.graded),
    1,
  );
  if (
    !counts.some((course) => course.pending || (!pendingOnly && course.graded))
  )
    return (
      <p className="pt-4 text-sm text-muted">
        {counts.length
          ? "No hay entregas para los filtros aplicados."
          : "Las materias asignadas aparecerán aquí."}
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
          <div className="grid grid-cols-[6rem_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 text-sm sm:gap-x-3">
            <span className="text-muted">Por revisar</span>
            <HorizontalBar value={course.pending} max={max} fill="bg-warning" />
            <strong className="text-right tabular-nums">
              {number.format(course.pending)}
            </strong>
            {!pendingOnly && (
              <>
                <span className="text-muted">Calificadas</span>
                <HorizontalBar
                  value={course.graded}
                  max={max}
                  fill="bg-[var(--progress-fill)]"
                />
                <strong className="text-right tabular-nums">
                  {number.format(course.graded)}
                </strong>
              </>
            )}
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
      tone="academic"
      icon="calendar"
    >
      {items?.length ? (
        <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-3">
          {items.slice(0, 4).map((event) => (
            <li
              key={`${event.kind}:${event.id}`}
              className="min-w-0 rounded-[var(--radius-control)] border border-line bg-surface-soft p-3.5"
            >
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
        className="text-link mt-2 inline-flex min-h-11 items-center gap-2 text-sm"
      >
        Abrir mi agenda <Icon name="arrow" className="h-4 w-4" />
      </Link>
    </DashboardPanel>
  );
}

function DeliveryTable({
  report,
  filters,
  pendingOnly,
  total,
  timeZone,
}: {
  report: TeacherDeliveryReport;
  filters: URLSearchParams;
  pendingOnly: boolean;
  total: number;
  timeZone: string;
}) {
  // El servicio coloca todas las pendientes antes de las calificadas.
  // En esta vista, el prefijo pendiente ocupa las mismas páginas del informe.
  const rows = pendingOnly
    ? report.rows.filter((row) => row.grade === null)
    : report.rows;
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
      tone="alert"
      icon="clipboard"
    >
      {rows.length ? (
        <table className="w-full table-fixed border-collapse text-left text-sm">
          <caption className="sr-only">
            Últimas entregas por estudiante y tarea en las materias y el periodo
            consultados
          </caption>
          <thead className="border-b border-line text-xs text-muted">
            <tr>
              <th scope="col" className="py-3 pr-2">
                Tarea y materia
              </th>
              <th
                scope="col"
                className="hidden w-[22%] px-3 py-3 md:table-cell"
              >
                Estudiante
              </th>
              <th
                scope="col"
                className="hidden w-[23%] px-3 py-3 md:table-cell"
              >
                Entregada
              </th>
              <th scope="col" className="w-24 py-3 text-right sm:w-32">
                Estado
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => {
              const date = formatAccountDate(row.submittedAt, timeZone);
              const detail = `${base}/cursos/${row.courseId}/tareas/${row.taskId}?entrega=${row.id}#entregas`;
              return (
                <tr key={row.id}>
                  <th
                    scope="row"
                    className="py-3 pr-2 align-top font-normal wrap-anywhere"
                  >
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
                  <td className="hidden px-3 py-3 align-top wrap-anywhere md:table-cell">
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
              total
                ? "No hay entregas en esta página"
                : pendingOnly
                  ? "Sin entregas por revisar"
                  : "Sin entregas para este filtro"
            }
            description={
              total
                ? "Vuelve a la primera página para ver las entregas del periodo."
                : "Cambia la materia o amplía el periodo para consultar otros envíos."
            }
          />
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line pt-4">
        <p className="text-xs text-muted tabular-nums">
          {rows.length
            ? `${number.format(first + 1)}–${number.format(first + rows.length)} de ${number.format(total)} entregas`
            : `${number.format(total)} entregas en total`}
        </p>
        {(report.page > 1 || first + rows.length < total) && (
          <nav
            aria-label="Páginas de entregas"
            className="flex flex-wrap gap-2"
          >
            {report.page > 1 && (
              <ActionLink
                href={href(rows.length ? report.page - 1 : 1)}
                variant="secondary"
              >
                {rows.length ? "Anterior" : "Primera página"}
              </ActionLink>
            )}
            {first + rows.length < total && (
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
  const pendingOnly = filters.state === "pendiente";
  const tableQuery = new URLSearchParams(query);
  if (pendingOnly) tableQuery.set("state", "pendiente");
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
  const canReviewRequests = user.permissions.includes("teaching.enroll");
  const canRecordAttendance = user.permissions.includes("teaching.manage");
  const [result, agenda, overview] = await Promise.all([
    readPrivateApi(
      `academic/teaching/report/deliveries?${reportQuery}`,
      isReport,
    ),
    readPrivateApi(`academic/agenda?${agendaQuery}`, validAgenda),
    canReviewRequests
      ? readPrivateApi("academic/overview/docente", isAcademicOverview)
      : undefined,
  ]);
  const report = result.data;
  const pending = report?.counts.reduce(
    (sum, course) => sum + course.pending,
    0,
  );
  const pendingRequests = overview?.data?.teachingAttention?.pendingRequests;
  const course = report?.courses.find(
    (item) => item.courseId === query.get("courseId"),
  );
  const courseHref = course ? `${base}/cursos/${course.courseId}` : undefined;
  const from = query.get("from") ?? "";
  const to = query.get("to") ?? "";
  const deliveriesTotal = (pendingOnly ? pending : report?.total) ?? 0;
  const pendingQuery = new URLSearchParams(query);
  pendingQuery.set("state", "pendiente");
  const tableHref = `${base}${query.size ? `?${query}` : ""}#seguimiento-entregas`;
  return (
    <div className="mx-auto max-w-6xl space-y-5 sm:space-y-6">
      <PortalHeading
        title={`Hola, ${user.firstName}`}
        description={sectionDescriptions.resumen}
        actions={
          <>
            <ActionLink href={`${base}/cursos`} variant="secondary">
              <Icon name="book" /> Mis materias
            </ActionLink>
            {user.permissions.includes("dashboard.teacher") && (
              <ActionLink
                href={`${base}/seguimiento${course ? `?courseId=${course.courseId}` : ""}`}
                variant="secondary"
              >
                <Icon name="users" /> Mis estudiantes
              </ActionLink>
            )}
          </>
        }
      />
      {courseHref && (
        <nav
          aria-label={`Accesos de ${course?.course}`}
          className="ui-card flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-6"
        >
          <p className="min-w-0 font-semibold text-ink">{course?.course}</p>
          <div className="grid gap-2 sm:flex sm:flex-wrap">
            <ActionLink href={courseHref}>Abrir aula</ActionLink>
            <ActionLink href={`${courseHref}/tareas`} variant="secondary">
              Tareas
            </ActionLink>
            <ActionLink
              href={`${courseHref}/materiales?nuevo=1#publicar-material`}
              variant="secondary"
            >
              Publicar materiales
            </ActionLink>
            <ActionLink href={`${courseHref}/evaluaciones`} variant="secondary">
              Evaluaciones
            </ActionLink>
          </div>
        </nav>
      )}
      <div
        className={`grid min-w-0 gap-4 ${canReviewRequests || canRecordAttendance ? "sm:grid-cols-2" : ""} ${canReviewRequests && canRecordAttendance ? "xl:grid-cols-3" : ""}`}
      >
        <section aria-labelledby="teacher-pending" className={styles.hero}>
          <h2 id="teacher-pending" className="text-lg font-semibold">
            Entregas por revisar
          </h2>
          {pending !== undefined && (
            <p className="mt-1 text-4xl leading-tight font-bold tabular-nums">
              {number.format(pending)}
            </p>
          )}
          <p className={`${styles.heroDetail} mt-1 text-sm`}>
            {pending === undefined
              ? "No pudimos consultar las entregas."
              : pending
                ? "Entregas sin nota con los filtros aplicados."
                : "Estás al día con las entregas de este filtro."}
          </p>
          <div className="mt-4">
            <ActionLink
              href={
                report ? `${base}?${pendingQuery}#seguimiento-entregas` : base
              }
            >
              {report ? "Revisar entregas" : "Volver a consultar"}{" "}
              <Icon name="arrow" />
            </ActionLink>
          </div>
        </section>
        {canReviewRequests && (
          <DashboardPanel
            id="teacher-requests"
            title="Solicitudes pendientes"
            tone="alert"
            icon="users"
          >
            {pendingRequests !== undefined && (
              <p className="mt-3 text-3xl font-bold tabular-nums">
                {number.format(pendingRequests)}
              </p>
            )}
            <p className="mt-1 text-sm text-muted">
              {pendingRequests === undefined
                ? "No pudimos consultar el total de solicitudes."
                : pendingRequests
                  ? "Solicitudes de inscripción que requieren una decisión."
                  : "No tienes solicitudes de inscripción por resolver."}
            </p>
            <div className="mt-3">
              <ActionLink
                href={`${base}/inscripciones?state=pendiente`}
                variant="secondary"
              >
                Revisar solicitudes <Icon name="arrow" />
              </ActionLink>
            </div>
          </DashboardPanel>
        )}
        {canRecordAttendance && (
          <div
            className={`grid min-w-0 ${canReviewRequests ? "sm:col-span-2 xl:col-span-1" : ""}`}
          >
            <TeacherAttendanceCard base={base} />
          </div>
        )}
      </div>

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
          <DashboardPanel
            id="teacher-chart"
            title="Entregas por materia"
            tone="progress"
            icon="chart"
          >
            <form
              method="get"
              action={`${base}#teacher-chart`}
              aria-label="Filtrar entregas"
              className="filter-row mt-3 grid min-w-0 items-end gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
            >
              {pendingOnly && (
                <input type="hidden" name="state" value="pendiente" />
              )}
              <label className="form-label min-w-0 sm:col-span-2 lg:col-span-1">
                Materia
                <select
                  className="form-input w-full min-w-0"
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
              <label className="form-label min-w-0">
                Desde
                <input
                  className="form-input w-full min-w-0"
                  type="date"
                  name="from"
                  min="2000-01-01"
                  max="2099-12-31"
                  defaultValue={from}
                />
              </label>
              <label className="form-label min-w-0">
                Hasta
                <input
                  className="form-input w-full min-w-0"
                  type="date"
                  name="to"
                  min="2000-01-01"
                  max="2099-12-31"
                  defaultValue={to}
                />
              </label>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:col-span-2 lg:col-span-1">
                <button
                  type="submit"
                  className="button button-primary w-full sm:w-auto"
                >
                  Aplicar filtros
                </button>
                {query.size > 0 && (
                  <Link
                    href={`${base}${pendingOnly ? "?state=pendiente" : ""}#teacher-chart`}
                    className="text-link inline-flex min-h-11 items-center text-sm"
                  >
                    Limpiar filtros
                  </Link>
                )}
              </div>
            </form>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-lg bg-surface-soft px-3 py-2 text-sm">
              <p>
                <strong>{number.format(deliveriesTotal)}</strong>{" "}
                {pendingOnly ? "entregas por revisar" : "entregas"} ·{" "}
                {deliveryPeriod(from, to)}
              </p>
              <p className="text-xs text-muted">
                Fecha de entrega en {user.timeZone}
              </p>
            </div>
            <DeliveryChart counts={report.counts} pendingOnly={pendingOnly} />
            {pendingOnly ? (
              <ActionLink href={tableHref} variant="secondary">
                Ver todas las entregas
              </ActionLink>
            ) : (
              <ExcelDownload
                kind="entregas"
                courseId={course?.courseId}
                from={from}
                to={to}
                label="Exportar entregas a Excel"
              />
            )}
          </DashboardPanel>
          <DeliveryTable
            report={report}
            filters={tableQuery}
            pendingOnly={pendingOnly}
            total={deliveriesTotal}
            timeZone={user.timeZone}
          />
        </>
      )}
      <Upcoming items={agenda.data?.upcoming} timeZone={user.timeZone} />
    </div>
  );
}
