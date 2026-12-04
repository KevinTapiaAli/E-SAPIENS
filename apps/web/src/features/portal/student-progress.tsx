import Link from "next/link";
import { readPrivateApi } from "@/features/auth/server";
import { isResourceId } from "@/features/classroom/server";
import { LearningProgress } from "@/features/progress/progress-ui";
import type { ProgressFilters } from "@/features/progress/progress-section";
import {
  isProgressPage,
  isReport,
  isStudentHome,
} from "@/features/progress/server";
import { DashboardPanel } from "@/shared/ui/dashboard-panel";
import { StatePanel } from "@/shared/ui/state-panel";
import type { SessionUser } from "@esapiens/contracts";
import { AcademicRecord } from "./academic-record";
import { CourseChoice } from "./course-choice";
import { portalSectionLabels } from "./navigation";
import { PortalHeading, PortalUnavailable, StatusBadge } from "./portal-ui";
import { ReportCharts } from "./report-charts";
import { StudentGrades } from "./student-grades";

const base = "/portal/estudiante";
const reportTopics = {
  avance: "Avance de lecciones",
  tareas: "Puntajes de tareas",
  asistencia: "Asistencia confirmada",
} as const;

export async function StudentProgressPage({
  filters,
  section,
  user,
}: {
  filters: ProgressFilters;
  section: string;
  user: SessionUser;
}) {
  const recordView = section === "informes";
  const notesView = !recordView && filters.topic !== "avance";
  const path = `${base}/${recordView ? "informes" : "progreso"}`;
  const topic = Object.hasOwn(reportTopics, filters.topic ?? "")
    ? (filters.topic as keyof typeof reportTopics)
    : undefined;
  const courseId = isResourceId(filters.courseId ?? "")
    ? filters.courseId
    : undefined;
  const cursor = isResourceId(filters.cursor ?? "")
    ? filters.cursor
    : undefined;
  const explicitState =
    filters.state === "activa" || filters.state === "todos"
      ? filters.state
      : undefined;
  const state = explicitState ?? (recordView ? "todos" : "activa");
  const query = new URLSearchParams({
    state,
    ...(courseId ? { courseId } : {}),
  });
  const recordQuery = new URLSearchParams({
    role: "estudiante",
    ...Object.fromEntries(query),
    ...(cursor ? { cursor } : {}),
  });
  const canReadGrades = user.permissions.includes("classroom.study");
  const [record, home, report] = await Promise.all([
    readPrivateApi(`academic/progress?${recordQuery}`, isProgressPage),
    notesView && canReadGrades
      ? readPrivateApi(
          `academic/progress/student-home${courseId ? `?courseId=${courseId}` : ""}`,
          isStudentHome,
        )
      : null,
    topic
      ? readPrivateApi(
          `academic/progress/report?${new URLSearchParams({
            role: "estudiante",
            ...Object.fromEntries(query),
            topic,
          })}`,
          isReport,
        )
      : null,
  ]);
  const viewLink = (href: string, topic?: string, defaultState?: string) => {
    const next = new URLSearchParams();
    if (topic) next.set("topic", topic);
    if (explicitState ?? defaultState)
      next.set("state", explicitState ?? defaultState!);
    if (courseId) next.set("courseId", courseId);
    return next.size ? `${href}?${next}` : href;
  };
  const views = [
    { label: "Notas", href: viewLink(`${base}/progreso`), active: notesView },
    {
      label: "Avance",
      href: viewLink(`${base}/progreso`, "avance"),
      active: !recordView && !notesView,
    },
    {
      label: portalSectionLabels.record,
      href: `${viewLink(`${base}/informes`, "tareas", "todos")}#cardex`,
      active: recordView,
    },
  ];
  if (topic) query.set("topic", topic);
  if (cursor) query.set("cursor", cursor);
  const pagination = new URLSearchParams(query);
  pagination.delete("cursor");
  const firstPage = `${path}?${pagination}#avance-materias`;
  if (record.data?.nextCursor) pagination.set("cursor", record.data.nextCursor);
  return (
    <>
      <PortalHeading
        title={
          recordView ? portalSectionLabels.record : portalSectionLabels.progress
        }
        description={
          recordView
            ? "Consulta el historial de tus materias y sus indicadores académicos."
            : "Consulta las notas recientes y las lecciones completadas en cada materia."
        }
      />
      <nav
        aria-label="Vistas de notas y progreso"
        className="mb-5 flex flex-wrap gap-2"
      >
        {views.map((view) => (
          <Link
            key={view.label}
            href={view.href}
            aria-current={view.active ? "page" : undefined}
            className={`button ${view.active ? "button-primary" : "button-secondary"}`}
          >
            {view.label}
          </Link>
        ))}
      </nav>

      <details
        className="ui-card mb-5 px-4"
        open={!!courseId || !!explicitState}
      >
        <summary className="min-h-11 cursor-pointer py-3 font-semibold text-brand">
          Filtrar por materia y matrícula
        </summary>
        <form
          method="get"
          className="grid items-start gap-3 pb-4 sm:grid-cols-2"
        >
          {topic && <input type="hidden" name="topic" value={topic} />}
          <CourseChoice
            key={courseId ?? "all"}
            role="estudiante"
            value={courseId}
          />
          <label className="form-label">
            Estado de matrícula
            <select className="form-input" name="state" defaultValue={state}>
              <option value="activa">Activas</option>
              <option value="todos">Todo el historial</option>
            </select>
          </label>
          {notesView && (
            <p className="text-sm text-muted sm:col-span-2">
              El estado se aplica al avance. Las notas recientes corresponden a
              actividades disponibles en matrículas activas.
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
            <button className="button button-secondary">Aplicar filtros</button>
            {(courseId || explicitState) && (
              <Link
                href={topic ? `${path}?topic=${topic}` : path}
                className="text-link inline-flex min-h-11 items-center text-sm"
              >
                Limpiar filtros
              </Link>
            )}
          </div>
        </form>
      </details>

      {recordView ? (
        record.data ? (
          <AcademicRecord page={record.data} base={path} query={query} />
        ) : (
          <section id="cardex" className="scroll-mt-24">
            <PortalUnavailable />
          </section>
        )
      ) : (
        <div
          className={notesView ? "grid items-start gap-5 xl:grid-cols-2" : ""}
        >
          {notesView && (
            <DashboardPanel
              id="student-grades"
              title="Notas recientes"
              tone="progress"
              icon="chart"
            >
              {canReadGrades ? (
                <StudentGrades
                  grades={home?.data?.grades}
                  timeZone={user.timeZone}
                  courseFiltered={!!courseId}
                />
              ) : (
                <p className="my-4 text-sm text-muted">
                  Las notas recientes se muestran cuando tienes acceso al Aula
                  virtual.
                </p>
              )}
            </DashboardPanel>
          )}
          <DashboardPanel
            id="avance-materias"
            title="Avance por materia"
            tone="progress"
            icon="book"
          >
            {!record.data ? (
              <div className="pt-4">
                <PortalUnavailable />
              </div>
            ) : !record.data.items.length ? (
              <div className="pt-4">
                <StatePanel
                  as="h3"
                  compact
                  title="No hay matrículas en esta vista"
                  description="Cambia los filtros o explora la oferta de materias."
                  action={
                    <Link
                      className="text-link inline-flex min-h-11 items-center"
                      href={`${base}/oferta`}
                    >
                      {portalSectionLabels.offerings}
                    </Link>
                  }
                />
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {record.data.items.map((item) => (
                  <li key={item.id} className="min-w-0 py-4">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <h3 className="break-words text-base font-semibold">
                        {item.course}
                      </h3>
                      <StatusBadge status={item.enrollmentStatus} />
                    </div>
                    <LearningProgress progress={item} />
                  </li>
                ))}
              </ul>
            )}
            {(cursor || record.data?.nextCursor) && (
              <nav
                aria-label="Páginas del avance"
                className="mt-3 flex flex-wrap gap-2"
              >
                {cursor && (
                  <Link href={firstPage} className="button button-secondary">
                    Primera página
                  </Link>
                )}
                {record.data?.nextCursor && (
                  <Link
                    href={`${path}?${pagination}#avance-materias`}
                    className="button button-secondary"
                  >
                    Más materias
                  </Link>
                )}
              </nav>
            )}
          </DashboardPanel>
        </div>
      )}

      <details
        className="ui-card mt-5 px-4"
        open={!!topic && topic !== "avance"}
      >
        <summary className="min-h-11 cursor-pointer py-3 font-semibold text-brand">
          Indicadores por materia
        </summary>
        <div className="space-y-3 pb-4">
          <nav
            aria-label="Indicadores por materia"
            className="flex flex-wrap gap-2"
          >
            {Object.entries(reportTopics).map(([value, label]) => (
              <Link
                key={value}
                href={viewLink(path, value)}
                aria-current={topic === value ? "page" : undefined}
                className="button button-secondary"
              >
                {label}
              </Link>
            ))}
          </nav>
          {topic &&
            (report?.data ? (
              <ReportCharts data={report.data} topic={topic} />
            ) : (
              <PortalUnavailable />
            ))}
        </div>
      </details>
    </>
  );
}
