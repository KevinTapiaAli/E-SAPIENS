import Link from "next/link";
import { ExcelDownload } from "@/features/management/excel-download";
import { notFound } from "next/navigation";
import type { SessionUser, WorkspaceRole } from "@esapiens/contracts";
import { readPrivateApi } from "@/features/auth/server";
import { portalRequestTime } from "@/features/portal/server";
import {
  PortalHeading,
  PortalSearch,
  PortalPagination,
  PortalUnavailable,
  StatusBadge,
} from "@/features/portal/portal-ui";
import { StatePanel } from "@/shared/ui/state-panel";
import { formatAccountDate } from "@/features/auth/format-date";
import { ResourceAccessLink } from "./resource-access";
import { isClassroomCourse } from "@/features/classroom/server";
import {
  studentAccessNotice,
  type StudentAccessNotice,
} from "./student-access";
import {
  isMaterials,
  isTasks,
  isTeachingCourse,
  isTeachingTask,
  isSubmissions,
} from "./server";
import {
  FeedbackForm,
  GradeForm,
  MaterialEditor,
  SubmitTaskForm,
  TaskEditor,
} from "./forms";

export function CourseWorkspaceLinks({
  role,
  id,
}: {
  role: WorkspaceRole;
  id: string;
}) {
  return (
    <nav
      aria-label="Apartados de la materia"
      className="mb-7 flex flex-wrap gap-3"
    >
      <Link
        className="button button-secondary"
        href={
          role === "administrador"
            ? "/portal/administrador/aula"
            : `/portal/${role}/cursos/${id}`
        }
      >
        {role === "administrador"
          ? "Volver al aula"
          : "Contenido de la materia"}
      </Link>
      <Link
        className="button button-secondary"
        href={`/portal/${role}/cursos/${id}/materiales`}
      >
        Materiales y referencias
      </Link>
      <Link
        className="button button-secondary"
        href={`/portal/${role}/cursos/${id}/tareas`}
      >
        Tareas y entregas
      </Link>
      <Link
        className="button button-secondary"
        href={`/portal/${role}/cursos/${id}/evaluaciones`}
      >
        Evaluaciones
      </Link>
      {role !== "estudiante" && (
        <Link
          className="button button-secondary"
          href={`/portal/${role}/seguimiento?courseId=${id}`}
        >
          Estudiantes y calificaciones
        </Link>
      )}
    </nav>
  );
}
export async function TeacherCourse({ id }: { id: string }) {
  const result = await readPrivateApi(
    `academic/teaching/${id}?role=docente`,
    isTeachingCourse,
  );
  if (result.status === 404 || result.status === 403) notFound();
  if (!result.data) return <PortalUnavailable />;
  return (
    <>
      <PortalHeading
        eyebrow="Mi materia"
        title={result.data.title}
        description="Selecciona lo que necesitas gestionar en esta materia."
      />
      <CourseWorkspaceLinks role="docente" id={id} />
      <div className="mb-4">
        <ResourceAccessLink courseId={id} />
      </div>
      <ExcelDownload
        kind="estudiantes"
        role="docente"
        courseId={id}
        label="Exportar estudiantes a Excel"
      />
      <section className="ui-card p-6">
        <h2 className="text-xl font-semibold">Preparación y acompañamiento</h2>
        <p className="mt-3 text-muted">
          En Materiales puedes publicar y editar apoyos, contenidos y enlaces.
          En Tareas defines los trabajos y respondes a las entregas de tus
          estudiantes.
        </p>
        <Link
          className="button button-primary mt-5"
          href="/portal/docente/inscripciones"
        >
          Revisar solicitudes de inscripción
        </Link>
      </section>
    </>
  );
}
function BlockedModules({ notice }: { notice: StudentAccessNotice }) {
  if (notice.kind !== "partial") return null;
  return (
    <section className="ui-card mt-6 p-4 sm:p-5">
      <h2 className="text-base font-semibold">Módulos aún bloqueados</h2>
      <ul className="mt-2 space-y-1 text-sm text-muted">
        {notice.modules.map((module, index) => (
          <li key={index}>
            <span className="font-semibold">{module.title}:</span>{" "}
            {module.reason}
          </li>
        ))}
      </ul>
    </section>
  );
}
function EmptyResources({
  role,
  notice,
  title,
  student,
  staff,
}: {
  role: WorkspaceRole;
  notice: StudentAccessNotice;
  title: string;
  student: string;
  staff: string;
}) {
  if (role === "estudiante" && notice.kind === "blocked")
    return (
      <StatePanel
        title="Aún no tienes módulos habilitados"
        description={notice.reason}
      />
    );
  return (
    <StatePanel
      title={title}
      description={role === "estudiante" ? student : staff}
    />
  );
}
export async function TeachingWorkspace({
  role,
  courseId,
  section,
  user,
  cursor,
  q = "",
  newMaterial = false,
}: {
  role: WorkspaceRole;
  courseId: string;
  section: "materiales" | "tareas";
  user: SessionUser;
  cursor?: string;
  q?: string;
  newMaterial?: boolean;
}) {
  const root = `academic/teaching/${courseId}`;
  const query = new URLSearchParams({ role, q, ...(cursor ? { cursor } : {}) });
  // Both endpoints enforce their own role/course scope. Start the selected
  // section while loading the course, retaining the course's 403/404 priority.
  const courseRequest = readPrivateApi(
    `${root}?role=${role}`,
    isTeachingCourse,
  );
  const materialsRequest =
    section === "materiales"
      ? readPrivateApi(`${root}/materials?${query}`, isMaterials)
      : undefined;
  const tasksRequest =
    section === "tareas"
      ? readPrivateApi(`${root}/tasks?${query}`, isTasks)
      : undefined;
  // Para el estudiante, el aula indica por qué cada módulo sigue bloqueado.
  const accessRequest =
    role === "estudiante"
      ? readPrivateApi(`academic/classroom/${courseId}`, isClassroomCourse)
      : undefined;
  const [course, materials, tasks, access] = await Promise.all([
    courseRequest,
    materialsRequest,
    tasksRequest,
    accessRequest,
  ]);
  if (course.status === 404 || course.status === 403) notFound();
  if (!course.data) return <PortalUnavailable />;
  const editor =
    role === "docente" && user.permissions.includes("teaching.manage");
  const base = `/portal/${role}/cursos/${courseId}/${section}`;
  const notice = studentAccessNotice(access?.data?.modules);
  if (section === "materiales") {
    const result = materials!;
    return (
      <>
        <PortalHeading
          eyebrow={course.data.title}
          title="Materiales y referencias"
          description="Apoyos, contenido para avanzar y enlaces organizados por módulo."
        />
        <CourseWorkspaceLinks role={role} id={courseId} />
        <PortalSearch
          q={q}
          placeholder="Buscar material por título, módulo o contenido"
        />
        {editor && (
          <div id="publicar-material" className="mb-6">
            <MaterialEditor
              courseId={courseId}
              modules={course.data.modules}
              defaultOpen={newMaterial}
            />
          </div>
        )}
        {!result.data ? (
          <PortalUnavailable />
        ) : (
          <>
            {!result.data.items.length && (
              <EmptyResources
                role={role}
                notice={notice}
                title="No hay materiales disponibles"
                student="Aquí verás los materiales publicados de los módulos a los que tienes acceso."
                staff="Añade un material y elige cuándo publicarlo."
              />
            )}
            <div className="space-y-5">
              {result.data.items.map((material) => (
                <article key={material.id} className="ui-card p-4 sm:p-5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand">
                    {material.module} ·{" "}
                    {material.kind === "apoyo"
                      ? "Apoyo"
                      : material.kind === "contenido"
                        ? "Contenido para avanzar"
                        : "Referencia"}
                  </p>
                  <h2 className="mt-2 text-xl font-semibold">
                    {material.title}
                  </h2>
                  {role !== "estudiante" && (
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      <StatusBadge
                        status={material.published ? "publicado" : "borrador"}
                      />
                      {editor && (
                        <ResourceAccessLink
                          courseId={courseId}
                          resource={{ kind: "material", id: material.id }}
                        />
                      )}
                    </div>
                  )}
                  {material.content && (
                    <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7">
                      {material.content}
                    </p>
                  )}
                  {material.url?.startsWith("https://") && (
                    <a
                      className="button button-secondary mt-4"
                      href={material.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Abrir recurso ↗
                    </a>
                  )}
                  {editor && (
                    <div className="mt-4">
                      <MaterialEditor
                        key={material.revision}
                        courseId={courseId}
                        modules={course.data!.modules}
                        material={material}
                      />
                    </div>
                  )}
                </article>
              ))}
            </div>
            <PortalPagination
              base={base}
              q={q}
              cursor={cursor}
              next={result.data.nextCursor}
            />
            <BlockedModules notice={notice} />
          </>
        )}
      </>
    );
  }
  const result = tasks!;
  return (
    <>
      <PortalHeading
        eyebrow={course.data.title}
        title="Tareas y entregas"
        description={
          role === "estudiante"
            ? "Consulta las indicaciones, envía tu trabajo con un comentario y lee la respuesta del docente."
            : "Organiza tareas por módulo y revisa los trabajos y comentarios de los estudiantes."
        }
      />
      <CourseWorkspaceLinks role={role} id={courseId} />
      {editor && (
        <div className="mb-6">
          <TaskEditor courseId={courseId} modules={course.data.modules} />
        </div>
      )}
      {!result.data ? (
        <PortalUnavailable />
      ) : (
        <>
          {!result.data.items.length && (
            <EmptyResources
              role={role}
              notice={notice}
              title="No hay tareas disponibles"
              student="Las tareas publicadas aparecerán cuando tengas acceso a su módulo."
              staff="Crea una tarea con indicaciones, plazo y número de intentos."
            />
          )}
          <ul className="space-y-4">
            {result.data.items.map((task) => (
              <li key={task.id} className="ui-card p-4 sm:p-5">
                <p className="text-sm text-brand">{task.module}</p>
                <h2 className="mt-2 text-xl font-semibold">{task.title}</h2>
                <p className="mt-3 text-sm text-muted">
                  Fecha límite: {formatAccountDate(task.dueAt, user.timeZone)} ·{" "}
                  {task.maxSubmissions} intentos ·{" "}
                  {task.allowLate
                    ? "Acepta entregas tardías"
                    : "Sin entregas fuera de plazo"}
                </p>
                {role !== "estudiante" && (
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <StatusBadge
                      status={task.published ? "publicado" : "borrador"}
                    />
                    <span className="text-sm text-muted">
                      {task.submissionCount} entregas
                    </span>
                    {task.pendingReviews > 0 && (
                      <span className="rounded-full bg-warning-soft px-3 py-1 text-xs font-semibold text-warning">
                        {task.pendingReviews} sin comentarios del docente
                      </span>
                    )}
                  </div>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    className="button button-primary"
                    href={`${base}/${task.id}`}
                  >
                    {role === "estudiante"
                      ? "Abrir tarea"
                      : "Abrir tarea y revisar entregas"}
                  </Link>
                  {editor && (
                    <ResourceAccessLink
                      courseId={courseId}
                      resource={{ kind: "tarea", id: task.id }}
                    />
                  )}
                </div>
              </li>
            ))}
          </ul>
          <PortalPagination
            base={base}
            cursor={cursor}
            next={result.data.nextCursor}
          />
          <BlockedModules notice={notice} />
        </>
      )}
    </>
  );
}
export async function TaskWorkspace({
  role,
  courseId,
  taskId,
  user,
  cursor,
  submissionId,
}: {
  role: WorkspaceRole;
  courseId: string;
  taskId: string;
  user: SessionUser;
  cursor?: string;
  submissionId?: string;
}) {
  const root = `academic/teaching/${courseId}`;
  const query = new URLSearchParams({
    role,
    ...(submissionId ? { submissionId } : cursor ? { cursor } : {}),
  });
  const [course, task, submissions] = await Promise.all([
    readPrivateApi(`${root}?role=${role}`, isTeachingCourse),
    readPrivateApi(`${root}/tasks/${taskId}?role=${role}`, isTeachingTask),
    readPrivateApi(
      `${root}/tasks/${taskId}/submissions?${query}`,
      isSubmissions,
    ),
  ]);
  if (task.status === 404 || task.status === 403) notFound();
  if (!task.data || !course.data) return <PortalUnavailable />;
  const t = task.data;
  const editor =
    role === "docente" && user.permissions.includes("teaching.manage");
  const open = t.allowLate || portalRequestTime() <= Date.parse(t.dueAt);
  const base = `/portal/${role}/cursos/${courseId}/tareas/${taskId}`;
  return (
    <>
      <PortalHeading
        eyebrow={course.data.title}
        title={t.title}
        description={t.module}
      />
      <CourseWorkspaceLinks role={role} id={courseId} />
      <section className="ui-card mb-5 p-4 sm:p-5">
        <h2 className="text-lg font-semibold">Indicaciones</h2>
        <p className="mt-3 whitespace-pre-wrap break-words leading-7">
          {t.instructions}
        </p>
        <p className="mt-5 border-t border-line pt-4 text-sm text-muted">
          Fecha límite: {formatAccountDate(t.dueAt, user.timeZone)} (
          {user.timeZone}) · {t.maxSubmissions} intentos ·{" "}
          {t.allowLate
            ? "Se aceptan entregas tardías"
            : "Sin entregas fuera de plazo"}
        </p>
        {editor && (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <ResourceAccessLink
              courseId={courseId}
              resource={{ kind: "tarea", id: t.id }}
            />
            <p className="text-sm text-muted">
              Para aceptar entregas fuera de plazo, usa Editar tarea.
            </p>
          </div>
        )}
      </section>
      {editor && (
        <div className="mb-6">
          <TaskEditor
            key={t.id}
            courseId={courseId}
            modules={course.data.modules}
            task={t}
          />
        </div>
      )}
      {role === "estudiante" &&
        (open && t.submissionCount < t.maxSubmissions ? (
          <div className="mb-7">
            <SubmitTaskForm courseId={courseId} taskId={taskId} />
          </div>
        ) : (
          <p className="mb-7 rounded-xl bg-surface-soft p-5 text-sm">
            {!open
              ? "El plazo de entrega ha terminado."
              : "Ya utilizaste todos los intentos disponibles."}{" "}
            Puedes consultar los envíos que realizaste.
          </p>
        ))}
      <h2 id="entregas" className="mb-4 text-xl font-semibold">
        {role === "estudiante"
          ? "Mis entregas y comentarios"
          : submissionId
            ? "Entrega seleccionada"
            : "Entregas de estudiantes"}
      </h2>
      {submissionId && (
        <Link
          href={`${base}#entregas`}
          className="text-link mb-4 inline-flex min-h-11 items-center text-sm"
        >
          Ver todas las entregas de la tarea
        </Link>
      )}
      {!submissions.data ? (
        <PortalUnavailable />
      ) : (
        <>
          {!submissions.data.items.length && (
            <StatePanel
              title={
                submissionId
                  ? "Entrega no disponible"
                  : "Sin entregas en esta página"
              }
              description={
                submissionId
                  ? "Consulta las entregas de esta tarea para revisar su estado actual."
                  : "Los trabajos enviados aparecerán aquí junto a sus comentarios."
              }
            />
          )}
          <div className="space-y-5">
            {submissions.data.items.map((submission) => (
              <article key={submission.id} className="ui-card p-4 sm:p-5">
                <h3 className="font-semibold">
                  {submission.student} · Intento {submission.attempt}
                </h3>
                <p className="mt-1 text-xs text-muted">
                  Enviado:{" "}
                  {formatAccountDate(submission.submittedAt, user.timeZone)}
                  {Date.parse(submission.submittedAt) > Date.parse(t.dueAt)
                    ? " · Fuera de plazo"
                    : ""}
                </p>
                <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7">
                  {submission.text}
                </p>
                {submission.url?.startsWith("https://") && (
                  <a
                    href={submission.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="button button-secondary mt-3"
                  >
                    Abrir trabajo ↗
                  </a>
                )}
                {submission.comment && (
                  <div className="mt-4 rounded-xl bg-brand-soft p-4">
                    <p className="text-xs font-semibold text-brand">
                      Comentario del estudiante
                    </p>
                    <p className="mt-2 whitespace-pre-wrap break-words text-sm">
                      {submission.comment}
                    </p>
                  </div>
                )}
                <p className="mt-4 font-semibold">
                  Calificación:{" "}
                  {submission.grade === null
                    ? "Pendiente"
                    : `${submission.grade}/100`}
                </p>
                {editor && (
                  <GradeForm
                    grade={submission.grade}
                    path={`teaching/${courseId}/tasks/${taskId}/submissions/${submission.id}/grade`}
                  />
                )}
                {submission.feedback.map((f) => (
                  <div
                    key={f.id}
                    className="mt-4 rounded-xl bg-surface-soft p-4"
                  >
                    <p className="text-sm font-semibold">
                      Respuesta de {f.teacher}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {formatAccountDate(f.createdAt, user.timeZone)}
                    </p>
                    <p className="mt-2 whitespace-pre-wrap break-words text-sm">
                      {f.comment}
                    </p>
                  </div>
                ))}
                {editor && (
                  <FeedbackForm
                    path={`teaching/${courseId}/tasks/${taskId}/submissions/${submission.id}/feedback`}
                  />
                )}
              </article>
            ))}
          </div>
          {!submissionId && (
            <PortalPagination
              base={base}
              cursor={cursor}
              next={submissions.data.nextCursor}
            />
          )}
        </>
      )}
    </>
  );
}
