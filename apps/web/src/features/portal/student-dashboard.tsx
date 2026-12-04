import Link from "next/link";
import type { SessionUser, StudentHome } from "@esapiens/contracts";
import { readPrivateApi } from "@/features/auth/server";
import { formatAccessTime } from "@/features/classroom/format-time";
import { isResourceId } from "@/features/classroom/server";
import { isStudentHome } from "@/features/progress/server";
import { StudentGrades } from "./student-grades";
import { AttendanceSummaryCard } from "@/features/attendance/attendance-summary-card";
import { isStudentAttendance } from "@/features/attendance/server";
import { ActionLink } from "@/shared/ui/action-link";
import { DashboardPanel } from "@/shared/ui/dashboard-panel";
import { Icon } from "@/shared/ui/icon";
import { ProgressBar } from "@/shared/ui/progress-bar";
import { StatePanel } from "@/shared/ui/state-panel";
import dashboardStyles from "@/shared/ui/dashboard.module.css";
import { dateInZone, validAgenda } from "./agenda-data";
import { portalSectionLabels, sectionDescriptions } from "./navigation";
import { PortalHeading } from "./portal-ui";
import styles from "./student-dashboard.module.css";

const base = "/portal/estudiante";
const courseHref = (courseId: string) => `${base}/cursos/${courseId}`;
const stageLabel: Record<StudentHome["courses"][number]["stage"], string> = {
  en_curso: "En curso",
  sin_iniciar: "Por iniciar",
  completado: "Completada",
  sin_contenido: "Sin lecciones publicadas",
};

const uuid = (value: unknown): value is string =>
  typeof value === "string" && isResourceId(value);
