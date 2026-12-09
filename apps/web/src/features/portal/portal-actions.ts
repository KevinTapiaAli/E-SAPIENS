import type { SessionUser, WorkspaceRole } from "@esapiens/contracts";
import { portalNavigation, type PortalSection } from "./navigation";

type PortalAccess = Pick<SessionUser, "roles" | "permissions">;

export type PortalAction = {
  id: string;
  label: string;
  section: PortalSection;
  sectionLabel: string;
  href: string;
  phrases: readonly string[];
};

type ActionDefinition = {
  id: string;
  label?: string;
  section: PortalSection;
  phrases: readonly string[];
  permission?: string | readonly string[];
  target?: string;
  courseTarget?: string;
};

const definitions: Record<WorkspaceRole, readonly ActionDefinition[]> = {
  estudiante: [
    {
      id: "recent-grades",
      label: "Ver notas recientes",
      section: "resumen",
      permission: ["classroom.study", "dashboard.student"],
      target: "#student-grades",
      phrases: [
        "mis notas",
        "mis calificaciones",
        "últimas notas",
        "notas de tareas",
      ],
    },
    {
      id: "progress",
      section: "progreso",
      permission: "dashboard.student",
      target: "/progreso?topic=avance",
      phrases: ["mi avance", "avance de lecciones", "progreso de mis materias"],
    },
    {
      id: "academic-record",
      label: "Consultar cárdex",
      section: "informes",
      permission: "dashboard.student",
      target: "/informes?topic=tareas&state=todos#cardex",
      phrases: ["mi cárdex", "expediente académico", "historial académico"],
    },
    {
      id: "view-tasks",
      label: "Ver tareas y próximas entregas",
      section: "cursos",
      permission: ["classroom.study", "dashboard.student"],
      target: "#student-deliveries",
      courseTarget: "/tareas",
      phrases: [
        "mis tareas",
        "entregar tarea",
        "qué tareas tengo",
        "trabajos pendientes",
      ],
    },
    {
      id: "student-lessons",
      label: "Continuar una lección",
      section: "cursos",
      permission: "classroom.study",
      courseTarget: "",
      phrases: [
        "abrir lección",
        "completar lección",
        "continuar estudiando",
        "estudiar módulo",
      ],
    },
    {
      id: "student-exams",
      label: "Abrir evaluaciones",
      section: "cursos",
      permission: "classroom.study",
      courseTarget: "/evaluaciones",
      phrases: [
        "rendir examen",
        "hacer evaluación",
        "comenzar examen",
        "intento de examen",
      ],
    },
    {
      id: "exam-results",
      label: "Ver resultados de evaluaciones",
      section: "cursos",
      permission: "classroom.study",
      courseTarget: "/evaluaciones",
      phrases: [
        "nota del examen",
        "resultados examen",
        "cuánto saqué en evaluación",
      ],
    },
    {
      id: "blocked-access",
      label: "Consultar el acceso a mi materia",
      section: "cursos",
      permission: "classroom.study",
      courseTarget: "",
      phrases: [
        "materia bloqueada",
        "no puedo abrir el material",
        "acceso bloqueado",
        "módulo vencido",
        "desbloquear material",
      ],
    },
    {
      id: "explore-courses",
      section: "oferta",
      phrases: [
        "inscribirme",
        "materias disponibles",
        "solicitar una inscripción",
        "oferta académica",
      ],
    },
    {
      id: "enrollment-status",
      label: "Consultar mis solicitudes de inscripción",
      section: "oferta",
      target: "/oferta#solicitudes",
      phrases: [
        "inscripción rechazada",
        "ver motivo del rechazo",
        "estado de inscripción",
        "mis solicitudes",
      ],
    },
    {
      id: "resend-enrollment",
      label: "Reenviar una solicitud de inscripción",
      section: "oferta",
      target: "/oferta#solicitudes",
      phrases: [
        "volver a solicitar inscripción",
        "reenviar inscripción",
        "intentar otra vez una inscripción rechazada",
      ],
    },
    {
      id: "view-prices",
      label: "Ver precios y planes de acceso",
      section: "pagos",
      permission: "classroom.study",
      target: "/pagos#planes",
      phrases: [
        "precio de una materia",
        "cuánto cuesta",
        "planes disponibles",
        "costos",
      ],
    },
    {
      id: "purchases",
      label: "Consultar mis compras",
      section: "pagos",
      permission: "classroom.study",
      target: "/pagos#mis-compras",
      phrases: [
        "mis compras",
        "mis órdenes",
        "historial de compras",
        "comprobante de compra",
      ],
    },
    {
      id: "pay",
      label: "Registrar la referencia de un pago",
      section: "pagos",
      permission: "classroom.study",
      target: "/pagos#mis-compras",
      phrases: [
        "pagar",
        "hacer un pago",
        "registrar transferencia",
        "enviar comprobante",
        "referencia bancaria",
      ],
    },
    {
      id: "payment-status",
      label: "Consultar el estado de mi pago",
      section: "pagos",
      permission: "classroom.study",
      target: "/pagos#mis-compras",
      phrases: [
        "estado del pago",
        "pago pendiente",
        "pago rechazado",
        "verificar si aprobaron mi pago",
      ],
    },
  ],
  docente: [
    {
      id: "review-submissions",
      label: "Revisar entregas",
      section: "resumen",
      permission: "teaching.manage",
      target: "#seguimiento-entregas",
      phrases: [
        "entregas por revisar",
        "ver entregas",
        "trabajos pendientes de revisión",
      ],
    },
    {
      id: "grade-submissions",
      label: "Calificar una entrega",
      section: "resumen",
      permission: "teaching.manage",
      target: "#seguimiento-entregas",
      phrases: [
        "calificar tarea",
        "poner nota",
        "corregir trabajo",
        "dar devolución",
      ],
    },
    {
      id: "publish-material",
      label: "Publicar material",
      section: "cursos",
      permission: "teaching.manage",
      courseTarget: "/materiales?nuevo=1",
      phrases: [
        "subir archivo",
        "compartir material",
        "añadir un recurso",
        "publicar un pdf",
      ],
    },
    {
      id: "edit-module-content",
      label: "Editar materiales de un módulo",
      section: "cursos",
      permission: "teaching.manage",
      courseTarget: "/materiales",
      phrases: [
        "editar contenido de módulo",
        "actualizar módulo",
        "cambiar material del módulo",
      ],
    },
    {
      id: "manage-resource-access",
      label: "Gestionar acceso individual",
      section: "cursos",
      permission: "teaching.manage",
      target: "/cursos?accion=acceso#materias-asignadas",
      courseTarget: "/acceso",
      phrases: [
        "gestionar acceso",
        "desbloquear material",
        "compartir material con estudiante",
        "permitir entrega fuera de plazo",
        "dar acceso a un estudiante",
      ],
    },
    {
      id: "export-students",
      label: "Exportar estudiantes",
      section: "seguimiento",
      permission: ["teaching.manage", "dashboard.teacher"],
      target: "/seguimiento#exportar-estudiantes",
      phrases: [
        "descargar estudiantes",
        "descargar excel",
        "lista de alumnos",
        "descargar mis estudiantes",
      ],
    },
    {
      id: "review-enrollments",
      label: "Revisar solicitudes de inscripción",
      section: "inscripciones",
      permission: "teaching.enroll",
      phrases: [
        "aprobar inscripción",
        "rechazar inscripción",
        "solicitudes pendientes de matrícula",
      ],
    },
    {
      id: "publish-task",
      label: "Crear una tarea",
      section: "cursos",
      permission: "teaching.manage",
      courseTarget: "/tareas",
      phrases: ["publicar tarea", "poner trabajo", "crear actividad"],
    },
    {
      id: "publish-exam",
      label: "Publicar una evaluación",
      section: "cursos",
      permission: "teaching.manage",
      courseTarget: "/evaluaciones",
      phrases: ["crear examen", "publicar examen", "configurar evaluación"],
    },
    {
      id: "exam-results",
      label: "Ver resultados de evaluaciones",
      section: "cursos",
      permission: "teaching.manage",
      courseTarget: "/evaluaciones",
      phrases: [
        "resultados del grupo",
        "intentos y notas",
        "resultados de examen",
      ],
    },
  ],
  administrador: [
    {
      id: "review-accounts",
      label: "Revisar solicitudes de cuenta",
      section: "solicitudes",
      permission: "identity.review",
      phrases: [
        "aprobar una cuenta",
        "cuentas pendientes",
        "rechazar un registro",
      ],
    },
    {
      id: "assign-teacher",
      label: "Asignar docente",
      section: "docentes",
      permission: "academic.assign",
      target: "/docentes#asignar-docente",
      phrases: [
        "asignar profesor a una materia",
        "cambiar docente",
        "vincular un docente",
      ],
    },
    {
      id: "manage-enrollments",
      label: "Consultar matrículas",
      section: "matriculas",
      phrases: [
        "gestionar matrículas",
        "ver estudiantes matriculados",
        "estado de una matrícula",
      ],
    },
    {
      id: "manage-module-access",
      label: "Gestionar acceso a módulos",
      section: "matriculas",
      permission: "academic.access",
      phrases: [
        "gestionar acceso individual",
        "autorizar módulo",
        "habilitar módulo para estudiante",
        "cambiar vigencia de acceso",
      ],
    },
    {
      id: "edit-modules",
      label: "Editar módulos del temario",
      section: "cursos",
      permission: "academic.edit",
      courseTarget: "#temario",
      phrases: [
        "editar módulo",
        "actualizar módulo",
        "cambiar temario",
        "editar lecciones del módulo",
      ],
    },
    {
      id: "library-new",
      label: "Agregar una obra a la biblioteca",
      section: "gestion-biblioteca",
      permission: "academic.edit",
      target: "/gestion-biblioteca/nueva",
      phrases: [
        "agregar libro a la biblioteca",
        "nueva ficha de biblioteca",
        "cargar una obra",
        "registrar bibliografía",
      ],
    },
    {
      id: "library-visibility",
      label: "Publicar u ocultar fichas",
      section: "gestion-biblioteca",
      permission: "academic.edit",
      phrases: [
        "ocultar ficha",
        "ocultar libro de la biblioteca",
        "publicar ficha de biblioteca",
        "retirar obra de la biblioteca",
      ],
    },
    {
      id: "data-filters",
      label: "Filtrar el Centro de Datos",
      section: "datos",
      target: "/datos#filtros-datos",
      phrases: [
        "filtros del centro de datos",
        "filtrar indicadores",
        "cambiar período de un reporte",
      ],
    },
    {
      id: "export-students",
      label: "Exportar estudiantes",
      section: "usuarios",
      target: "/usuarios?kind=estudiante#exportar-usuarios",
      phrases: [
        "descargar estudiantes",
        "descargar excel",
        "lista de alumnos",
        "exportar usuarios",
      ],
    },
    {
      id: "export-teachers",
      label: "Exportar docentes",
      section: "docentes",
      target: "/docentes#exportar-docentes",
      phrases: ["descargar docentes", "descargar excel", "lista de profesores"],
    },
    {
      id: "export-courses",
      label: "Exportar cursos",
      section: "datos",
      target: "/datos?view=courses#exportar-csv",
      phrases: [
        "exportar materias",
        "descargar csv",
        "descargar excel",
        "reporte csv de cursos",
        "lista de materias publicadas",
      ],
    },
    {
      id: "export-unassigned-courses",
      label: "Exportar materias publicadas sin docente",
      section: "datos",
      target:
        "/datos?view=courses&courseState=publicado&assignment=sin_docente#exportar-csv",
      phrases: [
        "exportación de materias publicadas sin docente",
        "cursos sin profesor asignado",
        "exportar cursos sin docente",
        "descargar materias sin asignación",
      ],
    },
    {
      id: "manage-plans",
      label: "Gestionar planes de acceso",
      section: "pagos",
      permission: ["commerce.manage", "academic.read"],
      target: "/pagos#gestionar-planes",
      phrases: [
        "publicar un plan",
        "editar precios",
        "crear plan de pago",
        "cambiar precio de un curso",
      ],
    },
    {
      id: "review-payments",
      label: "Revisar pagos pendientes",
      section: "pagos",
      permission: ["commerce.manage", "academic.read"],
      phrases: [
        "verificar un pago",
        "aprobar comprobante",
        "revisar transferencias",
      ],
    },
    {
      id: "create-account",
      label: "Crear una cuenta",
      section: "usuarios",
      permission: "identity.manage",
      target: "/usuarios?alta=1",
      phrases: [
        "crear usuario",
        "dar de alta a una persona",
        "registrar nuevo docente",
      ],
    },
  ],
};

