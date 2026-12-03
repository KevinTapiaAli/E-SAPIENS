import Link from "next/link";
import type { SessionUser } from "@esapiens/contracts";
import { readPrivateApi } from "@/features/auth/server";
import { isAcademicPeople } from "@/features/portal/server";
import {
  PortalHeading,
  PortalPagination,
  PortalUnavailable,
  StatusBadge,
} from "@/features/portal/portal-ui";
import { CreateAccount, TeacherProfileReview } from "./account-controls";
import { AcademicOperationForm } from "@/features/portal/academic-operation-form";
import { StatePanel } from "@/shared/ui/state-panel";
import { formatAccountDate } from "@/features/auth/format-date";
import { PeopleSearch, peopleFilters } from "./people-filters";
import { ExcelDownload } from "./excel-download";
export async function TeachersSection({
  user,
  q,
  cursor,
  state: requestedState,
  assignTeacher,
}: {
  user: SessionUser;
  q: string;
  cursor?: string;
  state?: string;
  assignTeacher?: string;
}) {
  const { state } = peopleFilters(requestedState);
  const query = new URLSearchParams({
    kind: "docente",
    state,
    q,
    ...(cursor ? { cursor } : {}),
  });
  const result = await readPrivateApi(
    `academic/people?${query}`,
    isAcademicPeople,
  );
  const canAssign = user.permissions.includes("academic.assign");
  const canReview = user.permissions.includes("identity.manage");
  const assignedTeacher = canAssign
    ? result.data?.items.find(
        (person) =>
          person.id === assignTeacher &&
          person.status === "aprobado" &&
          person.qualificationReviewedAt,
      )
    : undefined;
  return (
    <>
      <PortalHeading
        title="Docentes y asignaciones"
        description="Consulta el equipo docente, revisa su formación y organiza las asignaciones."
      />
      {canReview && (
        <CreateAccount
          generalAdmin={user.roles.includes("administrador_general")}
          teacherOnly
        />
      )}
      {canAssign && (
        <div id="asignar-docente" className="scroll-mt-24">
          <AcademicOperationForm
            key={assignedTeacher?.id}
            operation="assignments"
            assignedTeacher={
              assignedTeacher && {
                id: assignedTeacher.id,
                name: `${assignedTeacher.firstName} ${assignedTeacher.lastName}`,
              }
            }
          />
        </div>
      )}
      <PeopleSearch q={q} state={state} kind="docente" teacherOnly />
      <div id="exportar-docentes" className="scroll-mt-24">
        <ExcelDownload kind="docentes" q={q} state={state} />
      </div>
      {!result.data ? (
        <PortalUnavailable />
      ) : (
        <>
          {!result.data.items.length && (
            <StatePanel
              title="No hay docentes para mostrar"
              description="Los docentes registrados aparecerán aquí con su especialidad y revisión de formación."
            />
          )}
          <div className="grid items-start gap-4 xl:grid-cols-2">
            {result.data.items.map((person) => (
              <article key={person.id} className="ui-card min-w-0 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold">
                    {person.firstName} {person.lastName}
                  </h2>
                  <StatusBadge status={person.status} />
                </div>
                <p className="mt-1 break-words text-sm text-muted">
                  {person.email}
                </p>
                <dl className="mt-4 space-y-3 text-sm">
                  <div>
                    <dt className="text-muted">Especialidad</dt>
                    <dd className="mt-1 font-medium">
                      {person.specialty ?? "Pendiente de registrar"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Revisión de formación</dt>
                    <dd className="mt-1 whitespace-pre-wrap break-words">
                      {person.qualificationReview ??
                        "Registra la revisión antes de asignar nuevas materias."}
                    </dd>
                  </div>
                </dl>
                {person.qualificationReviewedAt && (
                  <p className="mt-3 text-xs text-muted">
                    Revisada:{" "}
                    {formatAccountDate(
                      person.qualificationReviewedAt,
                      user.timeZone,
                    )}
                  </p>
                )}
                {person.curriculumUrl?.startsWith("https://") && (
                  <a
                    href={person.curriculumUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-link mt-3 inline-flex min-h-11 items-center"
                  >
                    Consultar currículum ↗
                  </a>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {canReview && person.profileRevision !== null && (
                    <TeacherProfileReview person={person} />
                  )}
                  {canAssign &&
                    person.status === "aprobado" &&
                    person.qualificationReviewedAt && (
                      <Link
                        className="button button-primary"
                        href={`/portal/administrador/docentes?${new URLSearchParams({ state, q, ...(cursor ? { cursor } : {}), asignar: person.id })}#asignar-docente`}
                      >
                        Asignar materia
                      </Link>
                    )}
                  <Link
                    className="text-link inline-flex min-h-11 items-center text-sm"
                    href={`/portal/administrador/usuarios?q=${encodeURIComponent(person.email)}`}
                  >
                    Gestionar cuenta y estado →
                  </Link>
                </div>
              </article>
            ))}
          </div>
          <PortalPagination
            base="/portal/administrador/docentes"
            q={q}
            cursor={cursor}
            next={result.data.nextCursor}
            filters={{ state }}
          />
        </>
      )}
    </>
  );
}
