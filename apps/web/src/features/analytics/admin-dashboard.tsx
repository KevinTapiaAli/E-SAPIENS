import Link from "next/link";
import { administrativeLabel } from "@/features/portal/navigation";
import type { SessionUser } from "@esapiens/contracts";
import { readPrivateApi } from "@/features/auth/server";
import { isCalendarDay } from "@/features/portal/agenda-data";
import { DashboardRefresh } from "@/features/portal/dashboard-refresh";
import { isRecord } from "@/shared/api/public-api";
import { ActionLink } from "@/shared/ui/action-link";
import { DashboardPanel } from "@/shared/ui/dashboard-panel";
import { HorizontalBar } from "@/shared/ui/horizontal-bar";
import { Icon, type IconName } from "@/shared/ui/icon";
import { StatePanel } from "@/shared/ui/state-panel";
import styles from "@/shared/ui/dashboard.module.css";

const base = "/portal/administrador";
const fmt = new Intl.NumberFormat("es-BO");
const day = new Intl.DateTimeFormat("es-BO", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const date = (value: string) => day.format(new Date(`${value}T00:00:00Z`));
const stateLabels: Record<string, string> = {
  activa: "Activas",
  suspendida: "Suspendidas",
  abandonada: "Abandonadas",
  cancelada: "Canceladas",
};

type Period = { days: number; from: string; to: string };
type Week = { from: string; to: string; value: number };
type Dashboard = {
  counts: {
    students: number;
    teachers: number;
    courses: number;
    pendingEnrollmentRequests: number;
    pendingAccounts: number | null;
    unassignedCourses: number;
    payments: number;
  };
  enrollmentPeriod: Period;
  enrollmentReport: {
    total: number;
    states: { label: string; value: number }[];
    weeks: Week[];
    courses: { id: string; title: string }[];
  };
};
const count = (v: unknown) =>
  typeof v === "number" && Number.isInteger(v) && v >= 0;
const range = (v: unknown): v is Record<string, unknown> =>
  isRecord(v) && isCalendarDay(v.from) && isCalendarDay(v.to);
function isDashboard(value: unknown): value is Dashboard {
  if (!isRecord(value)) return false;
  const { counts, enrollmentPeriod, enrollmentReport: report } = value;
  return (
    isRecord(counts) &&
    [
      counts.students,
      counts.teachers,
      counts.courses,
      counts.pendingEnrollmentRequests,
      counts.unassignedCourses,
      counts.payments,
    ].every(count) &&
    (counts.pendingAccounts === null || count(counts.pendingAccounts)) &&
    range(enrollmentPeriod) &&
    count(enrollmentPeriod.days) &&
    isRecord(report) &&
    count(report.total) &&
    Array.isArray(report.weeks) &&
    report.weeks.every((v: unknown) => range(v) && count(v.value)) &&
    Array.isArray(report.states) &&
    report.states.every(
      (v: unknown) =>
        isRecord(v) && typeof v.label === "string" && count(v.value),
    ) &&
    Array.isArray(report.courses) &&
    report.courses.every(
      (v: unknown) =>
        isRecord(v) && typeof v.id === "string" && typeof v.title === "string",
    )
  );
}

function registry(
  period: Pick<Period, "from" | "to">,
  courseId: string,
  state?: string,
) {
  const query = new URLSearchParams({
    from: period.from,
    to: period.to,
    ...(courseId ? { courseId } : {}),
    ...(state ? { state } : {}),
  });
  return `${base}/matriculas?${query}`;
}

function WeeklyTrend({ weeks, courseId }: { weeks: Week[]; courseId: string }) {
  const max = weeks.reduce((top, week) => Math.max(top, week.value), 1);
  const x = (index: number) =>
    14 + index * (300 / Math.max(1, weeks.length - 1));
  const y = (value: number) => 86 - value * (65 / max);
  const points = weeks.map((week, i) => `${x(i)},${y(week.value)}`).join(" ");
  return (
    <>
      <svg
        viewBox="0 0 328 99"
        className="mt-4 w-full text-brand"
        aria-hidden="true"
      >
        <path
          d="M14 21H314M14 54H314M14 86H314"
          fill="none"
          stroke="var(--line)"
        />
        <polygon
          points={`14,86 ${points} ${x(weeks.length - 1)},86`}
          fill="var(--brand-soft)"
        />
        <polyline
          points={points}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
        />
        {weeks.map((w, index) => (
          <circle
            key={w.from}
            cx={x(index)}
            cy={y(w.value)}
            r="3"
            fill="currentColor"
          />
        ))}
      </svg>
      <ul
        aria-label="Matrículas por semana, valores exactos"
        className="grid gap-x-4 sm:grid-cols-2"
      >
        {weeks.map((w) => (
          <li key={w.from} className="border-b border-line last:border-0">
            <Link
              className="text-link flex min-h-11 items-center justify-between gap-2 text-sm"
              href={registry(w, courseId)}
            >
              <span>
                {date(w.from)}
                {w.to !== w.from ? ` a ${date(w.to)}` : ""}
              </span>
              <strong className="text-ink tabular-nums">
                {fmt.format(w.value)}
              </strong>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

export async function AdminDashboard({
  user,
  filters,
}: {
  user: SessionUser;
  filters: { days?: string; courseId?: string };
}) {
  const days = typeof filters.days === "string" ? filters.days : "30";
  const courseId = typeof filters.courseId === "string" ? filters.courseId : "";
  const request = new URLSearchParams({
    days,
    ...(courseId ? { courseId } : {}),
  });
  const result = await readPrivateApi(
    `academic/dashboard?${request}`,
    isDashboard,
  );
  if (!result.data)
    return (
      <StatePanel
        type="error"
        as="h1"
        title="No pudimos cargar el resumen"
        description="Revisa los filtros de período y materia o vuelve a intentar la consulta."
        action={<ActionLink href={base}>Abrir resumen</ActionLink>}
      />
    );
  const {
    counts,
    enrollmentReport: report,
    enrollmentPeriod: period,
  } = result.data;
  const periodText = `${date(period.from)} a ${date(period.to)} · ${period.days} días completos en UTC`;
  const metrics = [
    {
      label: "Estudiantes",
      value: counts.students,
      href: `${base}/usuarios?kind=estudiante`,
    },
    { label: "Docentes", value: counts.teachers, href: `${base}/docentes` },
    {
      label: "Materias publicadas",
      value: counts.courses,
      href: `${base}/datos?view=courses&courseState=publicado`,
    },
  ];
  const tasks: {
    label: string;
    detail: string;
    icon: IconName;
    value: number;
    href: string;
    actionable?: boolean;
  }[] = [];
  if (
    counts.pendingAccounts !== null &&
    user.permissions.includes("identity.review")
  )
    tasks.push({
      label: "Cuentas por revisar",
      detail: "Revisar y decidir solicitudes de cuenta",
      icon: "users",
      value: counts.pendingAccounts,
      href: `${base}/solicitudes`,
      actionable: true,
    });
  if (user.permissions.includes("academic.assign"))
    tasks.push({
      label: "Materias sin docente",
      detail: "Materias publicadas sin docente habilitado",
      icon: "book",
      value: counts.unassignedCourses,
      href: `${base}/datos?view=courses&courseState=publicado&assignment=sin_docente`,
      actionable: true,
    });
  if (
    user.roles.includes("administrador_general") &&
    user.permissions.includes("commerce.manage")
  )
    tasks.push({
      label: "Pagos por verificar",
      detail: "Consultar referencias registradas",
      icon: "clipboard",
      value: counts.payments,
      href: `${base}/pagos#pagos-por-revisar`,
      actionable: true,
    });
  tasks.push({
    label: "Solicitudes de inscripción",
    detail: "Decisión a cargo del docente asignado",
    icon: "clock",
    value: counts.pendingEnrollmentRequests,
    href: `${base}/inscripciones?state=pendiente`,
  });
  tasks.sort(
    (a, b) =>
      Number(!!b.actionable && b.value > 0) -
      Number(!!a.actionable && a.value > 0),
  );
  const emptyChart = (
    <StatePanel
      compact
      as="h3"
      title="Sin matrículas en este período"
      description="Amplía el período o selecciona otra materia para consultar registros."
    />
  );

  return (
    <div className="mx-auto max-w-6xl space-y-5 sm:space-y-6">
      <div className="admin-hero flex flex-wrap items-end justify-between gap-3 rounded-2xl px-5 py-4 text-white">
        <div>
          <p className="mb-1 text-sm font-medium text-blue-100">
            {administrativeLabel(user)}
          </p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Hola, {user.firstName}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <ActionLink href={`${base}/direccion`} variant="secondary">
            Equipo y responsabilidades
          </ActionLink>
          {user.permissions.includes("identity.manage") && (
            <ActionLink
              href={`${base}/usuarios?alta=1#crear-cuenta`}
              variant="secondary"
            >
              Crear una cuenta
            </ActionLink>
          )}
          <ActionLink href={`${base}/datos`}>
            <Icon name="chart" /> Centro de Datos
          </ActionLink>
        </div>
      </div>
      <DashboardRefresh />
      <div className="grid min-w-0 gap-5 xl:grid-cols-[1.25fr_1fr]">
        <DashboardPanel
          id="admin-pending"
          title="Pendientes"
          tone="alert"
          icon="clipboard"
        >
          <p className="mt-3 text-xs text-muted">
            Estado actual · independiente del período de matrículas.
          </p>
          <ul className="divide-y divide-line">
            {tasks.map((task) => (
              <li key={task.label}>
                <Link
                  href={task.href}
                  className="flex min-h-14 items-center gap-3 rounded-lg px-1 py-2 hover:bg-surface-soft"
                >
                  <Icon
                    name={task.icon}
                    className="h-5 w-5 shrink-0 text-brand"
                  />
                  <span className="min-w-0 flex-1 text-sm font-semibold">
                    {task.label}
                    <span className="block text-xs font-normal text-muted">
                      {task.detail}
                    </span>
                  </span>
                  <strong
                    className={`rounded-lg px-2 py-1 text-sm tabular-nums ${task.value && task.actionable ? "bg-warning-soft text-warning" : "bg-surface-soft text-ink"}`}
                  >
                    {fmt.format(task.value)}
                  </strong>
                  <Icon name="arrow" className="h-4 w-4 shrink-0 text-brand" />
                </Link>
              </li>
            ))}
          </ul>
          {user.permissions.includes("academic.assign") && (
            <Link
              href={`${base}/docentes#asignar-docente`}
              className="text-link mt-2 inline-flex min-h-11 items-center text-sm"
            >
              Asignar docente
            </Link>
          )}
        </DashboardPanel>
        <section className={styles.hero} aria-labelledby="admin-summary">
          <h2 id="admin-summary" className="text-xl font-bold">
            Resumen del período
          </h2>
          <Link
            className="mt-3 inline-flex min-h-11 flex-wrap items-baseline gap-x-3 rounded-lg hover:underline"
            href={registry(period, courseId)}
          >
            <strong className="text-5xl leading-tight font-bold tabular-nums">
              {fmt.format(report.total)}
            </strong>
            <span className="font-semibold">
              Matrículas del período <span aria-hidden="true">→</span>
            </span>
          </Link>
          <p className={`${styles.heroDetail} text-sm`}>{periodText}</p>
          <h3 className="mt-5 border-t border-white/20 pt-4 text-sm font-semibold">
            Totales actuales
          </h3>
          <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-2">
            {metrics.map((item) => (
              <Link
                className="min-w-0 rounded-lg px-2 py-1 hover:bg-white/10"
                key={item.label}
                href={item.href}
              >
                <strong className="block text-xl tabular-nums">
                  {fmt.format(item.value)}
                </strong>
                <span className={`${styles.heroDetail} text-xs`}>
                  {item.label} <span aria-hidden="true">→</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <form
        method="get"
        action={base}
        aria-label="Filtrar gráficos de matrículas"
        className="filter-row ui-card grid items-end gap-4 p-4 sm:grid-cols-[1fr_1fr_auto] sm:p-5"
      >
        <label className="form-label">
          Período de matrículas
          <select name="days" className="form-input" defaultValue={days}>
            <option value="7">Últimos 7 días completos</option>
            <option value="30">Últimos 30 días completos</option>
            <option value="90">Últimos 90 días completos</option>
          </select>
        </label>
        <label className="form-label">
          Materia
          <select
            name="courseId"
            className="form-input"
            defaultValue={courseId}
          >
            <option value="">Todas las materias</option>
            {report.courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="button button-primary">
          Aplicar filtros
        </button>
      </form>

      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[1.25fr_1fr]">
        <DashboardPanel
          id="admin-weeks"
          title="Matrículas por semana"
          tone="academic"
          icon="chart"
        >
          <p className="mt-4 text-sm text-muted">
            {periodText}. Total de {fmt.format(report.total)} matrículas por
            fecha de registro.
          </p>
          {report.total ? (
            <WeeklyTrend weeks={report.weeks} courseId={courseId} />
          ) : (
            <div className="mt-4">{emptyChart}</div>
          )}
        </DashboardPanel>
        <DashboardPanel
          id="admin-states"
          title="Matrículas por estado"
          tone="academic"
          icon="clipboard"
        >
          <p className="mt-4 text-sm text-muted">
            Estado actual de las {fmt.format(report.total)} matrículas
            registradas en el período seleccionado.
          </p>
          {report.total ? (
            <ul className="mt-2 divide-y divide-line">
              {report.states.map((s) => (
                <li key={s.label} className="pb-3">
                  <Link
                    href={registry(period, courseId, s.label)}
                    className="text-link flex min-h-11 items-center justify-between gap-2 text-sm"
                  >
                    <span>{stateLabels[s.label] ?? s.label}</span>
                    <strong className="text-ink tabular-nums">
                      {fmt.format(s.value)}
                    </strong>
                  </Link>
                  <HorizontalBar
                    value={s.value}
                    max={report.total}
                    fill={
                      s.label === "activa"
                        ? "bg-[var(--progress-fill)]"
                        : "bg-brand"
                    }
                  />
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-4">{emptyChart}</div>
          )}
          <Link
            className="text-link mt-3 inline-flex min-h-11 items-center gap-2 text-sm"
            href={registry(period, courseId)}
          >
            Abrir registro y Excel <Icon name="arrow" className="h-4 w-4" />
          </Link>
        </DashboardPanel>
      </div>
    </div>
  );
}
