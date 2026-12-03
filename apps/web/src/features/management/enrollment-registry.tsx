import Link from "next/link";
import type {
  AcademicEnrollment,
  PublicPage,
  SessionUser,
} from "@esapiens/contracts";
import { readPrivateApi } from "@/features/auth/server";
import { formatAccountDate } from "@/features/auth/format-date";
import { AcademicOperationForm } from "@/features/portal/academic-operation-form";
import { CourseChoice } from "@/features/portal/course-choice";
import { isAcademicEnrollments } from "@/features/portal/server";
import {
  PortalHeading,
  PortalPagination,
  StatusBadge,
} from "@/features/portal/portal-ui";
import { isResourceId } from "@/features/classroom/server";
import { StatePanel } from "@/shared/ui/state-panel";
import { ActionLink } from "@/shared/ui/action-link";
import { ExcelDownload } from "./excel-download";

const base = "/portal/administrador/matriculas";
export type EnrollmentFilters = Partial<
  Record<
    | "q"
    | "courseId"
    | "state"
    | "from"
    | "to"
    | "sort"
    | "direction"
    | "cursor",
    string
  >
>;
const isPage = (
  value: unknown,
): value is PublicPage<AcademicEnrollment> & { total: number } =>
  isAcademicEnrollments(value) &&
  "total" in value &&
  typeof value.total === "number" &&
  Number.isInteger(value.total) &&
  value.total >= 0;

