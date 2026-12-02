import Link from "next/link";
import { readPrivateApi } from "@/features/auth/server";
import { portalSectionLabels } from "@/features/portal/navigation";
import {
  PortalHeading,
  PortalSearch,
  PortalPagination,
  PortalUnavailable,
  StatusBadge,
} from "@/features/portal/portal-ui";
import { offerPrice } from "@/features/catalog/prices";
import { StudentEnrollmentRequest } from "./student-enrollment-request";
import { isOfferings } from "./server";

export async function StudentOfferings({
  q,
  cursor,
}: {
  q: string;
  cursor?: string;
}) {
  const result = await readPrivateApi(
    `academic/offerings?${new URLSearchParams({ q, ...(cursor ? { cursor } : {}) })}`,
    isOfferings,
  );
  const categories = [
    ...new Set(result.data?.items.map((c) => c.category) ?? []),
  ];
  return (
    <>
      <PortalHeading
        title={portalSectionLabels.offerings}
        description="Consulta precios, solicita una inscripción y revisa la respuesta del docente."
      />
      <div id="solicitudes" className="scroll-mt-24">
        <PortalSearch q={q} placeholder="Buscar materia o categoría" />
      </div>
      {!result.data ? (
        <PortalUnavailable />
      ) : (
        <>
          {!!categories.length && (
            <nav
              className="mb-6 flex flex-wrap gap-2"
              aria-label="Áreas de esta página"
            >
              {categories.map((cat, i) => (
                <a
                  className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-4 text-sm text-brand"
                  key={cat}
                  href={`#oferta-${i}`}
                >
                  {cat}
                </a>
              ))}
            </nav>
          )}
          {!result.data.items.length && (
            <p className="ui-card p-8 text-muted">
              No encontramos materias para esta búsqueda. Prueba con otra
              palabra.
            </p>
          )}
          {categories.map((category, i) => (
            <section
              key={category}
              id={`oferta-${i}`}
              className="mb-8 scroll-mt-24"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-semibold">{category}</h2>
                <Link
                  className="text-link text-sm"
                  href={`/portal/estudiante/oferta?${new URLSearchParams({ q: category })}`}
                >
                  Buscar en esta área →
                </Link>
              </div>
              <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
                {result
                  .data!.items.filter((c) => c.category === category)
                  .map((course) => (
                    <article
                      className="ui-card min-w-0 space-y-3 p-4 sm:p-5"
                      id={`materia-${course.id}`}
                      key={course.id}
                    >
                      <div>
                        <h3 className="text-lg font-semibold">
                          {course.title}
                        </h3>
                        <p className="mt-1 font-semibold tabular-nums text-brand">
                          {offerPrice(course.offers)}
                        </p>
                      </div>
                      <div>
                        {course.enrollmentStatus ? (
                          <>
                            <StatusBadge status={course.enrollmentStatus} />
                            <Link
                              href={`/portal/estudiante/cursos/${course.id}`}
                              className="button button-secondary mt-3 w-full"
                            >
                              Ver mi materia
                            </Link>
                          </>
                        ) : (
                          <StudentEnrollmentRequest course={course} />
                        )}
                      </div>
                      {(course.offers ?? []).some(
                        (offer) => Number(offer.price) > 0,
                      ) && (
                        <Link
                          className="text-link inline-flex min-h-11 items-center"
                          href={`/portal/estudiante/pagos?courseId=${course.id}#planes`}
                        >
                          Ver planes de esta materia
                        </Link>
                      )}
                      {course.description && (
                        <details className="text-sm text-muted">
                          <summary className="min-h-11 cursor-pointer py-3 text-brand">
                            ¿Qué aprenderé?
                          </summary>
                          <p className="whitespace-pre-wrap leading-6">
                            {course.description}
                          </p>
                        </details>
                      )}
                    </article>
                  ))}
              </div>
            </section>
          ))}
          <PortalPagination
            base="/portal/estudiante/oferta"
            q={q}
            cursor={cursor}
            next={result.data.nextCursor}
          />
        </>
      )}
    </>
  );
}
