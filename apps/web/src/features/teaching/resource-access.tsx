import Link from "next/link";
import { notFound } from "next/navigation";
import type {
  ResourceKind,
  SessionUser,
  TeachingResourceAccess,
} from "@esapiens/contracts";
import { readPrivateApi } from "@/features/auth/server";
import { formatAccountDate } from "@/features/auth/format-date";
import { isResourceId } from "@/features/classroom/server";
import { PortalHeading, PortalUnavailable } from "@/features/portal/portal-ui";
import { portalRequestTime } from "@/features/portal/server";
import { isRecord } from "@/shared/api/public-api";
import { ResourceGrantForm } from "./forms";

const isKind = (value: unknown): value is ResourceKind =>
  value === "material" || value === "tarea";
const label = { material: "Material", tarea: "Tarea" };

function isResourceAccess(value: unknown): value is TeachingResourceAccess {
  if (!isRecord(value) || typeof value.course !== "string") return false;
  return (
    Array.isArray(value.resources) &&
    value.resources.every(
      (item: unknown) =>
        isRecord(item) &&
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        isKind(item.kind),
    ) &&
    Array.isArray(value.enrollments) &&
    value.enrollments.every(
      (item: unknown) =>
        isRecord(item) &&
        typeof item.id === "string" &&
        typeof item.student === "string",
    ) &&
    (value.selected === null ||
      (isRecord(value.selected) &&
        typeof value.selected.id === "string" &&
        typeof value.selected.title === "string" &&
        typeof value.selected.student === "string" &&
        typeof value.selected.published === "boolean" &&
        typeof value.selected.moduleAvailable === "boolean" &&
        typeof value.selected.individual === "boolean" &&
        typeof value.selected.allowLate === "boolean" &&
        (value.selected.dueAt === null ||
          typeof value.selected.dueAt === "string")))
  );
}

export function ResourceAccessLink({
  courseId,
  resource,
  enrollmentId,
}: {
  courseId: string;
  resource?: { kind: ResourceKind; id: string };
  enrollmentId?: string;
}) {
  const query = new URLSearchParams();
  if (resource) query.set("resource", `${resource.kind}:${resource.id}`);
  if (enrollmentId) query.set("enrollmentId", enrollmentId);
  return (
    <Link
      className="button button-secondary"
      href={`/portal/docente/cursos/${courseId}/acceso${query.size ? `?${query}` : ""}`}
    >
      Gestionar acceso
    </Link>
  );
}

export type ResourceAccessFilters = {
  resource?: string;
  enrollmentId?: string;
  q?: string;
  resourceQ?: string;
};