export async function StudentDashboard({ user }: { user: SessionUser }) {
  const today = dateInZone(new Date(), user.timeZone);
  const agendaQuery = new URLSearchParams({
    role: "estudiante",
    view: "upcoming",
    type: "tarea",
    month: today.slice(0, 7),
    day: today,
  });
  const [home, agenda, attendance] = await Promise.all([
    readPrivateApi("academic/progress/student-home", isStudentHome),
    readPrivateApi(`academic/agenda?${agendaQuery}`, validAgenda),
    readPrivateApi("academic/my-attendance", isStudentAttendance),
  ]);
  const courses = home.data?.courses;
  const next = home.data?.nextLesson;
  const grades = home.data?.grades;
  const tasks = agenda.data?.upcoming
    .flatMap((task) =>
      task.kind === "tarea" &&
      !task.done &&
      uuid(task.courseId) &&
      uuid(task.activityId) &&
      task.occursAt
        ? [
            {
              ...task,
              courseId: task.courseId,
              activityId: task.activityId,
              dueAt: task.occursAt,
            },
          ]
        : [],
    )
    .slice(0, 3);

  return (
    <div className="mx-auto max-w-6xl">
      <PortalHeading
        title={`Hola, ${user.firstName}`}
        description={sectionDescriptions.resumen}
        actions={
          <ActionLink href={`${base}/agenda`} variant="secondary">
            <Icon name="calendar" /> Mi agenda
          </ActionLink>
        }
      />

      <div className={styles.grid}>
        <section
          aria-labelledby="student-next"
          className={`${dashboardStyles.hero} ${styles.resume}`}
        >
          {next ? (
            <>
              <p className="flex items-center gap-2 text-sm font-semibold">
                <span
                  className="h-2.5 w-2.5 rounded-full bg-[var(--global-green)]"
                  aria-hidden="true"
                />
                Próxima lección disponible
              </p>
              <h2
                id="student-next"
                className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl"
              >
                {next.title}
              </h2>
              <p className={`${dashboardStyles.heroDetail} mt-2 text-sm`}>
                {next.course} <span aria-hidden="true">·</span> {next.module}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3 sm:gap-5">
                <ActionLink
                  href={`${courseHref(next.courseId)}/lecciones/${next.id}`}
                >
                  Continuar estudiando <Icon name="arrow" />
                </ActionLink>
                {next.durationMinutes > 0 && (
                  <span
                    className={`${dashboardStyles.heroDetail} inline-flex items-center gap-1.5 text-sm tabular-nums`}
                  >
                    <Icon name="clock" /> {next.durationMinutes} min
                  </span>
                )}
              </div>
            </>
          ) : (
            <>
              <h2
                id="student-next"
                className="text-2xl font-bold tracking-tight sm:text-3xl"
              >
                {!home.data
                  ? "No pudimos cargar tu próxima lección"
                  : courses?.length
                    ? "No hay una lección pendiente disponible"
                    : "Tu próxima materia empieza aquí"}
              </h2>
              <p className={`${dashboardStyles.heroDetail} mt-2 text-sm`}>
                {!home.data || courses?.length
                  ? "Entra a tus aulas para repasar o revisar el acceso a tus módulos."
                  : "Tus aulas aparecerán cuando tengas una matrícula activa."}
              </p>
              <div className="mt-5">
                <ActionLink
                  href={`${base}/${home.data && !courses?.length ? "oferta" : "cursos"}`}
                >
                  {home.data && !courses?.length
                    ? portalSectionLabels.offerings
                    : portalSectionLabels.myCourses}{" "}
                  <Icon name="arrow" />
                </ActionLink>
              </div>
            </>
          )}
        </section>

        <DashboardPanel
          id="student-deliveries"
          title="Próximas entregas"
          tone="alert"
          icon="clipboard"
        >
          {tasks?.length ? (
            <ul className="divide-y divide-line">
              {tasks.map((task) => (
                <li
                  key={task.id}
                  className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 py-3.5"
                >
                  <span
                    aria-hidden="true"
                    className="mt-2 h-2 w-2 rounded-full bg-[var(--circuit-orange)]"
                  />
                  <div>
                    <Link
                      className="text-link font-semibold"
                      href={`${courseHref(task.courseId)}/tareas/${task.activityId}`}
                    >
                      {task.title}
                    </Link>
                    <p className="text-sm text-muted">{task.course}</p>
                    <p className="mt-0.5 text-sm text-muted">
                      <strong className="font-semibold text-warning">
                        {task.day === today ? "Vence hoy" : "Pendiente"}
                      </strong>
                      {" · "}
                      <time dateTime={task.dueAt}>
                        {formatAccessTime(task.dueAt, user.timeZone)}
                      </time>
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-4">
              <StatePanel
                as="h3"
                compact
                type={tasks ? "empty" : "error"}
                title={
                  tasks
                    ? "Sin entregas próximas"
                    : "No pudimos consultar tus entregas"
                }
                description={
                  tasks
                    ? "Aquí aparecen las tareas pendientes de los próximos 30 días."
                    : "Intenta abrir Mi agenda para consultar los plazos."
                }
              />
            </div>
          )}
        </DashboardPanel>

        <DashboardPanel
          id="student-courses"
          title="Materias activas"
          tone="academic"
          icon="book"
        >
          {courses?.length ? (
            <ul className="divide-y divide-line">
              {courses.slice(0, 4).map((course) => (
                <li key={course.courseId} className="py-2.5">
                  <Link
                    href={courseHref(course.courseId)}
                    className="group -mx-1 flex min-h-11 items-center justify-between gap-3 rounded-lg px-1 text-ink hover:text-brand"
                  >
                    <h3 className="min-w-0 text-base font-semibold">
                      {course.course}
                    </h3>
                    <span className="flex shrink-0 items-center gap-2 text-xs text-muted">
                      {stageLabel[course.stage]}
                      <Icon name="arrow" className="h-4 w-4 text-brand" />
                    </span>
                  </Link>
                  {course.percent === null ? (
                    <p className="text-sm text-muted tabular-nums">
                      0 de 0 lecciones completadas
                    </p>
                  ) : (
                    <ProgressBar
                      value={course.percent}
                      ariaLabel={`Avance de ${course.course}`}
                      label={`${course.completedLessons} de ${course.totalLessons} lecciones completadas`}
                    />
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-4">
              <StatePanel
                as="h3"
                compact
                type={courses ? "empty" : "error"}
                title={
                  courses
                    ? "Sin matrículas activas"
                    : "No pudimos cargar tus materias"
                }
                description={
                  courses
                    ? "Consulta la oferta o el estado de tus inscripciones."
                    : `Puedes volver a intentarlo desde ${portalSectionLabels.myCourses}.`
                }
              />
            </div>
          )}
          {courses && courses.length > 4 && (
            <p className="mt-2 text-xs text-muted">
              Se muestran 4 de {courses.length} materias.
            </p>
          )}
          <Link
            href={`${base}/cursos`}
            className="text-link mt-3 inline-flex min-h-11 items-center gap-2 text-sm"
          >
            {portalSectionLabels.myCourses}{" "}
            <Icon name="arrow" className="h-4 w-4" />
          </Link>
        </DashboardPanel>

        <DashboardPanel
          id="student-grades"
          title="Notas recientes"
          tone="progress"
          icon="chart"
        >
          <StudentGrades grades={grades} timeZone={user.timeZone} />
          <Link
            href={`${base}/progreso?topic=avance`}
            className="text-link mt-3 inline-flex min-h-11 items-center gap-2 text-sm"
          >
            {portalSectionLabels.progress}{" "}
            <Icon name="arrow" className="h-4 w-4" />
          </Link>
        </DashboardPanel>

        <AttendanceSummaryCard
          attendance={attendance.data}
          href={`${base}/asistencia`}
        />
      </div>
    </div>
  );
}
