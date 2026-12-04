"use client";
import { useState, type FormEvent } from "react";
import type {
  AttendanceState,
  TeacherAttendanceSessionDetail,
} from "@esapiens/contracts";
import {
  ActionFeedback,
  useAcademicAction,
} from "@/features/classroom/academic-action";
import { Icon } from "@/shared/ui/icon";
import { attendanceStyles } from "./attendance-ui";

const states = Object.keys(attendanceStyles) as AttendanceState[];
type Row = { state: AttendanceState | null; justification: string };

/** Teacher roster: one state per student, saved as a single batch. */
export function AttendanceRosterForm({
  path,
  detail,
}: {
  path: string;
  detail: TeacherAttendanceSessionDetail;
}) {
  const action = useAcademicAction(path, true, "PUT");
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<Record<string, Row>>(() =>
    Object.fromEntries(
      detail.students.map((s) => [
        s.studentId,
        { state: s.state, justification: s.justification ?? "" },
      ]),
    ),
  );
  const editable = detail.session.editable;
  const marked = Object.values(rows).filter((r) => r.state !== null).length;
  const set = (id: string, row: Partial<Row>) => {
    setConfirming(false);
    setRows((current) => ({ ...current, [id]: { ...current[id], ...row } }));
  };
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const missing = detail.students.find(
      (s) =>
        rows[s.studentId].state === "justificado" &&
        !rows[s.studentId].justification.trim(),
    );
    if (missing) {
      setError(`Escribe el motivo de la falta justificada de ${missing.name}.`);
      return;
    }
    if (!marked) {
      setError("Marca la asistencia de al menos un estudiante.");
      return;
    }
    setError(null);
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setConfirming(false);
    void action.submit({
      records: detail.students
        .filter((s) => rows[s.studentId].state !== null)
        .map((s) => {
          const row = rows[s.studentId];
          return {
            studentId: s.studentId,
            state: row.state,
            ...(row.state === "justificado"
              ? { justification: row.justification.trim() }
              : {}),
          };
        }),
    });
  }
  if (!detail.students.length)
    return (
      <p className="mt-4 rounded-[var(--radius-control)] bg-surface-soft p-4 text-sm text-muted">
        Esta materia no tiene estudiantes con matrícula activa.
      </p>
    );
  return (
    <form onSubmit={submit} aria-busy={action.pending} className="mt-4">
      {!editable ? (
        <p className="mb-4 rounded-[var(--radius-control)] bg-surface-soft p-3 text-sm text-muted">
          Esta clase no admite registro: está cancelada o todavía no empezó.
        </p>
      ) : (
        <button
          type="button"
          className="button button-secondary mb-4"
          disabled={action.pending}
          onClick={() => {
            setConfirming(false);
            setRows((current) =>
              Object.fromEntries(
                Object.keys(current).map((id) => [
                  id,
                  { state: "presente", justification: "" },
                ]),
              ),
            );
          }}
        >
          <Icon name="check" className="h-4 w-4" /> Marcar todos presentes
        </button>
      )}
      <ul className="grid gap-3">
        {detail.students.map((student) => {
          const row = rows[student.studentId];
          const reasonId = `motivo-${student.studentId}`;
          return (
            <li
              key={student.studentId}
              className="rounded-[var(--radius-control)] border border-line bg-surface p-3"
            >
              <fieldset disabled={!editable || action.pending}>
                <legend className="text-sm font-semibold text-ink">
                  {student.name}
                  <span className="block text-xs font-normal text-muted">
                    {student.email}
                  </span>
                </legend>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {states.map((state) => {
                    const style = attendanceStyles[state];
                    const active = row.state === state;
                    return (
                      <button
                        key={state}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          set(student.studentId, {
                            state,
                            justification:
                              state === "justificado" ? row.justification : "",
                          })
                        }
                        className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[var(--radius-control)] border px-2 text-sm font-semibold ${active ? `${style.text} ${style.soft} border-current` : "border-line text-muted"}`}
                      >
                        <Icon name={style.icon} className="h-4 w-4 shrink-0" />
                        {style.label}
                      </button>
                    );
                  })}
                </div>
                {row.state === "justificado" && (
                  <label htmlFor={reasonId} className="form-label mt-3">
                    Motivo de la falta justificada
                    <input
                      id={reasonId}
                      className="form-input"
                      required
                      maxLength={300}
                      value={row.justification}
                      onChange={(e) =>
                        set(student.studentId, {
                          justification: e.target.value,
                        })
                      }
                      placeholder="Ej.: Certificado médico"
                    />
                  </label>
                )}
              </fieldset>
            </li>
          );
        })}
      </ul>
      {editable && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {confirming ? (
            <>
              <p className="text-sm text-ink" role="status">
                ¿Guardar la asistencia de {marked} de {detail.students.length}{" "}
                estudiantes?
              </p>
              <button
                type="submit"
                className="button button-primary"
                disabled={action.pending}
              >
                Confirmar
              </button>
              <button
                type="button"
                className="button button-secondary"
                onClick={() => setConfirming(false)}
              >
                Cancelar
              </button>
            </>
          ) : (
            <button
              type="submit"
              className="button button-primary"
              disabled={action.pending}
            >
              {action.pending ? "Guardando…" : "Guardar asistencia"}
            </button>
          )}
        </div>
      )}
      {error && (
        <p className="mt-3 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      <ActionFeedback feedback={action.feedback} />
    </form>
  );
}