const sectionPermissions: Partial<
  Record<WorkspaceRole, Partial<Record<PortalSection, string>>>
> = {
  estudiante: {
    informes: "dashboard.student",
    progreso: "dashboard.student",
    pagos: "classroom.study",
    cursos: "classroom.study",
    asistencia: "classroom.study",
  },
  docente: {
    cursos: "teaching.manage",
    asistencia: "teaching.manage",
    informes: "dashboard.teacher",
    seguimiento: "dashboard.teacher",
    inscripciones: "teaching.enroll",
  },
  administrador: { pagos: "academic.read" },
};

export function portalActions(
  role: WorkspaceRole,
  user: PortalAccess,
  pathname?: string,
): PortalAction[] {
  const generalAdmin = user.roles.includes("administrador_general");
  if (!user.roles.includes(role) && !(role === "administrador" && generalAdmin))
    return [];
  const base = `/portal/${role}`;
  const courseId = pathname?.startsWith(`${base}/cursos/`)
    ? pathname.split("/")[4]
    : undefined;
  const course =
    courseId &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      courseId,
    )
      ? `${base}/cursos/${courseId}`
      : undefined;
  const navigation = portalNavigation(role, user).filter(({ section }) => {
    if (role === "administrador" && section === "pagos" && !generalAdmin)
      return false;
    const permission = sectionPermissions[role]?.[section];
    return !permission || user.permissions.includes(permission);
  });
  const items = new Map(navigation.map((item) => [item.section, item]));
  const actions = definitions[role].flatMap((definition): PortalAction[] => {
    const item = items.get(definition.section);
    const required =
      typeof definition.permission === "string"
        ? [definition.permission]
        : (definition.permission ?? []);
    if (
      !item ||
      !required.every((permission) => user.permissions.includes(permission))
    )
      return [];
    const label = definition.label ?? item.label;
    const href =
      course && definition.courseTarget !== undefined
        ? `${course}${definition.courseTarget}`
        : definition.target !== undefined
          ? `${base}${definition.target}`
          : item.href;
    return [
      {
        id: definition.id,
        section: item.section,
        sectionLabel: item.label,
        label,
        href,
        phrases: [label, ...definition.phrases],
      },
    ];
  });
  const sections = navigation.map(({ section, label, href }) => ({
    id: `section:${section}`,
    section,
    label,
    sectionLabel: label,
    href,
    phrases: [label],
  }));
  return [...actions, ...sections];
}

