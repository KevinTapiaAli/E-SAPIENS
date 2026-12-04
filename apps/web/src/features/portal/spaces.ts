import type { SessionUser, WorkspaceRole } from "@esapiens/contracts";
import {
  portalLandingSections,
  portalNavigation,
  type PortalNavItem,
} from "./navigation";

export type PortalSpace = "gestion" | "aula";
export const portalSpaces = {
  gestion: {
    title: "Gestión académica",
    description:
      "Consulta el registro de materias y los trámites de tu perfil.",
    icon: "clipboard",
  },
  aula: {
    title: "Aula virtual",
    description: "Abre las materias para acceder a sus actividades y avances.",
    icon: "book",
  },
} as const;

export function currentPortalSpace(
  pathname: string,
  role: WorkspaceRole,
): PortalSpace | null {
  const [, section, ...rest] = pathname
    .replace(`/portal/${role}`, "")
    .split("/");
  if (section === "cuenta") return null;
  // Inicio comparte espacio con Mis materias, el seguimiento y la asistencia
  // para que el menú no cambie al abrir esas páginas.
  if (!section) return role === "administrador" ? null : "aula";
  if (
    section === "aula" ||
    ["progreso", "asistencia", "seguimiento", "biblioteca", "agenda"].includes(
      section,
    )
  )
    return "aula";
  if (section === "cursos") {
    if (role !== "administrador") return "aula";
    return rest.some((part) =>
      ["materiales", "tareas", "evaluaciones", "lecciones"].includes(part),
    )
      ? "aula"
      : "gestion";
  }
  return "gestion";
}

export function spaceNavigation(
  role: WorkspaceRole,
  user: SessionUser,
  space: PortalSpace | null,
): PortalNavItem[] {
  return portalNavigation(role, user).filter((item) => {
    if (item.section === "cuenta") return false;
    if (item.section === "resumen") return true;
    if (!space) return portalLandingSections[role].includes(item.section);
    return currentPortalSpace(item.href, role) === space;
  });
}
