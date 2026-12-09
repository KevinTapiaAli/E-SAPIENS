import type { SessionUser, WorkspaceRole } from "@esapiens/contracts";
import {
  normalizePortalQuery,
  portalActions,
  rankPortalMatches,
} from "./portal-actions";

type HelpTopic = {
  id: string;
  action: string;
  question: string;
  answer: string;
  steps?: readonly string[];
  phrases?: readonly string[];
  contexts: readonly string[];
};

export type HelpEntry = Omit<HelpTopic, "action" | "phrases"> & {
  href: string;
  actionLabel: string;
  phrases: readonly string[];
};

const topics: Record<WorkspaceRole, readonly HelpTopic[]> = {
  estudiante: [
    {
      id: "estudiante-calificaciones",
      action: "recent-grades",
      question: "¿Dónde veo mis últimas notas?",
      answer:
        "En Notas recientes verás la nota, la fecha y la actividad evaluada. Abre la actividad para consultar su devolución.",
      phrases: ["mis notas", "ver mis calificaciones", "últimas notas"],
      contexts: ["aula", "progreso", "tareas"],
    },
    {
      id: "estudiante-inscripcion",
      action: "explore-courses",
      question: "¿Cómo solicito una inscripción?",
      answer: "El docente asignado revisa tu solicitud.",
      steps: [
        "Busca la materia en Explorar materias.",
        "Pulsa Quiero inscribirme y revisa el estado de tu solicitud.",
      ],
      phrases: [
        "enviar solicitud de inscripcion",
        "matricularme",
        "inscribirme",
      ],
      contexts: ["gestion", "oferta", "materias"],
    },
    {
      id: "estudiante-tareas",
      action: "view-tasks",
      question: "¿Dónde veo y entrego mis tareas?",
      answer: "Cada envío confirmado consume un intento.",
      steps: [
        "Abre tu materia y elige la tarea en Tareas y entregas.",
        "Revisa el plazo y tus intentos, y usa Enviar mi trabajo para entregar tu respuesta o enlace.",
      ],
      phrases: ["entregar mi trabajo", "tareas pendientes", "enviar una tarea"],
      contexts: ["aula", "tareas"],
    },
    {
      id: "estudiante-cardex",
      action: "academic-record",
      question: "¿Dónde está mi cárdex?",
      answer:
        "El Cárdex reúne los resultados y los indicadores de tu expediente académico.",
      contexts: ["gestion", "informes"],
    },
    {
      id: "estudiante-progreso",
      action: "progress",
      question: "¿Cómo consulto mi progreso?",
      answer:
        "Notas y progreso reúne tus avances. En cada materia puedes ver qué lecciones has completado y cuáles siguen pendientes.",
      phrases: ["como veo mi progreso", "porcentaje de avance"],
      contexts: ["aula", "progreso"],
    },
    {
      id: "estudiante-bloqueo",
      action: "blocked-access",
      question: "¿Por qué está bloqueado mi acceso?",
      answer:
        "El aula indica el motivo del bloqueo, por ejemplo, que terminó la vigencia de tu acceso al módulo.",
      steps: [
        "Abre la materia y consulta el estado del módulo.",
        "Si el módulo está habilitado pero un recurso sigue bloqueado, consulta con tu docente. Para revisar la vigencia de tu acceso, consulta con administración.",
      ],
      phrases: [
        "módulo bloqueado",
        "no puedo abrir un material",
        "no tengo acceso",
      ],
      contexts: ["cursos", "materiales", "lecciones"],
    },
    {
      id: "estudiante-estado-solicitud",
      action: "enrollment-status",
      question: "¿Dónde consulto una inscripción rechazada?",
      answer:
        "En Solicitudes de inscripción puedes ver si tu solicitud está pendiente, aprobada o rechazada. Abre la tarjeta de la materia para leer el motivo de la decisión.",
      phrases: [
        "estatus solicitud pendiente",
        "motivo del rechazo",
        "por qué rechazaron mi inscripción",
      ],
      contexts: ["oferta", "materias"],
    },
    {
      id: "estudiante-reenviar",
      action: "resend-enrollment",
      question: "¿Cómo reenvío una solicitud rechazada?",
      answer: "La tarjeta muestra si puedes volver a solicitar la inscripción.",
      steps: [
        "Lee el motivo del rechazo y completa el requisito indicado.",
        "Pulsa Volver a solicitar y revisa el nuevo estado.",
      ],
      phrases: ["reintentar solicitud rechazada", "volver a inscribirme"],
      contexts: ["oferta"],
    },
    {
      id: "estudiante-precios",
      action: "view-prices",
      question: "¿Dónde veo el precio de una materia?",
      answer:
        "El precio Desde indica el menor importe de los planes de esa moneda. En Ver planes de esta materia puedes comparar cobertura, vigencia e importe.",
      phrases: ["precio de la materia", "cuánto cuesta el curso"],
      contexts: ["oferta", "pagos"],
    },
    {
      id: "estudiante-compras",
      action: "purchases",
      question: "¿Dónde veo mis compras?",
      answer:
        "En Mis compras puedes revisar tus órdenes, importes y referencias de pago registradas.",
      phrases: ["historial de compras", "mis órdenes"],
      contexts: ["gestion", "pagos"],
    },
    {
      id: "estudiante-pagar",
      action: "pay",
      question: "¿Cómo pago un plan?",
      answer:
        "La institución revisa el pago antes de habilitar el acceso correspondiente.",
      steps: [
        "Elige un plan y crea la orden cuando esté disponible.",
        "Sigue las instrucciones institucionales y registra la referencia del pago.",
      ],
      phrases: ["pagar", "registrar comprobante", "transferencia"],
      contexts: ["pagos"],
    },
    {
      id: "estudiante-estado-pago",
      action: "payment-status",
      question: "¿Cómo consulto el estado de mi pago?",
      answer:
        "En Mis compras, busca la orden y revisa el estado de la referencia. Si figura Pendiente, la institución todavía debe revisarla.",
      phrases: ["confirmaron mi pago", "pago pendiente", "estado del pago"],
      contexts: ["pagos"],
    },
    {
      id: "estudiante-lecciones",
      action: "student-lessons",
      question: "¿Cómo continúo con mis lecciones?",
      answer:
        "Continúa con la lección sugerida en Aula virtual o abre una materia. Al terminar la lectura, pulsa Marcar como completada si está habilitado.",
      contexts: ["cursos", "lecciones"],
    },
    {
      id: "estudiante-evaluaciones",
      action: "student-exams",
      question: "¿Cómo rindo una evaluación?",
      answer:
        "Al iniciar la evaluación, empieza el plazo y se consume un intento.",
      steps: [
        "Abre Evaluaciones en tu materia y revisa la duración y los intentos.",
        "Pulsa Comenzar / recuperar intento y entrega tus respuestas antes del vencimiento.",
      ],
      phrases: ["rendir examen", "responder evaluación"],
      contexts: ["evaluaciones"],
    },
    {
      id: "estudiante-materias",
      action: "section:cursos",
      question: "¿Cómo consulto mis materias?",
      answer:
        "En Mis materias, abre el aula de una materia para ver sus contenidos y actividades.",
      contexts: ["aula", "cursos"],
    },
    {
      id: "estudiante-asistencia",
      action: "section:asistencia",
      question: "¿Cómo veo mi asistencia?",
      answer:
        "En Mi asistencia ves tu porcentaje por materia y el estado de cada clase finalizada: Asistió, Llegó tarde, No asistió o Justificado.",
      steps: [
        "Abre Mi asistencia.",
        "Elige la materia para ver el detalle de cada clase.",
      ],
      phrases: [
        "ver mi asistencia",
        "porcentaje de asistencia",
        "mis faltas",
        "cuantas faltas tengo",
      ],
      contexts: ["asistencia", "progreso"],
    },
    {
      id: "estudiante-alerta-asistencia",
      action: "section:asistencia",
      question: "¿Por qué aparece una alerta de asistencia?",
      answer:
        "La alerta aparece cuando tu asistencia en una materia baja del 80 %. Se calcula como (clases en las que asististe o llegaste tarde) / (clases finalizadas − faltas justificadas); una clase finalizada sin registro cuenta como ausencia. Si tu falta tuvo un motivo, consúltalo con tu docente: solo el docente puede justificarla.",
      phrases: [
        "alerta de asistencia",
        "asistencia baja",
        "aviso de asistencia",
      ],
      contexts: ["asistencia"],
    },
  ],
  docente: [
    {
      id: "docente-entregas",
      action: "review-submissions",
      question: "¿Dónde están las entregas por revisar?",
      answer:
        "Entregas por revisar reúne los envíos de tus materias asignadas.",
      steps: [
        "Filtra por materia, fecha o estado.",
        "Abre la fila que quieras atender para revisar el envío y sus intentos.",
      ],
      phrases: ["trabajos pendientes de revisar", "revisión de envíos"],
      contexts: ["aula", "tareas", "seguimiento"],
    },
    {
      id: "docente-calificar",
      action: "grade-submissions",
      question: "¿Cómo califico una entrega?",
      answer: "La calificación de una entrega se expresa sobre 100.",
      steps: [
        "Abre la entrega del estudiante.",
        "Escribe la nota, añade retroalimentación si corresponde y guarda.",
      ],
      phrases: ["calificar", "poner nota", "corregir una tarea"],
      contexts: ["tareas", "seguimiento"],
    },
    {
      id: "docente-materiales",
      action: "publish-material",
      question: "¿Cómo publico materiales?",
      answer:
        "Publica apoyos y referencias en los módulos de tus materias asignadas.",
      steps: [
        "Abre Materiales y referencias y pulsa Añadir material.",
        "Elige el módulo y completa el título y el contenido o enlace.",
        "Selecciona la opción de publicación y guarda.",
      ],
      phrases: ["crear materiales", "publicar un recurso"],
      contexts: ["materiales"],
    },
    {
      id: "docente-editar-modulo",
      action: "edit-module-content",
      question: "¿Cómo edito los materiales de un módulo?",
      answer:
        "En Materiales y referencias puedes actualizar el contenido que impartes. Para cambiar el título, el orden o la publicación del módulo, pide el cambio a administración.",
      steps: [
        "Abre la materia y localiza el material del módulo.",
        "Abre su editor, cambia lo necesario y guarda.",
      ],
      phrases: [
        "editar un módulo",
        "actualizar el módulo",
        "cambiar contenido del módulo",
      ],
      contexts: ["materiales", "cursos"],
    },
    {
      id: "docente-acceso-recursos",
      action: "manage-resource-access",
      question: "¿Cómo gestiono el acceso individual a un material o tarea?",
      answer:
        "El estudiante requiere acceso vigente al módulo. Compartir una tarea conserva su plazo de entrega.",
      steps: [
        "Abre la materia asignada y pulsa Gestionar acceso.",
        "Selecciona el recurso y la matrícula. Revisa el estado antes de aplicar el cambio.",
      ],
      phrases: [
        "desbloquear material para alumno",
        "habilitar un recurso al estudiante",
      ],
      contexts: ["acceso", "seguimiento", "materiales", "tareas"],
    },
    {
      id: "docente-exportar-estudiantes",
      action: "export-students",
      question: "¿Cómo exporto a mis estudiantes?",
      answer:
        "Abre la materia asignada y pulsa Exportar estudiantes a Excel para descargar la lista de esa materia.",
      phrases: [
        "descargar excel de mis estudiantes",
        "descargar lista de alumnos",
      ],
      contexts: ["cursos", "seguimiento"],
    },
    {
      id: "docente-solicitudes",
      action: "review-enrollments",
      question: "¿Cómo reviso una solicitud de inscripción reenviada?",
      answer:
        "En Solicitudes de inscripción, busca la materia o al estudiante. Si figura Pendiente, revisa el intento actual y registra la decisión y el motivo.",
      phrases: [
        "aprobar inscripción",
        "rechazar inscripción",
        "revisar inscripción reenviada",
      ],
      contexts: ["gestion", "inscripciones"],
    },
    {
      id: "docente-tareas",
      action: "publish-task",
      question: "¿Cómo publico una tarea?",
      answer: "Configura el plazo y los intentos antes de compartir la tarea.",
      steps: [
        "En Tareas y entregas abre Crear tarea.",
        "Completa el módulo, las instrucciones y las condiciones de entrega.",
        "Marca Publicar tarea para estudiantes con acceso y guarda.",
      ],
      phrases: ["publicar tareas", "crear una tarea"],
      contexts: ["tareas"],
    },
    {
      id: "docente-evaluaciones",
      action: "publish-exam",
      question: "¿Cómo publico una evaluación?",
      answer: "La evaluación se publica al guardar el formulario.",
      steps: [
        "En Evaluaciones abre Publicar evaluación y elige un módulo publicado.",
        "Completa la duración, los intentos, la nota mínima y las preguntas con su respuesta correcta.",
        "Revisa la configuración y guarda.",
      ],
      phrases: ["crear examen", "publicar una evaluación"],
      contexts: ["evaluaciones"],
    },
    {
      id: "docente-resultados",
      action: "exam-results",
      question: "¿Cómo consulto los resultados de una evaluación?",
      answer:
        "En Evaluaciones, elige Ver resultados del grupo para consultar sus intentos y calificaciones.",
      phrases: ["resultados del grupo", "notas de las evaluaciones"],
      contexts: ["evaluaciones", "informes"],
    },
    {
      id: "docente-calendario",
      action: "section:agenda",
      question: "¿Cómo organizo mi calendario?",
      answer:
        "Mi agenda reúne clases y actividades. Elige Mes, Semana o Próximos para filtrar eventos, crear recordatorios o descargar el período en formato iCalendar.",
      phrases: ["calendario", "recordatorios", "exportar ics"],
      contexts: ["agenda"],
    },
    {
      id: "docente-materias",
      action: "section:cursos",
      question: "¿Cómo consulto mis materias asignadas?",
      answer:
        "En Mis materias, elige la que impartes para preparar materiales, revisar tareas o consultar sus estudiantes.",
      contexts: ["aula", "cursos"],
    },
    {
      id: "docente-registrar-asistencia",
      action: "section:asistencia",
      question: "¿Cómo registro la asistencia de una clase?",
      answer:
        "Puedes registrar una clase en curso o finalizada; una clase cancelada o que todavía no empezó solo se puede ver.",
      steps: [
        "Abre Asistencia y elige la materia.",
        "En la clase, pulsa Registrar (o Editar si ya tiene registro).",
        "Marca Asistió, Llegó tarde, No asistió o Justificado para cada estudiante y pulsa Guardar asistencia.",
      ],
      phrases: [
        "tomar asistencia",
        "pasar lista",
        "registrar asistencia",
        "marcar asistencia",
      ],
      contexts: ["asistencia"],
    },
    {
      id: "docente-justificar-falta",
      action: "section:asistencia",
      question: "¿Qué pasa si justifico una falta?",
      answer:
        "La falta justificada no penaliza al estudiante: esa clase se descuenta del total. El porcentaje es (asistió + llegó tarde) / (clases finalizadas − justificadas). Debes indicar el motivo, de 1 a 300 caracteres.",
      phrases: [
        "justificar una falta",
        "falta justificada",
        "justificar inasistencia",
      ],
      contexts: ["asistencia"],
    },
  ],
  administrador: [
    {
      id: "admin-solicitudes",
      action: "review-accounts",
      question: "¿Cómo reviso solicitudes de cuenta?",
      answer:
        "En Solicitudes de cuenta, abre el registro pendiente, revisa los datos y registra tu decisión con su motivo.",
      phrases: ["aprobar una cuenta", "revisar cuentas pendientes"],
      contexts: ["gestion", "solicitudes"],
    },
    {
      id: "admin-docentes",
      action: "assign-teacher",
      question: "¿Cómo asigno un docente a una materia?",
      answer: "La asignación incluye la revisión de la formación del docente.",
      steps: [
        "En Docentes y asignaciones, abre el formulario de asignación.",
        "Elige docente y materia, escribe el motivo, confirma la revisión de formación y guarda.",
      ],
      phrases: ["asignar docentes", "como asignar profe"],
      contexts: ["gestion", "docentes"],
    },
    {
      id: "admin-matriculas",
      action: "manage-enrollments",
      question: "¿Cómo consulto las matrículas?",
      answer:
        "En Matrículas y acceso, busca por estudiante o materia. Abre el registro para consultar los módulos autorizados y su vigencia.",
      phrases: ["consultar mis matrículas", "ver estudiantes inscritos"],
      contexts: ["gestion", "matriculas"],
    },
    {
      id: "admin-datos",
      action: "data-filters",
      question: "¿Cómo filtro en el Centro de Datos?",
      answer:
        "Los filtros disponibles dependen de la vista. En Estudiantes, cada fila representa una matrícula.",
      steps: [
        "Abre la vista que corresponda, por ejemplo Materias.",
        "Selecciona filtros como estado de la materia y asignación docente. Pulsa Aplicar filtros.",
      ],
      phrases: [
        "centro de datos",
        "estadísticas",
        "indicadores",
        "filtrar cursos publicados",
      ],
      contexts: ["datos"],
    },
    {
      id: "admin-exportar-sin-docente",
      action: "export-unassigned-courses",
      question: "¿Cómo exporto las materias publicadas sin docente?",
      answer:
        "El enlace abre Materias con los filtros Publicado y Sin docente habilitado aplicados. Descarga el CSV para conservar ese conjunto.",
      phrases: ["materias sin docente", "cursos publicados sin profesor"],
      contexts: ["datos"],
    },
    {
      id: "admin-exportar-materias",
      action: "export-courses",
      question: "¿Cómo exporto la lista de materias?",
      answer:
        "En la vista Materias, revisa los filtros y descarga el CSV. La descarga respeta los filtros aplicados.",
      phrases: [
        "exportar cursos",
        "descargar excel de materias",
        "exportar informe de cursos",
      ],
      contexts: ["datos"],
    },
    {
      id: "admin-exportar",
      action: "export-students",
      question: "¿Cómo exporto estudiantes?",
      answer:
        "Desde Usuarios, elige Estudiantes, aplica los filtros y descarga el Excel con ese conjunto.",
      phrases: ["exportar alumnos", "descargar excel de estudiantes"],
      contexts: ["usuarios"],
    },
    {
      id: "admin-exportar-docentes",
      action: "export-teachers",
      question: "¿Cómo exporto docentes?",
      answer:
        "En Docentes y asignaciones, aplica la búsqueda y los filtros antes de descargar el Excel.",
      phrases: ["exportar profesores", "descargar lista de docentes"],
      contexts: ["docentes"],
    },
    {
      id: "admin-planes",
      action: "manage-plans",
      question: "¿Cómo gestiono los planes de una materia?",
      answer:
        "En Pagos y planes puedes publicar un plan para los módulos publicados de una materia.",
      steps: [
        "Elige una materia publicada.",
        "Escribe el nombre del plan e indica el precio, la moneda y los días de acceso.",
        "Pulsa Publicar plan.",
      ],
      phrases: ["crear un plan", "definir el precio de un plan"],
      contexts: ["pagos"],
    },
    {
      id: "admin-pagos",
      action: "review-payments",
      question: "¿Cómo reviso un pago manual?",
      answer:
        "La confirmación de un pago revisado registra los accesos correspondientes.",
      steps: [
        "Abre la referencia pendiente y verifica la orden, el importe y el ingreso bancario.",
        "Registra la decisión acompañada de su motivo.",
      ],
      phrases: ["aprobar pagos", "comprobante de transferencia"],
      contexts: ["pagos"],
    },
    {
      id: "admin-materias",
      action: "edit-modules",
      question: "¿Cómo edito la estructura de un módulo?",
      answer:
        "En Materias y temarios puedes cambiar los datos de un módulo desde Temario y contenido.",
      steps: [
        "Selecciona la materia y busca el módulo.",
        "Pulsa Editar módulo, revisa los cambios y guarda.",
      ],
      phrases: [
        "editar módulo",
        "actualizar módulo",
        "cambiar título del módulo",
      ],
      contexts: ["cursos"],
    },
    {
      id: "admin-biblioteca-agregar",
      action: "library-new",
      question: "¿Cómo agrego una obra a la biblioteca?",
      answer:
        "En Gestión académica, Biblioteca, crea la ficha con sus datos, autores y capítulos. No se sube el archivo: la ficha solo describe la obra.",
      steps: [
        "Pulsa Nueva ficha y completa título, tipo, descripción y, si los tienes, editorial, año e ISBN.",
        "Agrega autores y capítulos en orden, y en Usar como bibliografía elige materia, módulo y cita.",
        "Marca Publicar en la biblioteca si ya debe verse y guarda la ficha.",
      ],
      phrases: [
        "agregar libro a la biblioteca",
        "nueva ficha de biblioteca",
        "cargar una obra",
      ],
      contexts: ["gestion-biblioteca"],
    },
    {
      id: "admin-biblioteca-ocultar",
      action: "library-visibility",
      question: "¿Cómo oculto una ficha?",
      answer:
        "Ocultar retira la ficha de la biblioteca pública sin borrarla; los estudiantes que la guardaron la recuperan si vuelves a publicarla.",
      steps: [
        "En Biblioteca, busca la ficha o filtra por Publicadas.",
        "Pulsa Ocultar, escribe un motivo si quieres y confirma.",
        "Para mostrarla de nuevo, filtra por Ocultas y pulsa Publicar.",
      ],
      phrases: [
        "ocultar ficha",
        "ocultar libro de la biblioteca",
        "retirar obra de la biblioteca",
      ],
      contexts: ["gestion-biblioteca"],
    },
    {
      id: "admin-vigencia",
      action: "manage-module-access",
      question: "¿Cómo gestiono el acceso de un estudiante a un módulo?",
      answer: "La autorización se configura en la matrícula de ese estudiante.",
      steps: [
        "Busca al estudiante y su materia en Matrículas y acceso.",
        "Abre Definir módulos y vigencia, elige los módulos, la duración y el motivo, y guarda.",
      ],
      phrases: [
        "habilitar módulo a un estudiante",
        "cambiar vigencia de acceso",
      ],
      contexts: ["matriculas"],
    },
    {
      id: "admin-usuarios",
      action: "create-account",
      question: "¿Cómo creo una cuenta?",
      answer:
        "En Crear una cuenta, registra nombre, correo, contraseña inicial, perfil y motivo. Para una cuenta docente, completa también la formación.",
      phrases: ["crear usuario", "alta de un usuario"],
      contexts: ["usuarios"],
    },
  ],
};

