import Link from "next/link";
import { readPrivateApi } from "@/features/auth/server";
import { formatPrice } from "@/features/catalog/prices";
import { formatAccessTime } from "@/features/classroom/format-time";
import { isResourceId } from "@/features/classroom/server";
import { portalSectionLabels } from "@/features/portal/navigation";
import { portalRequestTime } from "@/features/portal/server";
import { PortalHeading, StatusBadge } from "@/features/portal/portal-ui";
import { StatePanel } from "@/shared/ui/state-panel";
import { BuyPlan, PaymentForm } from "./commerce-forms";
import { isOrders, isPlans } from "./data";

const base = "/portal/estudiante";

export async function StudentCommerce({
  search,
  timeZone,
}: {
  search: { cursor?: string; orders?: string; courseId?: string };
  timeZone: string;
}) {
  const cursor = isResourceId(search.cursor ?? "") ? search.cursor : undefined;
  const ordersCursor = isResourceId(search.orders ?? "")
    ? search.orders
    : undefined;
  const courseId = isResourceId(search.courseId ?? "")
    ? search.courseId
    : undefined;
  const courseFilter: Record<string, string> = courseId ? { courseId } : {};
  const listQuery = (position?: string) =>
    new URLSearchParams({
      limit: "12",
      ...courseFilter,
      ...(position ? { cursor: position } : {}),
    });
  const pageHref = (
    section: "planes" | "mis-compras",
    planPosition?: string,
    orderPosition?: string,
  ) => {
    const params = new URLSearchParams({
      ...courseFilter,
      ...(planPosition ? { cursor: planPosition } : {}),
      ...(orderPosition ? { orders: orderPosition } : {}),
    });
    return `${base}/pagos${params.size ? `?${params}` : ""}#${section}`;
  };
  const [plans, orders] = await Promise.all([
    readPrivateApi(`academic/commerce/plans?${listQuery(cursor)}`, isPlans),
    readPrivateApi(
      `academic/commerce/orders?${listQuery(ordersCursor)}`,
      isOrders,
    ),
  ]);
  const instructions = plans.data?.instructions;
  const now = portalRequestTime();

  return (
    <>
      <PortalHeading
        title="Planes y mis compras"
        description="Compara los planes de acceso y consulta el estado de tus órdenes."
      />
      <nav
        aria-label="Vistas de pagos"
        className="mb-5 flex flex-wrap items-center gap-2"
      >
        <Link href="#planes" className="button button-secondary">
          Planes disponibles
        </Link>
        <Link href="#mis-compras" className="button button-secondary">
          Ver mis compras
        </Link>
        {courseId && (
          <Link
            href={`${base}/pagos#planes`}
            className="text-link inline-flex min-h-11 items-center px-2 text-sm"
          >
            Quitar filtro de materia
          </Link>
        )}
      </nav>

      <section
        id="planes"
        aria-labelledby="planes-titulo"
        className="space-y-3"
      >
        <h2 id="planes-titulo" className="text-xl font-semibold">
          Planes disponibles
        </h2>
        {instructions === null ? (
          <div className="rounded-xl border border-line bg-surface-soft p-4 text-sm">
            <h3 className="font-semibold">Pagos deshabilitados</h3>
            <p className="mt-1 text-muted">
              La institución todavía no habilitó las órdenes ni el registro de
              pagos.
            </p>
            <Link
              href="#mis-compras"
              className="text-link inline-flex min-h-11 items-center"
            >
              Ver mis compras
            </Link>
          </div>
        ) : (
          instructions && (
            <details className="ui-card px-4">
              <summary className="min-h-11 cursor-pointer py-3 font-semibold text-brand">
                Instrucciones de pago
              </summary>
              <p className="break-words whitespace-pre-wrap pb-4 text-sm text-muted">
                {instructions}
              </p>
            </details>
          )
        )}
        {!plans.data ? (
          <StatePanel
            as="h3"
            compact
            type="error"
            title="No pudimos cargar los planes"
            description="Vuelve a intentarlo para consultar los planes disponibles."
            action={
              <a
                className="button button-secondary"
                href={pageHref("planes", cursor, ordersCursor)}
              >
                Reintentar planes
              </a>
            }
          />
        ) : plans.data.items.length === 0 ? (
          <StatePanel
            as="h3"
            compact
            title="Aún no hay planes publicados"
            description="Puedes consultar las materias y sus opciones de inscripción."
            action={
              <Link href={`${base}/oferta`} className="button button-secondary">
                {portalSectionLabels.offerings}
              </Link>
            }
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {plans.data.items.map((plan) => (
              <article
                className="ui-card flex min-w-0 flex-col gap-2 p-4 sm:p-5"
                key={plan.id}
              >
                <h3 className="break-words text-lg font-semibold">
                  {plan.name}
                </h3>
                {!!plan.courses?.length && (
                  <p className="break-words text-sm text-muted">
                    {plan.courses.join(" · ")}
                  </p>
                )}
                {plan.description &&
                  !plan.courses?.includes(plan.description) && (
                    <p className="break-words text-sm text-muted">
                      {plan.description}
                    </p>
                  )}
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <strong className="text-lg tabular-nums text-brand">
                    {Number(plan.price) === 0
                      ? "Gratis"
                      : formatPrice(plan.price, plan.currency)}
                  </strong>
                  <span className="text-sm text-muted">
                    {plan.days} días de acceso
                  </span>
                </div>
                {Number(plan.price) === 0 ? (
                  <div className="mt-auto pt-2">
                    <Link
                      href={`${base}/oferta?${new URLSearchParams({ q: plan.courses?.[0] ?? "" })}#solicitudes`}
                      className="button button-primary"
                    >
                      Consultar inscripción
                    </Link>
                  </div>
                ) : instructions ? (
                  <div className="mt-auto pt-2">
                    <BuyPlan
                      id={plan.id}
                      price={plan.price}
                      currency={plan.currency}
                      enabled
                    />
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        )}
        {(cursor || plans.data?.nextCursor) && (
          <nav aria-label="Páginas de planes" className="flex flex-wrap gap-2">
            {cursor && (
              <Link
                href={pageHref("planes", undefined, ordersCursor)}
                className="button button-secondary"
              >
                Primeros planes
              </Link>
            )}
            {plans.data?.nextCursor && (
              <Link
                href={pageHref("planes", plans.data.nextCursor, ordersCursor)}
                className="button button-secondary"
              >
                Más planes
              </Link>
            )}
          </nav>
        )}
      </section>

      <section
        id="mis-compras"
        aria-labelledby="mis-compras-titulo"
        className="mt-7 space-y-3"
      >
        <h2 id="mis-compras-titulo" className="text-xl font-semibold">
          Mis compras
        </h2>
        {!orders.data ? (
          <StatePanel
            as="h3"
            compact
            type="error"
            title="No pudimos cargar tus compras"
            description="Vuelve a intentarlo para consultar tus órdenes."
            action={
              <a
                className="button button-secondary"
                href={pageHref("mis-compras", cursor, ordersCursor)}
              >
                Reintentar compras
              </a>
            }
          />
        ) : orders.data.items.length === 0 ? (
          <StatePanel
            as="h3"
            compact
            title="Todavía no tienes compras"
            description={
              courseId
                ? "No hay órdenes en esta materia."
                : "Las órdenes que crees aparecerán aquí."
            }
            action={
              <Link href="#planes" className="button button-secondary">
                Ver planes disponibles
              </Link>
            }
          />
        ) : (
          orders.data.items.map((order) => {
            const expired =
              order.status === "pendiente" &&
              Date.parse(order.expiresAt) <= now;
            return (
              <article key={order.id} className="ui-card space-y-3 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="break-words text-lg font-semibold">
                    Orden #{order.number}
                  </h3>
                  <StatusBadge status={expired ? "vencida" : order.status} />
                </div>
                <div>
                  {!!order.courses?.length && (
                    <p className="break-words text-sm text-muted">
                      {order.courses.join(" · ")}
                    </p>
                  )}
                  {order.planDetails?.length ? (
                    <ul className="break-words">
                      {order.planDetails.map((plan, index) => (
                        <li key={`${index}-${plan.name}`}>
                          <strong className="font-semibold">{plan.name}</strong>{" "}
                          <span className="text-sm text-muted">
                            · {plan.days} días de acceso
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="break-words font-semibold">
                      {order.description}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <strong className="text-lg tabular-nums text-brand">
                    {formatPrice(order.total, order.currency)}
                  </strong>
                  <span className="text-sm text-muted">Importe registrado</span>
                  {order.paymentStatus && (
                    <span className="text-sm font-semibold">
                      Pago {order.paymentStatus}
                    </span>
                  )}
                </div>
                {order.status === "pendiente" && (
                  <p className="text-sm text-muted">
                    {expired ? "Venció el" : "Vence el"}{" "}
                    <time dateTime={order.expiresAt}>
                      {formatAccessTime(order.expiresAt, timeZone)}
                    </time>
                  </p>
                )}
                {order.reviewReason && (
                  <p className="break-words text-sm">
                    <strong>Motivo de revisión</strong> {order.reviewReason}
                  </p>
                )}
                {order.paymentStatus === "pendiente" && (
                  <p className="text-sm text-muted">
                    Administración verificará la referencia antes de habilitar
                    el acceso.
                  </p>
                )}
                {!!instructions &&
                  !expired &&
                  order.status === "pendiente" &&
                  order.paymentStatus !== "pendiente" &&
                  order.paymentStatus !== "confirmado" && (
                    <PaymentForm id={order.id} />
                  )}
                {order.status === "pagada" && (
                  <Link
                    href={`${base}/cursos`}
                    className="text-link inline-flex min-h-11 items-center"
                  >
                    {portalSectionLabels.myCourses}
                  </Link>
                )}
              </article>
            );
          })
        )}
        {(ordersCursor || orders.data?.nextCursor) && (
          <nav aria-label="Páginas de compras" className="flex flex-wrap gap-2">
            {ordersCursor && (
              <Link
                href={pageHref("mis-compras", cursor)}
                className="button button-secondary"
              >
                Primeras compras
              </Link>
            )}
            {orders.data?.nextCursor && (
              <Link
                href={pageHref("mis-compras", cursor, orders.data.nextCursor)}
                className="button button-secondary"
              >
                Más compras
              </Link>
            )}
          </nav>
        )}
      </section>
    </>
  );
}