export function normalizePortalQuery(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\b(exel|excell|ecxel)\b/g, "excel")
    .replace(/\b(moudlo|modluo)\b/g, "modulo")
    .replace(/s{2,}\b/g, "s");
}

const stopWords = new Set(
  "a al aqui ayuda ayuden ayudame cual cuales como con de del desde donde el ella en es esta estan este esto hacer hago hay hola la las lo los me mi mis necesito nos para puedo puede que quiero se si son soy su sus tengo un una unas unos veo ver mirar y yo por favor".split(
    " ",
  ),
);

const synonyms = new Map(
  Object.entries({
    abra: "abrir",
    abre: "abrir",
    alumno: "estudiante",
    alumnos: "estudiante",
    estudiantes: "estudiante",
    archivos: "archivo",
    calificacion: "nota",
    calificaciones: "nota",
    notas: "nota",
    curso: "materia",
    cursos: "materia",
    materias: "materia",
    profesor: "docente",
    profesores: "docente",
    docentes: "docente",
    profe: "docente",
    exporto: "exportar",
    descarga: "exportar",
    descargar: "exportar",
    descargo: "exportar",
    exportacion: "exportar",
    exportaciones: "exportar",
    asignacion: "asignar",
    asigno: "asignar",
    editar: "actualizar",
    actualizo: "actualizar",
    editamos: "actualizar",
    edito: "actualizar",
    modulos: "modulo",
    solicitudes: "solicitud",
    inscripciones: "inscripcion",
    matriculas: "matricula",
    tareas: "tarea",
    pagos: "pago",
    examenes: "examen",
    evaluaciones: "evaluacion",
    xlsx: "excel",
  }),
);