export function helpEntries(
  role: WorkspaceRole,
  permissions: readonly string[],
  pathname: string,
  roles: readonly SessionUser["roles"][number][] = [role],
): HelpEntry[] {
  const base = "/portal/" + role;
  if (pathname !== base && !pathname.startsWith(base + "/")) return [];

  const actions = new Map(
    portalActions(
      role,
      { permissions: [...permissions], roles: [...roles] },
      pathname,
    ).map((action) => [action.id, action] as const),
  );
  return topics[role].flatMap(({ action, phrases, ...topic }) => {
    const destination = actions.get(action);
    if (!destination) return [];
    return [
      {
        ...topic,
        href: destination.href,
        actionLabel: destination.label,
        phrases: [topic.question, ...destination.phrases, ...(phrases ?? [])],
      },
    ];
  });
}

function contextScore(entry: HelpEntry, pathname: string) {
  const segments = pathname.split("/").slice(3);
  return Math.max(
    0,
    ...entry.contexts.map((context) => segments.lastIndexOf(context) + 1),
  );
}

export function suggestedHelp(
  entries: HelpEntry[],
  pathname: string,
): HelpEntry[] {
  return [...entries]
    .sort((a, b) => contextScore(b, pathname) - contextScore(a, pathname))
    .slice(0, 3);
}

