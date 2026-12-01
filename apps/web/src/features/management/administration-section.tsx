import Link from "next/link";
import type { SessionUser } from "@esapiens/contracts";
import { administrativeLabel } from "@/features/portal/navigation";
import { PortalHeading } from "@/features/portal/portal-ui";
import { CreateAccount } from "./account-controls";

export function AdministrationSection({ user }: { user: SessionUser }) {
  const general = user.roles.includes("administrador_general");
  const links = [
    {
      href: "docentes",
      title: "Equipo docente",
      detail: "Revisar formación, registrar docentes y asignar materias.",
    },
    {
      href: "cursos",
      title: "Organización académica",
      detail: "Gestionar materias y temarios.",
    },
    {
      href: "inscripciones",
      title: "Inscripciones",
      detail: "Atender solicitudes de estudiantes.",
    },
    {
      href: "seguimiento",
      title: "Seguimiento académico",
      detail: "Consultar avances y detectar necesidades de apoyo.",
    },
    ...(general
      ? [
          {
            href: "usuarios?kind=administrador",
            title: "Directores y responsables",
            detail:
              "Consultar cuentas, aprobar o suspender responsables académicos.",
          },
        ]
      : []),
  ];
  return (
    <section className="space-y-6">
      <PortalHeading
        eyebrow="Gobierno institucional"
        title={administrativeLabel(user)}
        description={
          general
            ? "Supervisa la institución, designa directores y administra los permisos financieros."
            : "Coordina docentes, materias, inscripciones y seguimiento del aprendizaje."
        }
      />
      <div className="grid gap-4 md:grid-cols-2">
        <article className="ui-card border-t-4 border-t-brand p-5">
          <h2 className="font-semibold">Administrador general</h2>
          <p className="mt-2 text-sm text-muted">
            Designa y gestiona directores académicos. Supervisa el conjunto del
            sistema y la gestión financiera. Las cuentas generales están
            protegidas frente a suspensiones desde el portal.
          </p>
        </article>
        <article className="ui-card border-t-4 border-t-brand p-5">
          <h2 className="font-semibold">Director académico</h2>
          <p className="mt-2 text-sm text-muted">
            Gestiona docentes y estudiantes, revisa formación, asigna materias y
            supervisa resultados. No puede crear administradores, modificar sus
            cuentas ni gestionar pagos.
          </p>
        </article>
      </div>
      {general && user.permissions.includes("identity.manage") && (
        <CreateAccount generalAdmin administratorOnly />
      )}
      <nav
        aria-label="Gestión institucional"
        className="divide-y divide-line rounded-xl border border-line bg-surface"
      >
        {links.map((link) => (
          <Link
            key={link.href}
            href={`/portal/administrador/${link.href}`}
            className="block p-4 transition-colors hover:bg-brand-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
          >
            <span className="font-semibold text-brand">{link.title} →</span>
            <p className="mt-1 text-sm text-muted">{link.detail}</p>
          </Link>
        ))}
      </nav>
    </section>
  );
}
