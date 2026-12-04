// Mirror of apps/api/src/modules/academic/attendance-rule.ts for the web views:
// percent = (presente + tarde) / (finished sessions − justificado) × 100.
// With no countable session the percent is null ("Sin clases aún").
export type AttendanceCounts = {
  attended: number;
  finished: number;
  justified: number;
};

export function attendancePercent(counts: AttendanceCounts): number | null {
  const countable = counts.finished - counts.justified;
  if (countable <= 0) return null;
  return Math.round((1000 * counts.attended) / countable) / 10;
}

export const formatPercent = (value: number | null) =>
  value === null ? "Sin clases aún" : `${value.toLocaleString("es-BO")} %`;

/** One-line summary used by Notas y progreso and the Cárdex. */
export function attendanceSummary(counts: AttendanceCounts): {
  percent: string;
  detail: string | null;
} {
  const value = attendancePercent(counts);
  if (value === null) return { percent: formatPercent(null), detail: null };
  const countable = counts.finished - counts.justified;
  const justified =
    counts.justified === 1
      ? " · 1 justificada"
      : counts.justified > 1
        ? ` · ${counts.justified} justificadas`
        : "";
  return {
    percent: formatPercent(value),
    detail: `${counts.attended} de ${countable} clases computables${justified}`,
  };
}