type HelpResult = { answer: HelpEntry | null; choices: HelpEntry[] };

const moduleChoices = new Set([
  "admin-materias",
  "admin-vigencia",
  "docente-editar-modulo",
  "docente-acceso-recursos",
]);

export function resolveHelp(
  query: string,
  entries: HelpEntry[],
  pathname: string,
): HelpResult {
  if (!query.trim() || query.length > 320) return { answer: null, choices: [] };
  const normalized = normalizePortalQuery(query);
  const exact = entries.find(
    (entry) => normalizePortalQuery(entry.question) === normalized,
  );
  if (exact) return { answer: exact, choices: [] };

  if (
    /\b(actualiz\w*|edit\w*|cambi\w*|modifi\w*)\b/.test(normalized) &&
    /\bmodulos?\b/.test(normalized) &&
    /\b(estudiantes?|alumn[oa]s?)\b/.test(normalized) &&
    !/\b(acceso|vigencia|material(?:es)?|desbloque\w*)\b/.test(normalized)
  ) {
    const options = entries.filter((entry) => moduleChoices.has(entry.id));
    if (options.length > 1) return { answer: null, choices: options };
    return { answer: options[0] ?? null, choices: [] };
  }

  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const ranked = rankPortalMatches(query, entries);
  const score = ranked[0]?.score;
  if (score === undefined) return { answer: null, choices: [] };
  const options = ranked
    .filter((match) => match.score >= 0.6 && score - match.score < 0.1)
    .flatMap((match) => {
      const entry = byId.get(match.id);
      return entry ? [entry] : [];
    })
    .sort((a, b) => contextScore(b, pathname) - contextScore(a, pathname))
    .slice(0, 3);

  if (options.length > 1) return { answer: null, choices: options };
  return { answer: options[0] ?? null, choices: [] };
}
