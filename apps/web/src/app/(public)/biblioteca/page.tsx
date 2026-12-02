import type { Metadata } from "next";
import Link from "next/link";
import { getLibrary } from "@/features/library/api";
import { LibraryResourceCard } from "@/features/library/library-resource-card";
import { SectionHeading } from "@/shared/ui/section-heading";
import { StatePanel } from "@/shared/ui/state-panel";
import {
  CatalogSearch,
  CatalogPagination,
  catalogQuery,
  readSearchParams,
  type CatalogSearchParams,
} from "@/shared/ui/catalog-search";

export const metadata: Metadata = { title: "Biblioteca" };
export default async function LibraryPage({
  searchParams,
}: {
  searchParams: CatalogSearchParams;
}) {
  const { q, cursor } = readSearchParams(await searchParams);
  const result = await getLibrary(catalogQuery(q, cursor));
  return (
    <main tabIndex={-1} id="main-content" className="min-h-[65vh]">
      <section className="page-hero">
        <div className="page-shell py-6 sm:py-8">
          <SectionHeading
            as="h1"
            title="Biblioteca"
            description="Busca fichas bibliográficas por título o tema."
          />
        </div>
      </section>
      <section
        aria-label="Fichas de biblioteca"
        className="page-shell py-5 sm:py-8"
      >
        <CatalogSearch
          action="/biblioteca"
          q={q}
          label="Buscar en la biblioteca"
        />
        {result.status !== "ok" ? (
          <StatePanel
            type="error"
            title={
              result.status === "invalid-query"
                ? "Revisa tu búsqueda"
                : "No pudimos cargar la biblioteca"
            }
            description={
              result.status === "invalid-query"
                ? "Utiliza hasta 100 caracteres o vuelve al inicio de la biblioteca."
                : "Inténtalo nuevamente en unos instantes."
            }
            action={
              <Link
                href="/biblioteca"
                className="text-link inline-flex min-h-11 items-center"
              >
                Volver a la biblioteca
              </Link>
            }
          />
        ) : result.data.items.length === 0 ? (
          <StatePanel
            title={
              q
                ? "No encontramos material con esa búsqueda"
                : "Todavía no hay fichas en esta página"
            }
            description="Prueba con otro título o vuelve al inicio de la biblioteca."
            action={
              <Link
                href="/biblioteca"
                className="text-link inline-flex min-h-11 items-center"
              >
                Ver biblioteca
              </Link>
            }
          />
        ) : (
          <>
            <p className="mb-3 break-words text-sm text-muted">
              {result.data.items.length} fichas en esta página
              {q ? ` para “${q}”` : ""}.
            </p>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {result.data.items.map((item) => (
                <LibraryResourceCard key={item.id} resource={item} />
              ))}
            </div>
            <CatalogPagination
              path="/biblioteca"
              q={q}
              cursor={cursor}
              nextCursor={result.data.nextCursor}
            />
          </>
        )}
      </section>
    </main>
  );
}