export async function EnrollmentRegistry({
  user,
  filters,
}: {
  user: SessionUser;
  filters: EnrollmentFilters;
}) {
  const query = new URLSearchParams({ sort: "date", direction: "desc" });
  for (const key of [
    "q",
    "courseId",
    "state",
    "from",
    "to",
    "sort",
    "direction",
  ] as const) {
    const value = filters[key];
    if (typeof value === "string" && value) query.set(key, value);
  }
  const pageQuery = new URLSearchParams(query);
  const cursor =
    typeof filters.cursor === "string" && isResourceId(filters.cursor)
      ? filters.cursor
      : undefined;
  if (cursor) pageQuery.set("cursor", cursor);
  const result = await readPrivateApi(
    `academic/enrollments?${pageQuery}`,
    isPage,
  );
  const { data } = result;
  const from = query.get("from") ?? "";
  const to = query.get("to") ?? "";
  return (
    <>
      <PortalHeading
        title="Matrículas y acceso"
        description="Consulta matrículas por materia, estado y fecha de registro. Abre una fila para gestionar sus autorizaciones."
      />
      {user.permissions.includes("academic.enroll") && (
        <AcademicOperationForm operation="enrollments" />
      )}
      <form
        method="get"
        action={base}
        aria-label="Filtrar matrículas"
        className="ui-card mb-5 grid items-end gap-4 p-4 sm:grid-cols-2 sm:p-6 xl:grid-cols-3"
      >
        <div className="sm:col-span-2 xl:col-span-3">
          <CourseChoice
            role="administrador"
            value={query.get("courseId") ?? undefined}
          />
        </div>
        <label className="form-label">
          Estudiante o materia
          <input
            name="q"
            type="search"
            className="form-input"
            defaultValue={query.get("q") ?? ""}
            maxLength={100}
          />
        </label>
        <label className="form-label">
          Estado de matrícula
          <select
            className="form-input"
            name="state"
            defaultValue={query.get("state") ?? "todos"}
          >
            <option value="todos">Todos los estados</option>
            <option value="activa">Activa</option>
            <option value="suspendida">Suspendida</option>
            <option value="abandonada">Abandonada</option>
            <option value="cancelada">Cancelada</option>
          </select>
        </label>
        <label className="form-label">
          Desde (UTC)
          <input
            name="from"
            type="date"
            className="form-input"
            defaultValue={from}
            min="2000-01-01"
            max="2099-12-31"
          />
        </label>
        <label className="form-label">
          Hasta (UTC)
          <input
            name="to"
            type="date"
            className="form-input"
            defaultValue={to}
            min="2000-01-01"
            max="2099-12-31"
          />
        </label>
        <label className="form-label">
          Ordenar por
          <select
            className="form-input"
            name="sort"
            defaultValue={query.get("sort") ?? "date"}
          >
            <option value="date">Fecha de matrícula</option>
            <option value="student">Estudiante</option>
            <option value="course">Materia</option>
          </select>
        </label>
        <label className="form-label">
          Dirección
          <select
            className="form-input"
            name="direction"
            defaultValue={query.get("direction") ?? "desc"}
          >
            <option value="desc">Descendente</option>
            <option value="asc">Ascendente</option>
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2 xl:col-span-3">
          <button className="button button-primary" type="submit">
            Aplicar filtros
          </button>
          <Link
            href={base}
            className="text-link inline-flex min-h-11 items-center text-sm"
          >
            Limpiar filtros
          </Link>
        </div>
      </form>
      {!data ? (
        <StatePanel
          type="error"
          title={
            result.status === 400
              ? "Revisa los filtros de matrícula"
              : "No pudimos consultar las matrículas"
          }
          description="El último día debe ser igual o posterior al primero. Comprueba el filtro y vuelve a consultar."
          action={<ActionLink href={base}>Restablecer filtros</ActionLink>}
        />
      ) : (
        <section aria-label="Registro de matrículas">
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <div>
              <p className="text-sm font-semibold tabular-nums">
                {data.total} {data.total === 1 ? "matrícula" : "matrículas"}
              </p>
              <p className="text-xs text-muted">
                {from || to
                  ? [from && `Desde ${from}`, to && `Hasta ${to}`]
                      .filter(Boolean)
                      .join(" · ") + " · UTC"
                  : "Todas las fechas de registro · UTC"}
              </p>
            </div>
            <ExcelDownload
              kind="matriculas"
              filterQuery={query.toString()}
              label="Exportar matrículas a Excel"
            />
          </div>
          {data.items.length === 0 ? (
            <StatePanel
              title="Sin matrículas para mostrar"
              description="Amplía el período o cambia la materia o el estado para consultar otros registros."
            />
          ) : (
            <div className="ui-card overflow-hidden">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">
                  Matrículas con los filtros aplicados
                </caption>
                <thead className="border-b border-line bg-surface-soft text-muted">
                  <tr>
                    <th scope="col" className="px-4 py-3">
                      Estudiante
                    </th>
                    <th scope="col" className="hidden px-4 py-3 md:table-cell">
                      Materia
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Estado
                    </th>
                    <th scope="col" className="hidden px-4 py-3 md:table-cell">
                      Fecha UTC
                    </th>
                    <th scope="col" className="hidden px-4 py-3 lg:table-cell">
                      Motivo
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.items.map((row) => (
                    <tr key={row.id}>
                      <th
                        scope="row"
                        className="px-4 py-3 text-left align-top font-normal"
                      >
                        <Link
                          className="text-link block font-semibold"
                          href={`${base}/${row.id}`}
                        >
                          {row.student}
                        </Link>
                        <span className="block text-xs text-muted md:hidden">
                          {row.course}
                        </span>
                        <time
                          className="block text-xs text-muted md:hidden"
                          dateTime={row.enrolledAt}
                        >
                          {formatAccountDate(row.enrolledAt, "UTC")}
                        </time>
                      </th>
                      <td className="hidden px-4 py-3 md:table-cell">
                        {row.course}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="hidden px-4 py-3 md:table-cell">
                        <time dateTime={row.enrolledAt}>
                          {formatAccountDate(row.enrolledAt, "UTC")}
                        </time>
                      </td>
                      <td className="hidden max-w-64 px-4 py-3 text-muted lg:table-cell">
                        {row.reason ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <PortalPagination
            base={base}
            filters={Object.fromEntries(query)}
            cursor={cursor}
            next={data.nextCursor}
          />
        </section>
      )}
    </>
  );
}
