import Link from "next/link";
import type { ReactNode } from "react";
import type { AcademicCourse, WorkspaceRole } from "@esapiens/contracts";
import { Icon } from "@/shared/ui/icon";
import { StatePanel } from "@/shared/ui/state-panel";
import { ProgressBar } from "@/shared/ui/progress-bar";
import { statusLabels } from "./navigation";

/** Page header: title and short description, actions on the right (below on phones). */
export function PortalHeading({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="portal-heading mb-4 flex flex-col gap-3 sm:mb-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1
          className={`break-words text-2xl font-semibold tracking-tight sm:text-3xl ${eyebrow ? "mt-1" : ""}`}
        >
          {title}
        </h1>
        {description && (
          <p className="mt-1 max-w-3xl text-sm leading-6 text-muted">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="grid shrink-0 auto-cols-fr grid-flow-col gap-2 sm:flex sm:flex-wrap sm:justify-end">
          {actions}
        </div>
      )}
    </div>
  );
}
export function StatusBadge({ status }: { status: string }) {
  const color = [
    "aprobado",
    "aprobada",
    "publicado",
    "activa",
    "pagada",
    "calificada",
    "completado",
  ].includes(status)
    ? "border-success/40 bg-success-soft text-success"
    : ["pendiente", "revision", "reportado", "sin_calificar"].includes(status)
      ? "border-warning/40 bg-warning-soft text-warning"
      : [
            "rechazado",
            "rechazada",
            "suspendido",
            "suspendida",
            "cancelada",
            "vencida",
          ].includes(status)
        ? "border-danger/40 bg-danger-soft text-danger"
        : "border-line bg-surface-soft text-muted";
  return (
    <span
      className={`inline-flex rounded-[var(--radius-control)] border px-2.5 py-1 text-xs font-semibold ${color}`}
    >
      {statusLabels[status] ?? status}
    </span>
  );
}
export function TeacherCourseActions({
  courseId,
  includeAccess = false,
  progressHref,
}: {
  courseId: string;
  includeAccess?: boolean;
  progressHref?: string;
}) {
  const course = `/portal/docente/cursos/${courseId}`;
  return (
    <div className="grid gap-2">
      <div className="course-actions">
        <Link href={course} className="button button-primary">
          Abrir aula <Icon name="arrow" />
        </Link>
        {progressHref && (
          <Link href={progressHref} className="button button-secondary">
            Ver estudiantes y avance <Icon name="arrow" />
          </Link>
        )}
      </div>
      <div className="course-actions">
        {includeAccess && (
          <Link
            href={`${course}/acceso`}
            className="button button-secondary"
            prefetch={false}
          >
            Gestionar acceso
          </Link>
        )}
        <Link
          href={`${course}/tareas`}
          className="button button-secondary"
          prefetch={false}
        >
          Tareas
        </Link>
        <Link
          href={`${course}/evaluaciones`}
          className="button button-secondary"
          prefetch={false}
        >
          Evaluaciones
        </Link>
        <Link
          href={`${course}/materiales`}
          className="button button-secondary"
          prefetch={false}
        >
          Materiales
        </Link>
      </div>
    </div>
  );
}

