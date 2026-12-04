import Link from "next/link";
import type { DataCenterResult } from "@esapiens/contracts";

const fields = {
  days: {
    label: "Período de actividad",
    options: {
      "7": "Últimos 7 días completos",
      "30": "Últimos 30 días completos",
      "90": "Últimos 90 días completos",
    },
    fallback: "30",
  },
  state: {
    label: "Estado de matrícula",
    options: {
      todos: "Todos los estados",
      activa: "Activa",
      suspendida: "Suspendida",
      abandonada: "Abandonada registrada",
      cancelada: "Cancelada",
    },
    fallback: "todos",
  },
  stage: {
    label: "Avance y acceso",
    options: {
      todos: "Todos los niveles",
      sin_iniciar: "Sin iniciar (0 %)",
      en_curso: "En curso",
      completado: "Lecciones completadas (100 %)",
      sin_contenido: "Sin lecciones publicadas",
      sin_actividad: "Sin actividad ≥14 días",
      sin_cobertura: "Sin cobertura vigente",
    },
    fallback: "todos",
  },
  courseState: {
    label: "Estado de la materia",
    options: {
      todos: "Todos los estados",
      publicado: "Publicada",
      borrador: "Borrador",
      revision: "En revisión",
      archivado: "Archivada",
    },
    fallback: "todos",
  },
  assignment: {
    label: "Asignación docente",
    options: {
      todos: "Todas las asignaciones",
      sin_docente: "Sin docente habilitado",
    },
    fallback: "todos",
  },
  requestState: {
    label: "Estado de solicitud",
    options: {
      todos: "Todos los estados",
      pendiente: "Pendiente",
      aprobada: "Aprobada",
      rechazada: "Rechazada",
    },
    fallback: "todos",
  },
  direction: {
    label: "Dirección del orden",
    options: { asc: "Ascendente", desc: "Descendente" },
    fallback: "asc",
  },
  pageSize: {
    label: "Registros por página",
    options: { "10": "10", "20": "20", "50": "50", "100": "100" },
    fallback: "20",
  },
} satisfies Record<
  string,
  { label: string; options: Record<string, string>; fallback: string }
>;

type Filter = keyof typeof fields | "courseId" | "indicator" | "sort";
type FilterDefinition = {
  label: string;
  options: Record<string, string>;
  fallback: string;
};

const primaryFilters: Record<string, Filter[]> = {
  overview: ["days", "courseId"],
  courses: ["courseId", "courseState", "assignment"],
  students: ["courseId", "state", "stage"],
  teachers: ["courseId", "assignment", "days"],
  traffic: ["days", "courseId"],
  reports: ["indicator", "courseId", "days"],
};
const academicFilters = [
  "state",
  "stage",
  "courseState",
  "assignment",
  "requestState",
] as const;

export function dataCenterSortOptions(
  indicator: string | null,
): Record<string, string> {
  return {
    name:
      indicator === "courses"
        ? "Nombre de materia"
        : indicator === "traffic"
          ? "Día"
          : "Nombre",
    progress: "Avance",
    students: "Estudiantes",
    pending: "Pendientes",
    activity:
      indicator === "traffic" || indicator === "requests"
        ? "Fecha"
        : "Actividad",
  };
}

export function DataCenterFilters({
  base,
  view,
  query,
  data,
  indicators,
}: {
  base: string;
  view: string;
  query: URLSearchParams;
  data?: DataCenterResult;
  indicators: Record<string, string>;
}) {
  const courseOptions = data?.courseOptions ?? [];
  const courseId = query.get("courseId");
  const indicator = query.get("indicator");
  const definitions: Record<Filter, FilterDefinition> = {
    ...fields,
    courseId: {
      label: "Nombre de materia",
      options: {
        "": "Todas las materias",
        ...Object.fromEntries(
          courseOptions.map(({ id, title }) => [id, title]),
        ),
        ...(courseId && !courseOptions.some(({ id }) => id === courseId)
          ? { [courseId]: "Materia seleccionada" }
          : {}),
      },
      fallback: "",
    },
    indicator: {
      label: "Tipo de reporte",
      options: indicators,
      fallback: "students",
    },
    sort: {
      label: "Ordenar por",
      options: dataCenterSortOptions(indicator),
      fallback: view === "traffic" ? "activity" : "name",
    },
  };
  const primary =
    view === "reports" && indicator === "requests"
      ? [...primaryFilters.reports, "requestState" as const]
      : primaryFilters[view];
  const secondary = [
    "days" as const,
    ...(view === "traffic" ? [] : academicFilters),
    "sort" as const,
    "direction" as const,
    "pageSize" as const,
  ].filter((name) => !primary.includes(name));
  const select = (name: Filter) => {
    const { label, options, fallback } = definitions[name];
    return (
      <label key={name} className="form-label min-w-0">
        {label}
        <select
          name={name}
          defaultValue={query.get(name) ?? fallback}
          className="form-input"
        >
          {Object.entries(options).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
    );
  };

  return (
    <form
      id="filtros-datos"
      action={base}
      method="get"
      aria-label="Filtros del Centro de Datos"
      className="filter-row ui-card mb-5 scroll-mt-24 space-y-3 p-4"
    >
      <input type="hidden" name="view" value={view} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {primary.map(select)}
      </div>
      <details className="rounded-lg border border-line px-3">
        <summary className="text-link min-h-11 cursor-pointer py-3 text-sm font-semibold">
          Más filtros
        </summary>
        <div className="grid gap-3 pb-3 sm:grid-cols-2 xl:grid-cols-3">
          {secondary.map(select)}
        </div>
      </details>
      {data?.courseOptionsTruncated && (
        <p className="text-xs text-warning">
          El selector incluye las primeras 500 materias.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button className="button button-primary">Aplicar filtros</button>
        <Link className="button button-secondary" href={`${base}?view=${view}`}>
          Restablecer
        </Link>
      </div>
    </form>
  );
}

export function ActiveDataCenterFilters({
  data,
  query,
}: {
  data: DataCenterResult;
  query: URLSearchParams;
}) {
  const courseId = query.get("courseId");
  const active = academicFilters.flatMap((name) => {
    const field: FilterDefinition = fields[name];
    const value = query.get(name);
    return value && value !== field.fallback && field.options[value]
      ? [field.options[value]]
      : [];
  });
  if (courseId)
    active.unshift(
      data.courseOptions.find(({ id }) => id === courseId)?.title ??
        "Materia seleccionada",
    );
  if (
    data.indicator === "traffic" ||
    data.indicator === "requests" ||
    query.get("days") !== "30"
  )
    active.push(`Últimos ${data.period.days} días completos`);

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
      <span className="font-semibold">Filtros activos</span>
      {active.length ? (
        <ul className="flex flex-wrap gap-1.5">
          {active.map((label) => (
            <li key={label} className="rounded-md bg-surface-soft px-2 py-1">
              {label}
            </li>
          ))}
        </ul>
      ) : (
        <span>Todos los registros del alcance consultado</span>
      )}
    </div>
  );
}
