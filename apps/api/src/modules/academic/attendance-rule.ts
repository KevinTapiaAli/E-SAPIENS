// Single attendance rule for the whole system:
// percent = (presente + tarde) / (finished sessions − justificado) × 100.
// A justified absence does not penalize; a finished session without a valid
// record counts as an absence. With no countable session the percent is null.
export const attendanceStates = [
  'presente',
  'tarde',
  'ausente',
  'justificado',
] as const;
export type AttendanceState = (typeof attendanceStates)[number];

/** A record counts only when a teacher verified it or Meet/Zoom produced it. */
export const validAttendanceSql = (alias = 'a') =>
  `(${alias}.verificado_por IS NOT NULL OR ${alias}.fuente::text IN ('meet','zoom'))`;

/** Valid record that counts as attended (present or late). */
export const attendedSql = (alias = 'a') =>
  `(${validAttendanceSql(alias)} AND ${alias}.estado IN ('presente','tarde'))`;

/** Valid justified absence: removed from the denominator. */
export const justifiedSql = (alias = 'a') =>
  `(${validAttendanceSql(alias)} AND ${alias}.estado='justificado')`;

/** SQL percent with one decimal; null when nothing is countable. */
export const attendancePercentSql = (
  attended: string,
  finished: string,
  justified: string,
) =>
  `round((100.0*${attended}/nullif(${finished}-${justified},0))::numeric,1)::float8`;

export function attendancePercent(counts: {
  attended: number;
  finished: number;
  justified: number;
}): number | null {
  const countable = counts.finished - counts.justified;
  if (countable <= 0) return null;
  return Math.round((1000 * counts.attended) / countable) / 10;
}