export function CourseCards({
  courses,
  role,
  teacherAccess = false,
}: {
  courses: AcademicCourse[];
  role: WorkspaceRole;
  teacherAccess?: boolean;
}) {
  if (!courses.length)
    return (
      <StatePanel
        title={
          role === "estudiante"
            ? "Todavía no tienes cursos inscritos"
            : role === "docente"
              ? "Todavía no tienes cursos asignados"
              : "No hay cursos para mostrar"
        }
        description={
          role === "estudiante"
            ? "Cuando el docente apruebe tu inscripción, tu materia aparecerá aquí."
            : "Los cursos disponibles aparecerán en esta sección."
        }
        action={
          role === "estudiante" ? (
            <Link
              href="/portal/estudiante/oferta"
              className="button button-primary"
            >
              Explorar materias disponibles <Icon name="arrow" />
            </Link>
          ) : undefined
        }
      />
    );
  return (
    <ul className="card-grid min-w-0">
      {courses.map((course) => (
        <li
          key={course.id}
          className="ui-card flex min-w-0 flex-col overflow-hidden"
        >
          <div className="flex items-center justify-between gap-3 border-b border-line bg-surface-soft px-5 py-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface text-brand">
              <Icon name="book" />
            </span>
            <span className="truncate text-xs font-medium text-muted">
              {course.category}
            </span>
          </div>
          <div className="p-5">
            <StatusBadge status={course.enrollmentStatus ?? course.status} />
            <h3 className="mt-3 text-lg font-semibold leading-7">
              {course.title}
            </h3>
            <p className="mt-2 text-sm text-muted">
              {course.teachers.length
                ? `Docente: ${course.teachers.join(", ")}`
                : "Docente por asignar"}
            </p>
            <div className="mt-5 border-t border-line pt-4">
              {role === "estudiante" ? (
                course.totalLessons > 0 ? (
                  <>
                    <ProgressBar
                      label="Avance registrado"
                      value={Math.round(
                        (100 * (course.completedLessons ?? 0)) /
                          course.totalLessons,
                      )}
                    />
                    <p className="mt-2 text-xs text-muted">
                      {course.completedLessons ?? 0} de {course.totalLessons}{" "}
                      lecciones completadas
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-muted">
                    Sin lecciones publicadas todavía.
                  </p>
                )
              ) : (
                <div className="flex flex-wrap justify-between gap-2 text-sm text-muted">
                  <span>{course.enrollmentCount ?? 0} matrículas activas</span>
                  <span>{course.totalLessons} lecciones</span>
                </div>
              )}
            </div>
          </div>
          <div className="mt-auto grid gap-2 px-5 pb-5">
            {role === "estudiante" && (
              <Link
                href={`/portal/estudiante/cursos/${course.id}`}
                className="button button-primary w-full"
              >
                Ver materia y acceso <Icon name="arrow" />
              </Link>
            )}
            {role === "estudiante" &&
              course.enrollmentStatus === "activa" &&
              course.status === "publicado" && (
                <div className="course-actions">
                  <Link
                    prefetch={false}
                    className="button button-secondary"
                    href={`/portal/estudiante/cursos/${course.id}/materiales`}
                  >
                    Materiales
                  </Link>
                  <Link
                    prefetch={false}
                    className="button button-secondary"
                    href={`/portal/estudiante/cursos/${course.id}/tareas`}
                  >
                    Tareas
                  </Link>
                  <Link
                    prefetch={false}
                    className="button button-secondary"
                    href={`/portal/estudiante/cursos/${course.id}/evaluaciones`}
                  >
                    Evaluaciones y resultados
                  </Link>
                </div>
              )}
            {role === "administrador" && (
              <>
                <Link
                  className="button button-secondary w-full"
                  href={`/portal/administrador/cursos/${course.id}`}
                >
                  Gestionar materia <Icon name="arrow" />
                </Link>
                <Link
                  className="button button-secondary w-full"
                  href={`/portal/administrador/seguimiento?courseId=${course.id}`}
                >
                  Ver estudiantes y avance <Icon name="arrow" />
                </Link>
              </>
            )}
            {role === "docente" && (
              <TeacherCourseActions
                courseId={course.id}
                includeAccess={teacherAccess}
                progressHref={`/portal/docente/seguimiento?courseId=${course.id}`}
              />
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
export function Distribution({
  items,
  title,
  description,
}: {
  items: { label: string; value: number }[];
  title: string;
  description: string;
}) {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  return (
    <section className="ui-card p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-muted">{description}</p>
      <dl className="mt-6 space-y-5">
        {items.map((item, index) => (
          <div key={item.label}>
            <div className="flex justify-between gap-4 text-sm">
              <dt>{statusLabels[item.label] ?? item.label}</dt>
              <dd className="font-semibold">{item.value}</dd>
            </div>
            <div
              aria-hidden="true"
              className="mt-2 h-2 rounded-full bg-surface-soft"
            >
              <div
                className={`h-full rounded-full ${index % 2 ? "bg-accent" : "bg-brand"}`}
                style={{ width: `${total ? (item.value / total) * 100 : 0}%` }}
              />
            </div>
          </div>
        ))}
      </dl>
      {!total && (
        <p className="mt-5 text-sm text-muted">
          Los indicadores se actualizarán cuando haya registros.
        </p>
      )}
    </section>
  );
}
export function PortalSearch({
  q,
  placeholder,
  children,
}: {
  q: string;
  placeholder: string;
  children?: ReactNode;
}) {
  return (
    <form
      method="get"
      className="filter-row mb-6 flex flex-wrap items-end gap-3"
    >
      <label className="form-label min-w-0 grow">
        Buscar
        <input
          className="form-input"
          name="q"
          defaultValue={q}
          maxLength={100}
          placeholder={placeholder}
        />
      </label>
      {children}
      <button className="button button-secondary">Buscar</button>
    </form>
  );
}
export function PortalPagination({
  base,
  cursor,
  next,
  q = "",
  filters = {},
}: {
  base: string;
  cursor?: string;
  next: string | null;
  q?: string;
  filters?: Record<string, string>;
}) {
  const query = new URLSearchParams({
    ...filters,
    ...(q ? { q } : {}),
    ...(next ? { cursor: next } : {}),
  });
  return (
    <nav aria-label="Paginación" className="mt-6 flex flex-wrap gap-3">
      {cursor && (
        <Link
          href={`${base}?${new URLSearchParams({ ...filters, ...(q ? { q } : {}) })}`}
          className="button button-secondary"
        >
          Primera página
        </Link>
      )}
      {next && (
        <Link href={`${base}?${query}`} className="button button-secondary">
          Más resultados
          <Icon name="arrow" />
        </Link>
      )}
    </nav>
  );
}
export function PortalUnavailable() {
  return (
    <StatePanel
      type="error"
      title="No pudimos cargar esta información"
      description="La información no está disponible en este momento. Vuelve a intentarlo; si el problema continúa, avisa a administración."
    />
  );
}
