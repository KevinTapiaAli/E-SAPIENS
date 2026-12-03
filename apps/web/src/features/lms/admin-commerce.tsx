import Link from "next/link";
import { readPrivateApi } from "@/features/auth/server";
import { formatAccountDate } from "@/features/auth/format-date";
import { getCourses } from "@/features/catalog/api";
import { formatPrice } from "@/features/catalog/prices";
import { isResourceId } from "@/features/classroom/server";
import { PortalHeading } from "@/features/portal/portal-ui";
import { ActionLink } from "@/shared/ui/action-link";
import { StatePanel } from "@/shared/ui/state-panel";
import { isPayments, isPublishedPlans } from "./data";
import { PaymentReview, PlanForm } from "./commerce-forms";

const base = "/portal/administrador/pagos";

export async function AdminCommerce({
  search,
  timeZone,
}: {
  search: { cursor?: string; plans?: string; q?: string };
  timeZone: string;
}) {
  const cursor = isResourceId(search.cursor ?? "") ? search.cursor : undefined;
  const planCursor = isResourceId(search.plans ?? "")
    ? search.plans
    : undefined;
  const q = typeof search.q === "string" ? search.q.trim().slice(0, 100) : "";
  const pageQuery = (cursor?: string) =>
    new URLSearchParams({ limit: "12", ...(cursor ? { cursor } : {}) });
  const [payments, plans, courses] = await Promise.all([
    readPrivateApi(
      `academic/commerce/pending?${pageQuery(cursor)}`,
      isPayments,
    ),
    readPrivateApi(
      `academic/commerce/published-plans?${pageQuery(planCursor)}`,
      isPublishedPlans,
    ),
    getCourses(
      new URLSearchParams({ limit: "24", ...(q ? { q } : {}) }).toString(),
    ),
  ]);
  const href = (
    next: { cursor?: string; plans?: string; q?: string },
    anchor: string,
  ) => {
    const params = new URLSearchParams({
      ...(cursor ? { cursor } : {}),
      ...(planCursor ? { plans: planCursor } : {}),
      ...(q ? { q } : {}),
    });
    for (const [key, value] of Object.entries(next)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    return `${base}${params.size ? `?${params}` : ""}#${anchor}`;
  };
  return (
    <>
      <PortalHeading
        title="Pagos y planes"
        description="Revisa referencias bancarias y publica planes de acceso por materia."
      />
      <nav
        aria-label="Vistas de pagos y planes"
        className="mb-4 flex flex-wrap gap-2"
      >
        <ActionLink href="#revisar-pagos" variant="secondary">
          Pagos por revisar
        </ActionLink>
        <ActionLink href="#gestionar-planes" variant="secondary">
          Planes publicados
        </ActionLink>
      </nav>
      <section
        id="revisar-pagos"
        aria-labelledby="titulo-revisar-pagos"
        className="mb-6 scroll-mt-24"
      >
        <h2 id="titulo-revisar-pagos" className="mb-3 text-xl font-semibold">
          Pagos por revisar
        </h2>
        {!payments.data ? (
          <StatePanel
            as="h3"
            type="error"
            title="No pudimos cargar los pagos"
            description="Vuelve a consultar la bandeja."
            action={
              <ActionLink href={href({ cursor: undefined }, "revisar-pagos")}>
                Consultar pagos
              </ActionLink>
            }
          />
        ) : (
          <>
            {!payments.data.items.length && (
              <StatePanel
                as="h3"
                title="Sin pagos por revisar"
                description="Las referencias de pago pendientes se muestran aquí."
                compact
              />
            )}
            <div className="grid items-start gap-3 md:grid-cols-2">
              {payments.data.items.map((payment) => (
                <article
                  key={payment.id}
                  className="ui-card min-w-0 space-y-1 p-4"
                >
                  <h3 className="break-words font-semibold">
                    Orden #{payment.number} · {payment.amount}{" "}
                    {payment.currency}
                  </h3>
                  <p className="break-words text-sm text-muted">
                    {payment.email}
                  </p>
                  <p className="break-words text-sm">
                    Referencia {payment.reference} · {payment.method}
                  </p>
                  <p className="text-sm text-muted">
                    Vigente hasta el{" "}
                    {formatAccountDate(payment.expiresAt, timeZone)}
                  </p>
                  <PaymentReview id={payment.id} />
                </article>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {cursor && (
                <ActionLink
                  href={href({ cursor: undefined }, "revisar-pagos")}
                  variant="secondary"
                >
                  Primeros pagos
                </ActionLink>
              )}
              {payments.data.nextCursor && (
                <ActionLink
                  href={href(
                    { cursor: payments.data.nextCursor },
                    "revisar-pagos",
                  )}
                  variant="secondary"
                >
                  Más pagos
                </ActionLink>
              )}
            </div>
          </>
        )}
      </section>

      <section
        id="gestionar-planes"
        aria-labelledby="titulo-planes-publicados"
        className="scroll-mt-24"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="titulo-planes-publicados" className="text-xl font-semibold">
            Planes publicados
          </h2>
          <ActionLink href="#publicar-plan">Publicar plan</ActionLink>
        </div>
        {!plans.data ? (
          <StatePanel
            as="h3"
            type="error"
            title="No pudimos cargar los planes"
            description="Vuelve a consultar la lista de planes vigentes."
            action={
              <ActionLink href={href({ plans: undefined }, "gestionar-planes")}>
                Consultar planes
              </ActionLink>
            }
          />
        ) : (
          <>
            {!plans.data.items.length && (
              <StatePanel
                as="h3"
                title="Sin planes publicados"
                description="Publica un plan para ofrecer acceso a una materia."
                compact
              />
            )}
            {!!plans.data.items.length && (
              <ul className="ui-card divide-y divide-line">
                {plans.data.items.map((plan) => (
                  <li
                    key={plan.id}
                    className="grid gap-2 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                  >
                    <div className="min-w-0">
                      <h3 className="break-words font-semibold">{plan.name}</h3>
                      <p className="break-words text-sm text-muted">
                        {plan.courses?.join(" · ") || plan.description}
                      </p>
                    </div>
                    <p className="text-sm text-muted sm:text-right">
                      <strong className="text-ink tabular-nums">
                        {formatPrice(plan.price, plan.currency)}
                      </strong>{" "}
                      · {plan.days} días
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
              {planCursor && (
                <ActionLink
                  href={href({ plans: undefined }, "gestionar-planes")}
                  variant="secondary"
                >
                  Primeros planes
                </ActionLink>
              )}
              {plans.data.nextCursor && (
                <ActionLink
                  href={href(
                    { plans: plans.data.nextCursor },
                    "gestionar-planes",
                  )}
                  variant="secondary"
                >
                  Más planes
                </ActionLink>
              )}
            </div>
          </>
        )}
        <section
          id="publicar-plan"
          aria-labelledby="titulo-publicar-plan"
          className="ui-card mt-5 scroll-mt-24 p-4 sm:p-5"
        >
          <h3 id="titulo-publicar-plan" className="mb-3 text-lg font-semibold">
            Publicar un plan de acceso
          </h3>
          {courses.status !== "ok" ? (
            <StatePanel
              type="error"
              title="No pudimos cargar las materias"
              description="Consulta el catálogo de materias publicadas de nuevo."
              action={
                <ActionLink href={href({ q: undefined }, "publicar-plan")}>
                  Consultar materias
                </ActionLink>
              }
              compact
            />
          ) : (
            <>
              {(q || courses.data.nextCursor) && (
                <form
                  action={`${base}#publicar-plan`}
                  method="get"
                  className="mb-4 flex flex-wrap items-end gap-2"
                  role="search"
                >
                  {cursor && (
                    <input type="hidden" name="cursor" value={cursor} />
                  )}
                  {planCursor && (
                    <input type="hidden" name="plans" value={planCursor} />
                  )}
                  <label className="form-label min-w-0 flex-1">
                    Nombre de materia
                    <input
                      type="search"
                      name="q"
                      defaultValue={q}
                      maxLength={100}
                      className="form-input"
                    />
                  </label>
                  <button className="button button-secondary">
                    Buscar materia
                  </button>
                  {q && (
                    <Link
                      href={href({ q: undefined }, "publicar-plan")}
                      className="text-link inline-flex min-h-11 items-center text-sm"
                    >
                      Limpiar búsqueda
                    </Link>
                  )}
                </form>
              )}
              {courses.data.items.length ? (
                <PlanForm courses={courses.data.items} />
              ) : (
                <StatePanel
                  title="No hay materias publicadas para seleccionar"
                  description="Revisa el catálogo o busca otra materia."
                  action={
                    <ActionLink
                      href="/portal/administrador/cursos"
                      variant="secondary"
                    >
                      Ver materias
                    </ActionLink>
                  }
                  compact
                />
              )}
            </>
          )}
        </section>
      </section>
    </>
  );
}
