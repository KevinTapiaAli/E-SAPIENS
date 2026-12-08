import { notFound, redirect } from "next/navigation";
import { AdministrationSection } from "@/features/management/administration-section";
import Link from "next/link";
import { EnrollmentSection } from "@/features/classroom/enrollment-sections";
import {
  CreateAccount,
  UserStateControl,
} from "@/features/management/account-controls";
import { PasswordResetControl } from "@/features/management/password-reset-control";
import { ChangePasswordForm } from "@/features/auth/change-password-form";
import {
  isWorkspaceRole,
  portalNavigation,
  roleLabels,
} from "@/features/portal/navigation";
import {
  portalSession,
  isAcademicCourses,
  isAcademicPeople,
} from "@/features/portal/server";
import {
  readIdentity,
  readPrivateApi,
  isPendingPage,
} from "@/features/auth/server";
import {
  CourseCards,
  PortalHeading,
  PortalSearch,
  PortalPagination,
  PortalUnavailable,
  StatusBadge,
} from "@/features/portal/portal-ui";
import { AccountReview } from "@/features/auth/account-review";
import { StatePanel } from "@/shared/ui/state-panel";
import { LogoutButton } from "@/features/auth/logout-button";
import {
  ProgressSection,
  type ProgressFilters,
} from "@/features/progress/progress-section";
import { ProfilePhotoEditor } from "@/features/portal/profile-photo";
import MetricsPage from "@/features/portal/metrics-page";
import { TeachersSection } from "@/features/management/teachers-section";
import {
  PeopleSearch,
  peopleFilters,
} from "@/features/management/people-filters";
import { StudentCourses } from "@/features/portal/student-courses";
import { SpaceHome, SpaceCourses } from "@/features/portal/space-home";
import { ExecutiveDashboardView } from "@/features/analytics/executive-dashboard";
import { ExcelDownload } from "@/features/management/excel-download";
import {
  EnrollmentRegistry,
  type EnrollmentFilters,
} from "@/features/management/enrollment-registry";
import { TeacherAttention } from "@/features/teaching/teacher-attention";
import { StudentAttendanceView } from "@/features/attendance/student-attendance";
import { TeacherAttendanceView } from "@/features/attendance/teacher-attendance";

