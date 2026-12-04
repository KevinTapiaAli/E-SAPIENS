-- Attendance state with justification. Existing rows become 'presente', which
-- keeps the previous rule: a valid record counted as attended.
ALTER TABLE lms.asistencias
 ADD COLUMN estado text NOT NULL DEFAULT 'presente'
  CHECK(estado IN ('presente','tarde','ausente','justificado')),
 ADD COLUMN justificacion text;

ALTER TABLE lms.asistencias
 ADD CONSTRAINT asistencias_justificacion_estado CHECK(
  CASE WHEN estado='justificado'
   THEN justificacion IS NOT NULL AND length(btrim(justificacion)) > 0 AND length(justificacion) <= 300
   ELSE justificacion IS NULL
  END
 );

COMMENT ON COLUMN lms.asistencias.estado IS 'presente, tarde, ausente o justificado; la falta justificada no penaliza el porcentaje.';
COMMENT ON COLUMN lms.asistencias.justificacion IS 'Motivo obligatorio (máx. 300) solo cuando estado = justificado.';