function words(value: string): string[] {
  return [
    ...new Set(
      normalizePortalQuery(value)
        .split(" ")
        .filter((word) => word && !stopWords.has(word))
        .map((word) => synonyms.get(word) ?? word),
    ),
  ];
}

function nearby(a: string, b: string): boolean {
  if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1)
    return false;
  let first = 0;
  while (a[first] === b[first] && first < a.length) first++;
  if (a.length === b.length) {
    return (
      a.slice(first + 1) === b.slice(first + 1) ||
      (a[first] === b[first + 1] &&
        a[first + 1] === b[first] &&
        a.slice(first + 2) === b.slice(first + 2))
    );
  }
  const [shorter, longer] = a.length < b.length ? [a, b] : [b, a];
  return shorter.slice(first) === longer.slice(first + 1);
}

function phraseScore(query: string[], phrase: string[]): number {
  if (!phrase.length) return 0;
  const exact = query.every((word) => phrase.includes(word));
  if (exact && query.length === phrase.length) return 1;
  const matches = query.reduce(
    (total, word) =>
      total +
      (phrase.includes(word)
        ? 1
        : phrase.some((term) => nearby(word, term))
          ? 0.85
          : 0),
    0,
  );
  return (
    (matches / query.length) *
    (0.8 + 0.12 * Math.min(1, matches / phrase.length))
  );
}