export default async function PortalSectionPage({
  params,
  searchParams,
}: {
  params: Promise<{ role: string; section: string }>;
  searchParams: Promise<
    ProgressFilters &
      EnrollmentFilters & {
        days?: string;
        kind?: string;
        alta?: string;
        accion?: string;
        asignar?: string;
        materia?: string;
        sesion?: string;
      }
  >;
}) {
  const { role, section } = await params;
  if (!isWorkspaceRole(role)) notFound();
  const user = await portalSession();
  if (
    role === "estudiante" &&
    section === "inscripciones" &&
    user.roles.includes("estudiante")
  ) {
    redirect("/portal/estudiante/oferta#solicitudes");
  }
  if (section === "gestion" || section === "aula") {
    const filters = await searchParams;
    return (
      <>
        {role === "docente" && section === "aula" && (
          <TeacherAttention timeZone={user.timeZone} />
        )}
        <SpaceHome role={role} user={user} space={section} />
        {section === "aula" &&
          (role !== "administrador" ||
            user.permissions.includes("academic.read")) && (
            <SpaceCourses
              role={role}
              q={filters.q}
              cursor={filters.cursor}
              aula
            />
          )}
        {section === "gestion" && role === "administrador" && (
          <ExecutiveDashboardView user={user} days={filters.days} />
        )}
      </>
    );
  }
  const item = portalNavigation(role, user).find(
    (item) => item.section === section,
  );
  if (!item || section === "resumen") notFound();
  if (section === "direccion" && role === "administrador")
    return <AdministrationSection user={user} />;
  const filters = await searchParams;
  if (
    section === "informes" ||
    (section === "progreso" && role === "estudiante")
  )
    return (
      <MetricsPage
        params={Promise.resolve({ role })}
        filters={filters}
        section={section}
      />
    );
  if (section === "asistencia" && role === "estudiante")
    return (
      <StudentAttendanceView
        selected={filters.materia}
        timeZone={user.timeZone}
      />
    );
  if (section === "asistencia" && role === "docente")
    return (
      <TeacherAttendanceView
        role="docente"
        selected={filters.materia}
        sessionId={filters.sesion}
        timeZone={user.timeZone}
      />
    );
  if (
    section === "seguimiento" &&
    (role === "docente" || role === "administrador")
  )
    return <ProgressSection role={role} user={user} filters={filters} />;
  const { q = "", cursor } = filters;
  if (section === "materias")
    return <SpaceCourses role={role} q={q} cursor={cursor} />;
  if (section === "cursos" && role === "estudiante")
    return <StudentCourses q={q} cursor={cursor} />;
  if (section === "docentes" && role === "administrador")
    return (
      <TeachersSection
        user={user}
        q={q}
        cursor={cursor}
        state={filters.state}
        assignTeacher={filters.asignar}
      />
    );
  const query = new URLSearchParams({ q, ...(cursor ? { cursor } : {}) });
  const base = `/portal/${role}/${section}`;
  if (section === "oferta" || section === "inscripciones")
    return (
      <EnrollmentSection
        section={section}
        role={role}
        user={user}
        q={q}
        cursor={cursor}
        state={role === "administrador" ? filters.state : undefined}
      />
    );
  if (section === "cuenta")
    return (
      <>
        <PortalHeading
          title="Mi cuenta"
          description="La información con la que accedes a E-SAPIENS."
        />
        <section className="ui-card max-w-3xl p-6 sm:p-8">
          <ProfilePhotoEditor
            initials={`${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`}
          />
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-soft text-xl font-semibold text-brand">
              {user.firstName[0]}
              {user.lastName[0]}
            </span>
            <div>
              <h2 className="text-xl font-semibold">
                {user.firstName} {user.lastName}
              </h2>
              <p className="mt-1 text-sm text-muted">Cuenta aprobada</p>
            </div>
          </div>
          <dl className="mt-8 grid gap-6 border-t border-line pt-6 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-muted">Correo electrónico</dt>
              <dd className="mt-2 break-all font-medium">{user.email}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted">Perfiles asignados</dt>
              <dd className="mt-2 font-medium">
                {user.roles
                  .map((r) =>
                    r === "administrador_general"
                      ? "Administrador general"
                      : r === "administrador"
                        ? "Director académico"
                        : isWorkspaceRole(r)
                          ? roleLabels[r]
                          : r,
                  )
                  .join(", ")}
              </dd>
            </div>
          </dl>
          <p className="mt-8 border-t border-line pt-6 text-sm text-muted">
            Para corregir tus datos o solicitar un cambio de acceso, contacta
            con la administración de E-SAPIENS.
          </p>
          <div className="mt-5">
            <LogoutButton />
          </div>
        </section>
        <section
          className="ui-card mt-6 max-w-3xl p-6 sm:p-8"
          aria-labelledby="seguridad-title"
        >
          <h2 id="seguridad-title" className="text-xl font-semibold">
            Seguridad
          </h2>
          <p className="mt-1 text-sm text-muted">
            Al cambiar tu contraseña cerraremos tus demás sesiones abiertas en
            otros dispositivos.
          </p>
          <h3 className="mt-6 font-semibold">Cambiar contraseña</h3>
          <ChangePasswordForm />
        </section>
      </>
    );
  if (section === "solicitudes") {
    const result = await readIdentity(
      `pending${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`,
      isPendingPage,
    );
    return (
      <>
        <PortalHeading
          title="Solicitudes de acceso"
          description="Revisa las solicitudes de cuenta y deja constancia de tu decisión."
        />
        {!result.data ? (
          <PortalUnavailable />
        ) : (
          <>
            {result.data.items.length ? (
              <div className="grid gap-5 xl:grid-cols-2">
                {result.data.items.map((account) => (
                  <AccountReview
                    key={account.id}
                    account={account}
                    timeZone={user.timeZone}
                  />
                ))}
              </div>
            ) : (
              <StatePanel
                title="Todo al día"
                description="No hay solicitudes pendientes en esta página. Las nuevas solicitudes aparecerán aquí."
              />
            )}
            <PortalPagination
              base={base}
              cursor={cursor}
              next={result.data.nextCursor}
            />
          </>
        )}
      </>
    );
  }
  if (section === "usuarios") {
    const people = peopleFilters(filters.state, filters.kind);
    const result = await readPrivateApi(
      `academic/people?${new URLSearchParams({ q, ...people, ...(cursor ? { cursor } : {}) })}`,
      isAcademicPeople,
    );
    return (
      <>
        <PortalHeading
          title="Usuarios de la plataforma"
          description="Consulta las cuentas registradas, su estado y sus perfiles de acceso."
        />
        {user.permissions.includes("identity.manage") && (
          <CreateAccount
            generalAdmin={user.roles.includes("administrador_general")}
            defaultOpen={filters.alta === "1"}
          />
        )}
        <PeopleSearch q={q} {...people} />
        <div id="exportar-usuarios" className="scroll-mt-24">
          <ExcelDownload
            kind={people.kind === "docente" ? "docentes" : "estudiantes"}
            q={q}
            state={people.state}
          />
        </div>
        {!result.data ? (
          <PortalUnavailable />
        ) : (
          <>
            {!result.data.items.length ? (
              <StatePanel
                title="Sin usuarios para esta búsqueda"
                description="Prueba con otro nombre o correo."
              />
            ) : (
              <div
                className="ui-card overflow-x-auto"
                role="region"
                aria-label="Tabla de usuarios, desplazamiento horizontal"
                tabIndex={0}
              >
                <table className="w-full min-w-[620px] text-left text-sm">
                  <caption className="sr-only">
                    Usuarios registrados en E-SAPIENS
                  </caption>
                  <thead className="border-b border-line bg-surface-soft text-muted">
                    <tr>
                      {[
                        "Persona",
                        "Correo",
                        "Perfiles",
                        "Estado",
                        ...(user.permissions.includes("identity.manage")
                          ? ["Acciones"]
                          : []),
                      ].map((label) => (
                        <th
                          key={label}
                          scope="col"
                          className="px-5 py-4 font-medium"
                        >
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.data.items.map((person) => (
                      <tr
                        className="border-b border-line last:border-0"
                        key={person.id}
                      >
                        <th scope="row" className="px-5 py-4 font-medium">
                          {person.firstName} {person.lastName}
                        </th>
                        <td className="max-w-64 break-words px-5 py-4 text-muted">
                          {person.email}
                        </td>
                        <td className="px-5 py-4 text-muted">
                          {person.roles
                            .map((r) =>
                              r === "administrador_general"
                                ? "Administrador general"
                                : isWorkspaceRole(r)
                                  ? roleLabels[r]
                                  : r,
                            )
                            .join(", ") || "Sin perfil"}
                        </td>
                        <td className="px-5 py-4">
                          <StatusBadge status={person.status} />
                        </td>
                        {user.permissions.includes("identity.manage") && (
                          <td className="px-5 py-4 align-top">
                            <UserStateControl
                              person={person}
                              actorId={user.id}
                              generalAdmin={user.roles.includes(
                                "administrador_general",
                              )}
                            />
                            <PasswordResetControl
                              person={person}
                              actor={user}
                            />
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <PortalPagination
              base={base}
              cursor={cursor}
              next={result.data.nextCursor}
              q={q}
              filters={people}
            />
          </>
        )}
      </>
    );
  }
  if (section === "matriculas")
    return <EnrollmentRegistry filters={filters} user={user} />;
  const result = await readPrivateApi(
    `academic/courses?${query}&role=${role}`,
    isAcademicCourses,
  );
  const teacherAccess =
    role === "docente" &&
    filters.accion === "acceso" &&
    user.permissions.includes("teaching.manage");
  return (
    <>
      <PortalHeading
        title={item.label}
        description={
          role === "administrador"
            ? "Consulta la oferta académica, las matrículas activas y los docentes asignados."
            : "Abre tus materias asignadas y sus actividades."
        }
      />
      {role === "administrador" &&
        user.permissions.includes("academic.edit") && (
          <div className="mb-6">
            <Link
              href="/portal/administrador/cursos/nuevo"
              className="button button-primary"
            >
              Crear materia
            </Link>
          </div>
        )}
      <PortalSearch q={q} placeholder="Título de la materia o categoría">
        {teacherAccess && <input type="hidden" name="accion" value="acceso" />}
      </PortalSearch>
      {!result.data ? (
        <PortalUnavailable />
      ) : (
        <>
          <div
            id={role === "docente" ? "materias-asignadas" : undefined}
            className="scroll-mt-24"
          >
            <CourseCards
              courses={result.data.items}
              role={role}
              teacherAccess={teacherAccess}
            />
          </div>
          <PortalPagination
            base={base}
            cursor={cursor}
            next={result.data.nextCursor}
            q={q}
            filters={teacherAccess ? { accion: "acceso" } : undefined}
          />
        </>
      )}
      {role === "estudiante" && (
        <p className="mt-6 max-w-3xl text-sm text-muted">
          Abre una materia para consultar sus módulos, estudiar las lecciones
          autorizadas y registrar tu avance. La disponibilidad depende de tu
          matrícula, el plazo de acceso y los requisitos académicos.
        </p>
      )}
    </>
  );
}