export async function ResourceAccessPage({
  courseId,
  user,
  filters,
}: {
  courseId: string;
  user: SessionUser;
  filters: ResourceAccessFilters;
}) {
  if (!user.permissions.includes("teaching.manage")) notFound();
  const [rawKind, rawResourceId] =
    typeof filters.resource === "string" ? filters.resource.split(":") : [];
  const selection =
    isKind(rawKind) && isResourceId(rawResourceId ?? "")
      ? { kind: rawKind, resourceId: rawResourceId }
      : undefined;
  const enrollmentId = isResourceId(filters.enrollmentId ?? "")
    ? filters.enrollmentId
    : undefined;
  const q = typeof filters.q === "string" ? filters.q.slice(0, 100) : "";
  const resourceQ =
    typeof filters.resourceQ === "string"
      ? filters.resourceQ.slice(0, 100)
      : "";
  const query = new URLSearchParams({
    q,
    resourceQ,
    ...selection,
    ...(enrollmentId ? { enrollmentId } : {}),
  });
  const path = `teaching/${courseId}/resource-access`;
  const result = await readPrivateApi(
    `academic/${path}?${query}`,
    isResourceAccess,
  );
  if (result.status === 403 || result.status === 404) notFound();
  if (!result.data) return <PortalUnavailable />;
  const { course, resources, enrollments, selected } = result.data;
  const access =
    selected &&
    (!selected.moduleAvailable
      ? "Requiere autorización del módulo"
      : selected.published
        ? "Publicado para la materia"
        : selected.individual
          ? "Habilitado para esta matrícula"
          : "Bloqueado para esta matrícula");
  const closed =
    selected?.dueAt &&
    !selected.allowLate &&
    Date.parse(selected.dueAt) < portalRequestTime();
  return (
    <>
      <Link
        className="text-link mb-3 inline-flex min-h-11 items-center"
        href={`/portal/docente/cursos/${courseId}`}
      >
        ← Volver a la materia
      </Link>
      <PortalHeading title="Gestionar acceso" description={course} />
      <form
        method="get"
        className="ui-card grid gap-3 p-4 sm:grid-cols-2"
        aria-label="Seleccionar recurso y matrícula"
      >
        <label className="form-label min-w-0">
          Buscar recurso
          <input
            type="search"
            name="resourceQ"
            className="form-input"
            maxLength={100}
            defaultValue={resourceQ}
          />
        </label>
        <label className="form-label min-w-0">
          Buscar estudiante
          <input
            type="search"
            name="q"
            className="form-input"
            maxLength={100}
            defaultValue={q}
          />
        </label>
        <label className="form-label min-w-0">
          Recurso
          <select
            name="resource"
            className="form-input w-full min-w-0"
            defaultValue={
              selection ? `${selection.kind}:${selection.resourceId}` : ""
            }
          >
            <option value="">Elige un recurso</option>
            {resources.map((item) => (
              <option
                key={`${item.kind}:${item.id}`}
                value={`${item.kind}:${item.id}`}
              >
                {label[item.kind]} · {item.title}
              </option>
            ))}
          </select>
        </label>
        <label className="form-label min-w-0">
          Estudiante
          <select
            name="enrollmentId"
            className="form-input w-full min-w-0"
            defaultValue={enrollmentId ?? ""}
          >
            <option value="">Elige una matrícula</option>
            {enrollments.map((item) => (
              <option key={item.id} value={item.id}>
                {item.student}
              </option>
            ))}
          </select>
        </label>
        <button className="button button-primary justify-self-start">
          Consultar acceso
        </button>
      </form>
      {selected && selection && enrollmentId && (
        <section
          aria-label="Estado de acceso"
          className="ui-card mt-4 space-y-2 p-4 sm:p-5"
        >
          <h2 className="text-lg font-semibold">{selected.title}</h2>
          <p className="text-sm">
            {course} · {selected.student}
          </p>
          <p className="font-semibold text-ink" role="status">
            {access}
          </p>
          {selected.dueAt && selection.kind === "tarea" && (
            <div className="rounded-lg bg-surface-soft p-3 text-sm">
              <h3 className="font-semibold">Plazo de entrega</h3>
              <p className="mt-1 text-muted">
                Fecha límite {formatAccountDate(selected.dueAt, user.timeZone)}.{" "}
                {closed
                  ? "Plazo cerrado."
                  : selected.allowLate
                    ? "La tarea admite entregas tardías."
                    : "La entrega está abierta hasta esa fecha."}
              </p>
              <Link
                href={`/portal/docente/cursos/${courseId}/tareas/${selection.resourceId}`}
                className="text-link mt-1 inline-flex min-h-11 items-center"
              >
                Ir a la tarea para editar el plazo
              </Link>
            </div>
          )}
          {!selected.moduleAvailable && (
            <p className="text-sm text-muted">
              Administración puede revisar la vigencia y los requisitos del
              módulo.
            </p>
          )}
          {selected.moduleAvailable && !selected.published && (
            <ResourceGrantForm
              key={`${selection.resourceId}:${enrollmentId}`}
              path={path}
              selection={{ ...selection, enrollmentId }}
              granted={selected.individual}
            />
          )}
        </section>
      )}
      {!selected && selection && enrollmentId && (
        <p className="mt-4 text-sm text-muted">
          Selecciona un recurso y una matrícula de esta materia.
        </p>
      )}
    </>
  );
}
