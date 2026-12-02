import Link from "next/link";
import { notFound } from "next/navigation";
import {
  portalSession,
  isAcademicCourses,
  portalRequestTime,
} from "@/features/portal/server";
import {
  portalNavigation,
  portalSectionLabels,
} from "@/features/portal/navigation";
import { readPrivateApi } from "@/features/auth/server";
import {
  PortalHeading,
  PortalUnavailable,
  StatusBadge,
} from "@/features/portal/portal-ui";
import { formatPrice } from "@/features/catalog/prices";
import { isPlans, isOrders, isPayments } from "@/features/lms/data";
import {
  BuyPlan,
  PaymentForm,
  PaymentReview,
  PlanForm,
} from "@/features/lms/commerce-forms";
import { isResourceId } from "@/features/classroom/server";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ role: string }>;
  searchParams: Promise<{
    cursor?: string;
    orders?: string;
    q?: string;
    courseId?: string;
  }>;
}) {
  const { role } = await params;
  if (role !== "administrador" && role !== "estudiante") notFound();
  const user = await portalSession();
  if (!portalNavigation(role, user).some((n) => n.section === "pagos"))
    notFound();
  const search = await searchParams;
  const cursor = isResourceId(search.cursor ?? "") ? search.cursor : undefined;
  const ordersCursor = isResourceId(search.orders ?? "")
    ? search.orders
    : undefined;
  const query = typeof search.q === "string" ? search.q.slice(0, 100) : "";
  if (role === "administrador") {
    const [payments, courses] = await Promise.all([
      readPrivateApi(
        `academic/commerce/pending?limit=12${cursor ? `&cursor=${cursor}` : ""}`,
        isPayments,
      ),
      readPrivateApi(
        `academic/courses?role=administrador&limit=24&q=${encodeURIComponent(query)}`,
        isAcademicCourses,
      ),
    ]);
    if (!payments.data || !courses.data) return <PortalUnavailable />;
    return (
      <>
        <PortalHeading
          title="Pagos y planes"
          description="Verifica el ingreso en el banco antes de aprobar. Confirmar registra los accesos de forma transaccional."
        />
        <section className="space-y-4" aria-label="Pagos pendientes">
          {payments.data.items.length === 0 && (
            <p>No hay pagos pendientes de revisión.</p>
          )}
          {payments.data.items.map((p) => (
            <article key={p.id} className="ui-card p-5">
              <h2 className="text-xl font-semibold">
                Orden #{p.number} · {p.amount} {p.currency}
              </h2>
              <p>{p.email}</p>
              <p>
                Referencia: {p.reference} · {p.method}
              </p>
              <p className="text-sm text-muted">
                Vigencia:{" "}
                {new Date(p.expiresAt).toLocaleString("es-BO", {
                  timeZone: "America/La_Paz",
                })}
              </p>
              <PaymentReview id={p.id} />
            </article>
          ))}
          {payments.data.nextCursor && (
            <Link
              className="button button-secondary"
              href={`?cursor=${payments.data.nextCursor}`}
            >
              Siguiente página de pagos
            </Link>
          )}
          {cursor && (
            <Link className="text-link" href="?">
              Volver al inicio de la bandeja
            </Link>
          )}
        </section>
        <section
          id="gestionar-planes"
          className="ui-card mt-8 scroll-mt-24 p-5"
        >
          <h2 className="mb-4 text-xl font-semibold">
            Publicar un plan de acceso
          </h2>
          <form className="mb-4 flex gap-2">
            <label className="form-label flex-1">
              Buscar materia
              <input
                name="q"
                defaultValue={query}
                maxLength={100}
                className="form-input"
              />
            </label>
            <button className="button button-secondary">Buscar</button>
          </form>
          <p className="mb-3 text-sm text-muted">
            Se muestran hasta 24 coincidencias; busca por título para localizar
            otra materia.
          </p>
          <PlanForm
            courses={courses.data.items.filter((c) => c.status === "publicado")}
          />
        </section>
      </>
    );
  }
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
  const purchasePage = (planPosition?: string, orderPosition?: string) =>
    new URLSearchParams({
      ...courseFilter,
      ...(planPosition ? { cursor: planPosition } : {}),
      ...(orderPosition ? { orders: orderPosition } : {}),
    });
  const [plans, orders] = await Promise.all([
    readPrivateApi(`academic/commerce/plans?${listQuery(cursor)}`, isPlans),
    readPrivateApi(
      `academic/commerce/orders?${listQuery(ordersCursor)}`,
      isOrders,
    ),
  ]);
  if (!plans.data || !orders.data) return <PortalUnavailable />;
  const paymentsEnabled = !!plans.data.instructions;
  return (
    <>
      <PortalHeading
        title="Planes y mis compras"
        description="Elige un plan, realiza el pago institucional y registra su referencia. El acceso se habilita después de la revisión."
      />
      <details open={!paymentsEnabled} className="ui-card mb-4 px-4">
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">
          Instrucciones de pago
        </summary>
        <p className="pb-4 whitespace-pre-wrap text-sm text-muted">
          {plans.data.instructions ??
            "La institución aún no habilitó los pagos. Consulta con administración."}
        </p>
      </details>
      {courseId && (
        <Link
          className="text-link mb-3 inline-flex min-h-11 items-center"
          href="/portal/estudiante/pagos"
        >
          Mostrar planes y compras de todas las materias
        </Link>
      )}
      <section
        id="planes"
        aria-label="Planes disponibles"
        className="grid gap-4 scroll-mt-24 sm:grid-cols-2"
      >
        {plans.data.items.length === 0 && <p>Aún no hay planes publicados.</p>}
        {plans.data.items.map((p) => (
          <article className="ui-card space-y-2 p-4 sm:p-5" key={p.id}>
            <p className="text-sm font-medium text-muted break-words">
              {p.courses?.join(" · ")}
            </p>
            <h2 className="text-lg font-semibold">{p.name}</h2>
            <p className="font-semibold tabular-nums text-brand">
              {Number(p.price) === 0
                ? "Gratis"
                : formatPrice(p.price, p.currency)}{" "}
              · {p.days} días
            </p>
            <p className="text-sm text-muted">{p.description}</p>
            {Number(p.price) > 0 ? (
              <BuyPlan
                id={p.id}
                price={p.price}
                currency={p.currency}
                enabled={paymentsEnabled}
              />
            ) : (
              <Link
                className="text-link inline-flex min-h-11 items-center"
                href={`/portal/estudiante/oferta?${new URLSearchParams({ q: p.courses?.[0] ?? "" })}#solicitudes`}
              >
                Consultar inscripción
              </Link>
            )}
          </article>
        ))}
      </section>
      {plans.data.nextCursor && (
        <Link
          className="button button-secondary mt-4"
          href={`?${purchasePage(plans.data.nextCursor, ordersCursor)}#planes`}
        >
          Más planes
        </Link>
      )}
      <section
        id="mis-compras"
        className="mt-6 space-y-3 scroll-mt-24"
        aria-label="Mis compras"
      >
        <h2 className="text-2xl font-semibold">Mis compras</h2>
        {orders.data.items.length === 0 && <p>Todavía no tienes compras.</p>}
        {orders.data.items.map((o) => {
          const expired =
            o.status === "pendiente" &&
            Date.parse(o.expiresAt) <= portalRequestTime();
          return (
            <article key={o.id} className="ui-card space-y-2 p-4 sm:p-5">
              <h3 className="text-lg font-semibold">Orden #{o.number}</h3>
              {!!o.courses?.length && (
                <p className="text-sm text-muted">{o.courses.join(" · ")}</p>
              )}
              <p className="font-medium">{o.description}</p>
              <div className="flex flex-wrap items-center gap-2">
                <strong className="tabular-nums text-brand">
                  {formatPrice(o.total, o.currency)}
                </strong>
                <StatusBadge status={expired ? "vencida" : o.status} />
                {o.paymentStatus && (
                  <span className="text-sm text-muted">
                    Pago {o.paymentStatus}
                  </span>
                )}
              </div>
              <p className="text-sm text-muted">
                Vence:{" "}
                {new Date(o.expiresAt).toLocaleString("es-BO", {
                  timeZone: "America/La_Paz",
                })}
              </p>
              {o.reviewReason && <p>Revisión: {o.reviewReason}</p>}
              {!expired &&
                o.status === "pendiente" &&
                o.paymentStatus !== "pendiente" &&
                o.paymentStatus !== "confirmado" && <PaymentForm id={o.id} />}
              {o.status === "pagada" && (
                <Link href="/portal/estudiante/cursos" className="text-link">
                  {portalSectionLabels.myCourses}
                </Link>
              )}
            </article>
          );
        })}
        {orders.data.nextCursor && (
          <Link
            className="button button-secondary"
            href={`?${purchasePage(cursor, orders.data.nextCursor)}#mis-compras`}
          >
            Más compras
          </Link>
        )}
        {(cursor || ordersCursor) && (
          <Link className="text-link" href={`?${purchasePage()}`}>
            Volver a los primeros resultados
          </Link>
        )}
      </section>
    </>
  );
}
