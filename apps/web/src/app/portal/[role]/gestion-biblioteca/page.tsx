import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { readPrivateApi } from "@/features/auth/server";
import { isResourceId } from "@/features/classroom/server";
import {
  portalSectionLabels,
  sectionDescriptions,
} from "@/features/portal/navigation";
import {
  PortalHeading,
  PortalPagination,
  PortalUnavailable,
} from "@/features/portal/portal-ui";
import { portalSession } from "@/features/portal/server";
import {
  LIBRARY_ADMIN_PATH,
  LIBRARY_STATES,
  LIBRARY_TYPES,
  libraryState,
} from "@/features/library-admin/library-form-rules";
import { LibraryVisibilityAction } from "@/features/library-admin/library-visibility-action";
import { isManagedLibraryPage } from "@/features/library-admin/server";
import { Badge } from "@/shared/ui/badge";
import { StatePanel } from "@/shared/ui/state-panel";

export const metadata: Metadata = { title: "Biblioteca · Administración" };

export default async function LibraryManagementPage({
  params,
  searchParams,
}: {
  params: Promise<{ role: string }>;
  searchParams: Promise<{ q?: string; estado?: string; cursor?: string }>;
}) {
  const { role } = await params;
  if (role !== "administrador") notFound();
  const user = await portalSession();
  if (!user.permissions.includes("academic.edit")) notFound();
  const filters = await searchParams;
  const q = (filters.q ?? "").trim().slice(0, 100);
  const state = libraryState(filters.estado);
  const cursor = isResourceId(filters.cursor ?? "")
    ? filters.cursor
    : undefined;
  const query = new URLSearchParams({
    state,
    limit: "12",
    ...(q ? { q } : {}),
    ...(cursor ? { cursor } : {}),
  });
  const result = await readPrivateApi(
    `academic/management/library?${query}`,
    isManagedLibraryPage,
  );
  const typeLabel = (type: string) =>
    LIBRARY_TYPES.find((option) => option.value === type)?.label ?? type;
  return (
    <>
      <PortalHeading
        title={portalSectionLabels.libraryManagement}
        description={sectionDescriptions["gestion-biblioteca"]}
        actions={
          <Link
            href={`${LIBRARY_ADMIN_PATH}/nueva`}
            className="button button-primary"
          >
            Nueva ficha
          </Link>
        }
      />
      <form
        method="get"
        className="filter-row mb-6 flex flex-wrap items-end gap-3"
      >
        <label className="form-label min-w-0 grow basis-60">
          Buscar
          <input
            className="form-input"
            name="q"
            defaultValue={q}
            maxLength={100}
            placeholder="Título o descripción"
          />
        </label>
        <label className="form-label min-w-0">
          Estado
          <select name="estado" defaultValue={state} className="form-input">
            {LIBRARY_STATES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <button className="button button-secondary">Buscar</button>
      </form>
      {!result.data ? (
        <PortalUnavailable />
      ) : result.data.items.length === 0 ? (
        <StatePanel
          title={
            q || state !== "todas" ? "Sin resultados" : "Todavía no hay fichas"
          }
          description={
            q || state !== "todas"
              ? "Prueba con otra búsqueda o cambia el filtro de estado."
              : "Crea la primera ficha con Nueva ficha."
          }
        />
      ) : (
        <>
          <ul className="space-y-3" aria-label="Fichas de la biblioteca">
            {result.data.items.map((item) => (
              <li
                key={item.id}
                className="ui-card flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={item.published ? "success" : "neutral"}>
                      {item.published ? "Publicada" : "Oculta"}
                    </Badge>
                    <Badge variant="brand">{typeLabel(item.type)}</Badge>
                    {item.published && !item.publicSheet && (
                      <Badge variant="warning">Ficha restringida</Badge>
                    )}
                  </div>
                  <h2 className="break-words text-base font-semibold">
                    {item.title}
                  </h2>
                  <p className="break-words text-sm text-muted">
                    {[
                      item.authors.join(", ") || "Sin autores",
                      item.year ? String(item.year) : null,
                      item.moduleCount === 1
                        ? "1 módulo la cita"
                        : `${item.moduleCount} módulos la citan`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href={`${LIBRARY_ADMIN_PATH}/${item.id}`}
                    className="button button-secondary"
                    aria-label={`Editar ${item.title}`}
                  >
                    Editar
                  </Link>
                  <LibraryVisibilityAction item={item} />
                  {item.published && item.publicSheet && (
                    <Link
                      href={`/biblioteca/${item.id}`}
                      className="text-link inline-flex min-h-11 items-center"
                      aria-label={`Ver ficha pública de ${item.title}`}
                    >
                      Ver ficha pública
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <PortalPagination
            base={LIBRARY_ADMIN_PATH}
            cursor={cursor}
            next={result.data.nextCursor}
            q={q}
            filters={state === "todas" ? {} : { estado: state }}
          />
        </>
      )}
    </>
  );
}
