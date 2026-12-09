import type { SessionUser, WorkspaceRole } from "@esapiens/contracts";
import type { IconName } from "@/shared/ui/icon";

export const roleLabels: Record<WorkspaceRole, string> = {
  administrador: "Administración",
  docente: "Docente",
  estudiante: "Estudiante",
};
export function administrativeLabel(user: SessionUser): string {
  return user.roles.includes("administrador_general")
    ? "Administrador general"
    : "Director académico";
}

export type PortalSection =
  | "direccion"
  | "gestion"
  | "aula"
  | "agenda"
  | "materias"
  | "pagos"
  | "biblioteca"
  | "gestion-biblioteca"
  | "resumen"
  | "datos"
  | "informes"
  | "docentes"
  | "solicitudes"
  | "usuarios"
  | "cursos"
  | "matriculas"
  | "inscripciones"
  | "oferta"
  | "progreso"
  | "asistencia"
  | "seguimiento"
  | "cuenta";

export const portalSectionLabels = {
  myCourses: "Mis materias",
  courseRegistry: "Registro de materias",
  courseManagement: "Materias y temarios",
  libraryManagement: "Biblioteca",
  offerings: "Explorar materias",
  progress: "Notas y progreso",
  record: "Cárdex",
  enrollmentRequests: "Solicitudes de inscripción",
  academicAnalysis: "Análisis académico",
  indicators: "Indicadores",
} as const;

export const portalLandingSections: Record<WorkspaceRole, PortalSection[]> = {
  estudiante: ["resumen", "oferta", "progreso", "asistencia"],
  docente: ["resumen", "cursos", "seguimiento", "asistencia"],
  administrador: ["resumen", "datos", "direccion"],
};

export const sectionDescriptions: Record<PortalSection, string> = {
  direccion: "Responsables, funciones y gestión del equipo académico.",
  gestion: "Consulta materias, inscripciones, historial y pagos.",
  aula: "Trabaja en tus contenidos, tareas, evaluaciones y avances.",
  agenda:
    "Organiza clases, tareas, evaluaciones y recordatorios; consulta feriados y descarga tu calendario.",
  materias: "Consulta el estado de tus materias y sus docentes.",
  pagos: "Consulta planes, compras y pagos pendientes de revisión.",
  biblioteca: "Encuentra tus referencias guardadas para estudiar.",
  "gestion-biblioteca":
    "Crea, edita, publica u oculta las fichas de la biblioteca y su bibliografía.",
  datos: "Consulta y exporta indicadores administrativos y académicos.",
  resumen: "Tus accesos y prioridades en un solo lugar.",
  informes: "Consulta resultados e indicadores académicos.",
  docentes: "Organiza las asignaciones y revisa los perfiles docentes.",
  solicitudes: "Revisa y responde las solicitudes de nuevas cuentas.",
  usuarios: "Encuentra personas y gestiona el estado de sus cuentas.",
  cursos: "Abre una materia para acceder a sus contenidos y actividades.",
  matriculas: "Gestiona las matrículas y las condiciones de acceso.",
  inscripciones: "Consulta las solicitudes de inscripción y su estado.",
  oferta: "Explora las materias disponibles y solicita tu inscripción.",
  progreso: "Consulta tus calificaciones y el avance en tus materias.",
  asistencia: "Asistencia por materia y detalle de cada clase finalizada.",
  seguimiento: "Consulta avances y detecta quién necesita acompañamiento.",
  cuenta: "Actualiza tus datos, fotografía y preferencias.",
};

export const workspaceGuides: Record<
  WorkspaceRole,
  {
    title: string;
    description: string;
    steps: string[];
    shortcuts: PortalSection[];
  }
> = {
  administrador: {
    title: "Gestiona lo que necesita atención",
    description:
      "Revisa solicitudes, organiza las materias y acompaña el avance académico.",
    steps: [
      "Revisa las prioridades del panel ejecutivo.",
      "Atiende las solicitudes y organiza docentes y matrículas.",
      "Usa el seguimiento para decidir a quién acompañar.",
    ],
    shortcuts: ["solicitudes", "pagos", "cursos", "seguimiento", "matriculas"],
  },
  docente: {
    title: "Tu próxima clase empieza aquí",
    description:
      "Abre una materia para preparar materiales, crear tareas y revisar entregas.",
    steps: [
      `En ${portalSectionLabels.myCourses}, selecciona la materia que vas a trabajar.`,
      "Organiza sus materiales y tareas, y revisa las entregas.",
      "Consulta Mis estudiantes para acompañar su avance.",
    ],
    shortcuts: ["cursos", "inscripciones", "seguimiento", "informes"],
  },
  estudiante: {
    title: "Continúa con tu aprendizaje",
    description:
      "Abre tus materias, encuentra tus tareas y consulta tu avance.",
    steps: [
      `En ${portalSectionLabels.myCourses}, abre una materia para continuar una lección.`,
      "Entra en Tareas para consultar consignas y entregar tu trabajo.",
      "Abre el calendario lateral para ver tus próximos pendientes.",
    ],
    shortcuts: ["cursos", "progreso", "pagos", "biblioteca"],
  },
};

export type PortalNavItem = {
  section: PortalSection;
  label: string;
  icon: IconName;
  href: string;
};

