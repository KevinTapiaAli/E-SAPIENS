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
import { StatePanel } from "@/shared/ui/state-panel";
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
          {categories.length > 1 && (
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
            <StatePanel
              compact
              title="No encontramos materias"
              description={
                q
                  ? "Prueba con otro nombre o categoría."
                  : "Todavía no hay materias en esta página."
              }
              action={
                q || cursor ? (
                  <Link
                    className="button button-secondary"
                    href="/portal/estudiante/oferta"
                  >
                    Ver todas las materias
                  </Link>
                ) : undefined
              }
            />
          )}
          {categories.map((category, i) => (
            <section
              key={category}
              id={`oferta-${i}`}
              className="mb-5 scroll-mt-24"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-semibold">{category}</h2>
                {categories.length > 1 && (
                  <Link
                    className="text-link inline-flex min-h-11 items-center text-sm"
                    href={`/portal/estudiante/oferta?${new URLSearchParams({ q: category })}`}
                  >
                    Buscar en esta área
                  </Link>
                )}
              </div>
              <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
                {result
                  .data!.items.filter((c) => c.category === category)
                  .map((course) => (
                    <article
                      className="ui-card flex min-w-0 flex-col gap-3 p-4 sm:p-5"
                      id={`materia-${course.id}`}
                      key={course.id}
                    >
                      <header>
                        <h3 className="break-words text-lg font-semibold">
                          {course.title}
                        </h3>
                        <p className="mt-1 break-words font-semibold tabular-nums text-brand">
                          {offerPrice(course.offers)}
                        </p>
                      </header>
                      <div className="space-y-2">
                        {course.enrollmentStatus ? (
                          <>
                            <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
                              Matrícula{" "}
                              <StatusBadge status={course.enrollmentStatus} />
                            </p>
                            <Link
                              href={`/portal/estudiante/cursos/${course.id}`}
                              className="button button-primary"
                            >
                              Ver mi materia
                            </Link>
                          </>
                        ) : (
                          <StudentEnrollmentRequest course={course} />
                        )}
                        {(course.offers ?? []).some(
                          (offer) => Number(offer.price) > 0,
                        ) && (
                          <div>
                            <Link
                              className="text-link inline-flex min-h-11 items-center text-sm"
                              href={`/portal/estudiante/pagos?courseId=${course.id}#planes`}
                            >
                              Ver planes de esta materia
                            </Link>
                          </div>
                        )}
                      </div>
                      {course.description && (
                        <details className="mt-auto border-t border-line text-sm text-muted">
                          <summary className="min-h-11 cursor-pointer py-3 text-brand">
                            ¿Qué aprenderé?
                          </summary>
                          <p className="break-words whitespace-pre-wrap leading-6">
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
