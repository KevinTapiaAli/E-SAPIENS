import Link from "next/link";
import type { PublicPage, StudentProgress } from "@esapiens/contracts";
import { attendanceSummary } from "@/features/attendance/attendance-rule";
import { StatusBadge } from "./portal-ui";
function AttendanceCell(counts: {
  attended: number;
  finished: number;
  justified: number;
}) {
  const { percent, detail } = attendanceSummary(counts);
  return (
    <>
      {percent}
      {detail && <span className="block text-xs text-muted">{detail}</span>}
    </>
  );
}

export function AcademicRecord({
  page,
  base,
  query,
}: {
  page: PublicPage<StudentProgress>;
  base: string;
  query: URLSearchParams;
}) {
  const next = new URLSearchParams(query);
  if (page.nextCursor) next.set("cursor", page.nextCursor);
  const first = new URLSearchParams(query);
  first.delete("cursor");
  return (
    <section id="cardex" className="mt-7 scroll-mt-24">
      <h2 className="text-xl font-semibold">Mi cárdex de aprendizaje</h2>
      <p className="my-3 text-sm text-muted">
        Promedio de los últimos intentos calificados, sin ponderación. No
        sustituye una nota final ni un certificado. Asistencia = (presente +
        tarde) / (clases finalizadas − justificadas); una clase finalizada sin
        registro cuenta como ausencia.
      </p>
      <div
        className="ui-card min-w-0 overflow-x-auto"
        role="region"
        aria-label="Historial personal de materias"
        tabIndex={0}
      >
        <table className="w-full min-w-[700px] text-left text-sm">
          <caption className="sr-only">Historial personal de materias</caption>
          <thead className="border-b border-line bg-surface-soft">
            <tr>
              {[
                "Materia",
                "Matrícula",
                "Lecciones",
                "Tareas / 100",
                "Entregas",
                "Asistencia",
              ].map((h) => (
                <th key={h} scope="col" className="p-4">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {page.items.map((r) => (
              <tr key={r.id} className="border-b border-line last:border-0">
                <th scope="row" className="p-4">
                  <Link
                    href={`/portal/estudiante/cursos/${r.courseId}`}
                    className="text-link"
                  >
                    {r.course}
                  </Link>
                </th>
                <td className="p-4">
                  <StatusBadge status={r.enrollmentStatus} />
                </td>
                <td className="p-4">
                  {r.percent === null
                    ? "Sin contenido"
                    : `${r.percent}% · ${r.completedLessons}/${r.totalLessons}`}
                </td>
                <td className="p-4">
                  {r.taskAverage ?? "Sin calificar"}
                  <span className="block text-xs text-muted">
                    {r.gradedTasks} tareas calificadas
                  </span>
                </td>
                <td className="p-4">{r.submittedTasks}</td>
                <td className="p-4">
                  <AttendanceCell
                    attended={r.attendedClasses}
                    finished={r.finishedClasses}
                    justified={r.justifiedClasses}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!page.items.length && (
          <p className="p-6 text-muted">
            No hay matrículas para esta consulta.
          </p>
        )}
      </div>
      <nav
        aria-label="Páginas del cárdex"
        className="mt-4 flex flex-wrap gap-3"
      >
        {query.has("cursor") && (
          <Link href={`${base}?${first}`} className="button button-secondary">
            Primera página
          </Link>
        )}
        {page.nextCursor && (
          <Link href={`${base}?${next}`} className="button button-secondary">
            Más materias →
          </Link>
        )}
      </nav>
    </section>
  );
}