export function rankPortalMatches(
  query: string,
  items: readonly { id: string; phrases: readonly string[] }[],
): { id: string; score: number }[] {
  if (query.length > 320) return [];
  const tokens = words(query);
  if (!tokens.length) return [];
  return items
    .map(({ id, phrases }) => ({
      id,
      score: Math.max(
        0,
        ...phrases.map((phrase) => phraseScore(tokens, words(phrase))),
      ),
    }))
    .filter(({ score }) => score >= 0.59)
    .sort((a, b) => b.score - a.score);
}

export function searchPortalActions(
  query: string,
  role: WorkspaceRole,
  user: PortalAccess,
  pathname?: string,
): PortalAction[] {
  const actions = portalActions(role, user, pathname);
  const byId = new Map(actions.map((action) => [action.id, action]));
  const ranked = rankPortalMatches(query, actions);
  const threshold = Math.max(0.59, (ranked[0]?.score ?? 0) - 0.23);
  const displayed = new Set<string>();
  return ranked
    .filter(({ score }) => score >= threshold)
    .flatMap(({ id }) => {
      const action = byId.get(id)!;
      const key = `${action.href}:${normalizePortalQuery(action.label)}`;
      if (displayed.has(key)) return [];
      displayed.add(key);
      return [action];
    })
    .slice(0, 8);
}

const exampleIds: Record<WorkspaceRole, readonly string[]> = {
  estudiante: ["recent-grades", "explore-courses", "payment-status"],
  docente: ["review-submissions", "manage-resource-access", "export-students"],
  administrador: [
    "assign-teacher",
    "export-unassigned-courses",
    "review-accounts",
  ],
};

export function portalSearchExamples(
  role: WorkspaceRole,
  user: PortalAccess,
  pathname?: string,
): PortalAction[] {
  const actions = portalActions(role, user, pathname);
  const picks = exampleIds[role].flatMap((id) =>
    actions.filter((action) => action.id === id),
  );
  return [
    ...picks,
    ...actions.filter((action) => !picks.includes(action)),
  ].slice(0, 3);
}