export function isPortalItemActive(
  pathname: string,
  item: PortalNavItem,
): boolean {
  return (
    pathname === item.href ||
    (item.section !== "resumen" && pathname.startsWith(`${item.href}/`))
  );
}
export function portalNavigation(
  role: WorkspaceRole,
  user: Pick<SessionUser, "roles" | "permissions">,
): PortalNavItem[] {
  const base = `/portal/${role}`;
  const items: { section: PortalSection; label: string; icon: IconName }[] = [
    {
      section: "resumen",
      label: "Inicio",
      icon: "dashboard",
    },
  ];
  if (role === "administrador") {
    items.push({
      section: "direccion",
      label: user.roles.includes("administrador_general")
        ? "Administración general"
        : "Dirección académica",
      icon: "users",
    });
    if (
      user.permissions.includes("dashboard.admin") &&
      user.permissions.includes("academic.read")
    )
      items.push({ section: "datos", label: "Centro de Datos", icon: "chart" });
    if (user.permissions.includes("identity.review"))
      items.push({
        section: "solicitudes",
        label: "Solicitudes de cuenta",
        icon: "check",
      });
    if (user.permissions.includes("academic.read"))
      items.push(
        { section: "usuarios", label: "Usuarios", icon: "users" },
        {
          section: "docentes",
          label: "Docentes y asignaciones",
          icon: "users",
        },
        {
          section: "cursos",
          label: portalSectionLabels.courseManagement,
          icon: "book",
        },
      );
    // Junto a Materias y temarios; solo con permiso de edición académica.
    if (user.permissions.includes("academic.edit"))
      items.push({
        section: "gestion-biblioteca",
        label: portalSectionLabels.libraryManagement,
        icon: "book",
      });
    if (user.permissions.includes("academic.read"))
      items.push(
        {
          section: "inscripciones",
          label: portalSectionLabels.enrollmentRequests,
          icon: "check",
        },
        {
          section: "matriculas",
          label: "Matrículas y acceso",
          icon: "clipboard",
        },
        {
          section: "seguimiento",
          label: "Seguimiento",
          icon: "chart",
        },
      );
  } else {
    items.push({
      section: "cursos",
      label: portalSectionLabels.myCourses,
      icon: "book",
    });
    if (role === "docente")
      items.push(
        {
          section: "inscripciones",
          label: portalSectionLabels.enrollmentRequests,
          icon: "check",
        },
        {
          section: "seguimiento",
          label: "Mis estudiantes",
          icon: "users",
        },
        { section: "asistencia", label: "Asistencia", icon: "check" },
      );
    if (role === "estudiante")
      items.push(
        {
          section: "oferta",
          label: portalSectionLabels.offerings,
          icon: "clipboard",
        },
        {
          section: "progreso",
          label: portalSectionLabels.progress,
          icon: "chart",
        },
        { section: "asistencia", label: "Mi asistencia", icon: "check" },
      );
  }
  if (
    role === "estudiante" ||
    (role === "administrador" && user.permissions.includes("commerce.manage"))
  )
    items.push({
      section: "pagos",
      label: role === "estudiante" ? "Planes y mis compras" : "Pagos y planes",
      icon: "clipboard",
    });
  if (role !== "administrador" || user.permissions.includes("academic.read"))
    items.push({
      section: "informes",
      label:
        role === "estudiante"
          ? portalSectionLabels.record
          : role === "administrador"
            ? portalSectionLabels.academicAnalysis
            : portalSectionLabels.indicators,
      icon: "chart",
    });
  if (
    user.permissions.includes(
      role === "administrador"
        ? "academic.read"
        : role === "docente"
          ? "teaching.manage"
          : "classroom.study",
    )
  )
    items.push({ section: "agenda", label: "Mi agenda", icon: "calendar" });
  items.push({ section: "biblioteca", label: "Mi biblioteca", icon: "book" });
  items.push({ section: "cuenta", label: "Mi cuenta", icon: "user" });
  if (role !== "administrador" || user.permissions.includes("academic.read"))
    items.push({
      section: "materias",
      label: portalSectionLabels.courseRegistry,
      icon: "book",
    });
  return items.map((item) => ({
    ...item,
    href: item.section === "resumen" ? base : `${base}/${item.section}`,
  }));
}

export function portalSectionGroup(
  role: WorkspaceRole,
  section: PortalSection,
): string {
  if (section === "resumen") return "Inicio";
  if (section === "gestion" || section === "aula") return "Mis espacios";
  if (section === "pagos") return "Pagos";
  if (["materias", "oferta", "inscripciones", "matriculas"].includes(section))
    return "Materias e inscripciones";
  if (section === "cuenta") return "Mi cuenta";
  if (section === "informes") return "Historial e informes";
  if (["datos", "seguimiento", "progreso", "asistencia"].includes(section))
    return "Consultas y seguimiento";
  if (
    role === "administrador" &&
    ["usuarios", "solicitudes", "docentes"].includes(section)
  )
    return "Personas y acceso";
  return role === "estudiante"
    ? "Mi aprendizaje"
    : role === "docente"
      ? "Mi docencia"
      : "Gestión académica";
}
export function isWorkspaceRole(value: string): value is WorkspaceRole {
  return ["administrador", "docente", "estudiante"].includes(value);
}

export const statusLabels: Record<string, string> = {
  aprobado: "Aprobada",
  pendiente: "Pendiente",
  rechazado: "Rechazada",
  suspendido: "Suspendida",
  publicado: "Publicado",
  borrador: "Borrador",
  revision: "En revisión",
  archivado: "Archivado",
  activa: "Activa",
  suspendida: "Suspendida",
  abandonada: "Abandonada",
  cancelada: "Cancelada",
  aprobada: "Aprobada",
  rechazada: "Rechazada",
  en_curso: "En curso",
  calificado: "Calificado",
  anulado: "Vencido o anulado",
  confirmado: "Confirmado",
  fallido: "Rechazado",
  vencido: "Vencido",
};
