import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { readPrivateApi } from "@/features/auth/server";
import { isResourceId } from "@/features/classroom/server";
import { portalSectionLabels } from "@/features/portal/navigation";
import { PortalHeading, PortalUnavailable } from "@/features/portal/portal-ui";
import { portalSession } from "@/features/portal/server";
import { LIBRARY_ADMIN_PATH } from "@/features/library-admin/library-form-rules";
import { LibraryItemForm } from "@/features/library-admin/library-item-form";
import { LibraryVisibilityAction } from "@/features/library-admin/library-visibility-action";
import {
  isLibraryModuleOptions,
  isManagedLibraryItem,
} from "@/features/library-admin/server";
import { Badge } from "@/shared/ui/badge";

export const metadata: Metadata = { title: "Editar ficha · Biblioteca" };

export default async function EditLibraryItemPage({
  params,
  searchParams,
}: {
  params: Promise<{ role: string; itemId: string }>;
  searchParams: Promise<{ creada?: string }>;
}) {
  const { role, itemId } = await params;
  if (role !== "administrador" || !isResourceId(itemId)) notFound();
  const user = await portalSession();
  if (!user.permissions.includes("academic.edit")) notFound();
  const [item, options, { creada }] = await Promise.all([
    readPrivateApi(
      `academic/management/library/${itemId}`,
      isManagedLibraryItem,
    ),
    readPrivateApi(
      "academic/management/library/modules",
      isLibraryModuleOptions,
    ),
    searchParams,
  ]);
  if (item.status === 404) notFound();
  return (
    <>
      <Link
        href={LIBRARY_ADMIN_PATH}
        className="text-link mb-6 inline-flex min-h-11 items-center"
      >
        ← {portalSectionLabels.libraryManagement}
      </Link>
      {!item.data || !options.data ? (
        <PortalUnavailable />
      ) : (
        <>
          <PortalHeading
            title={item.data.title}
            description="Edita los datos, autores, capítulos y bibliografía. Al guardar se reemplaza la ficha completa."
            actions={
              <div className="flex flex-wrap items-center gap-3">
                <Badge variant={item.data.published ? "success" : "neutral"}>
                  {item.data.published ? "Publicada" : "Oculta"}
                </Badge>
                <LibraryVisibilityAction item={item.data} />
                {item.data.published && item.data.publicSheet && (
                  <Link
                    href={`/biblioteca/${item.data.id}`}
                    className="text-link inline-flex min-h-11 items-center"
                  >
                    Ver ficha pública
                  </Link>
                )}
              </div>
            }
          />
          {creada === "1" && (
            <div
              role="status"
              className="mb-6 rounded-xl border border-success bg-success-soft p-4 text-sm text-success"
            >
              Ficha creada.{" "}
              {item.data.published
                ? "Ya aparece en la biblioteca pública."
                : "Queda oculta hasta que la publiques."}
            </div>
          )}
          {item.data.published && !item.data.publicSheet && (
            <p className="mb-6 rounded-xl border border-warning bg-warning-soft p-4 text-sm text-warning">
              Esta ficha está marcada como restringida: aunque esté publicada,
              no aparece en la biblioteca pública.
            </p>
          )}
          <section className="ui-card max-w-4xl p-4 sm:p-8">
            {/* key: al publicar u ocultar desde el encabezado, la casilla se actualiza. */}
            <LibraryItemForm
              key={String(item.data.published)}
              item={item.data}
              options={options.data}
            />
          </section>
        </>
      )}
    </>
  );
}
