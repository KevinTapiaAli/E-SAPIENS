import Link from "next/link";
import type { StudentHome } from "@esapiens/contracts";
import { formatAccessTime } from "@/features/classroom/format-time";
import { StatePanel } from "@/shared/ui/state-panel";
import { portalSectionLabels } from "./navigation";

const scoreFormat = new Intl.NumberFormat("es-BO", {
  maximumFractionDigits: 2,
});

export function StudentGrades({
  grades,
  timeZone,
  courseFiltered = false,
}: {
  grades?: StudentHome["grades"];
  timeZone: string;
  courseFiltered?: boolean;
}) {
  if (!grades?.length)
    return (
      <div className="my-3">
        <StatePanel
          as="h3"
          compact
          type={grades ? "empty" : "error"}
          title={
            !grades
              ? "No pudimos cargar tus calificaciones"
              : courseFiltered
                ? "No hay notas recientes de esta materia"
                : "Aún no hay calificaciones"
          }
          description={
            !grades
              ? "Vuelve a abrir la página para reintentar."
              : courseFiltered
                ? "Consulta todas las materias para ver tus últimas calificaciones."
                : "Verás aquí los resultados de tus tareas y evaluaciones calificados."
          }
          action={
            grades &&
            !courseFiltered && (
              <Link
                href="/portal/estudiante/cursos"
                className="text-link inline-flex min-h-11 items-center"
              >
                {portalSectionLabels.myCourses}
              </Link>
            )
          }
        />
      </div>
    );

  return (
    <table className="w-full table-fixed border-collapse text-left text-sm">
      <caption className="sr-only">
        Última nota calificada de cada actividad reciente
      </caption>
      <thead className="border-b border-line text-xs text-muted">
        <tr>
          <th scope="col" className="py-3 font-semibold">
            Actividad
          </th>
          <th scope="col" className="w-20 py-3 text-right font-semibold">
            Nota
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {grades.map((grade) => (
          <tr key={`${grade.kind}:${grade.id}`}>
            <th scope="row" className="py-3 pr-2 align-top font-normal">
              <Link
                className="text-link inline-flex min-h-11 items-center break-words font-semibold"
                href={`/portal/estudiante/cursos/${grade.courseId}/${grade.kind === "tarea" ? `tareas/${grade.activityId}` : "evaluaciones"}`}
              >
                {grade.title}
              </Link>
              <span className="block break-words text-xs text-muted">
                {grade.kind === "tarea" ? "Tarea" : "Evaluación"} ·{" "}
                {grade.course}
              </span>
              <time
                dateTime={grade.gradedAt}
                className="block text-xs text-muted"
              >
                {formatAccessTime(grade.gradedAt, timeZone)}
              </time>
            </th>
            <td className="py-3 text-right align-top font-semibold tabular-nums text-ink">
              {scoreFormat.format(grade.score)} / {grade.scale}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
