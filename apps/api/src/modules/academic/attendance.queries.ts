// Attendance reads. Every value is a bound parameter; only validated records count.
import { validAttendanceSql } from './attendance-rule';

const valid = validAttendanceSql('a');

/** $1 course, $2 actor, $3 verified role. Admin sees every course, a teacher only assigned ones. */
export const attendanceCourseScopeSql = `SELECT c.id FROM lms.cursos c
  WHERE c.id=$1 AND ($3::text='administrador'
    OR EXISTS(SELECT 1 FROM lms.curso_docentes d WHERE d.curso_id=c.id AND d.docente_id=$2))`;

/** $1 course, optional $2 session. Counts are over active enrollments. */
export const teacherSessionsSql = `SELECT sc.id,sc.titulo AS title,sc.plataforma AS platform,
    sc.inicia_en AS "startsAt",sc.termina_en AS "endsAt",sc.estado AS status,
    count(i.id)::int AS enrolled,
    count(a.id) FILTER(WHERE ${valid})::int AS recorded,
    count(a.id) FILTER(WHERE ${valid} AND a.estado='presente')::int AS present,
    count(a.id) FILTER(WHERE ${valid} AND a.estado='tarde')::int AS late,
    count(a.id) FILTER(WHERE ${valid} AND a.estado='justificado')::int AS justified,
    (sc.estado<>'cancelada' AND NOT (sc.estado='programada' AND sc.inicia_en>now())) AS editable
  FROM lms.sesiones_clase sc
  LEFT JOIN lms.inscripciones i ON i.curso_id=sc.curso_id AND i.estado='activa'
  LEFT JOIN lms.asistencias a ON a.sesion_id=sc.id AND a.usuario_id=i.estudiante_id
  WHERE sc.curso_id=$1 AND ($2::uuid IS NULL OR sc.id=$2)
  GROUP BY sc.id ORDER BY sc.inicia_en DESC,sc.id LIMIT 200`;

/** $1 session, $2 course: roster of active enrollments with their valid record. */
export const sessionRosterSql = `SELECT u.id AS "studentId",u.nombres||' '||u.apellidos AS name,u.email,
    CASE WHEN ${valid} THEN a.estado END AS state,
    CASE WHEN ${valid} THEN a.justificacion END AS justification,
    CASE WHEN ${valid} THEN a.fuente END AS source
  FROM lms.inscripciones i JOIN lms.usuarios u ON u.id=i.estudiante_id
  LEFT JOIN lms.asistencias a ON a.sesion_id=$1 AND a.usuario_id=i.estudiante_id
  WHERE i.curso_id=$2 AND i.estado='activa'
  ORDER BY lower(u.apellidos),lower(u.nombres),u.id`;

/**
 * $1 student. Finished sessions since enrollment, as in progress. A session
 * without a valid record is reported as absent with recorded=false.
 */
export const studentAttendanceSql = `WITH enrolled AS (
  SELECT i.curso_id,i.inscrito_en,c.titulo FROM lms.inscripciones i JOIN lms.cursos c ON c.id=i.curso_id
  WHERE i.estudiante_id=$1 AND i.estado='activa'
), sessions AS (
  SELECT e.curso_id,sc.id,sc.titulo,sc.inicia_en,sc.termina_en,
    CASE WHEN ${valid} THEN a.estado ELSE 'ausente' END AS state,
    CASE WHEN ${valid} THEN a.justificacion END AS justification,
    coalesce(${valid},false) AS recorded
  FROM enrolled e JOIN lms.sesiones_clase sc ON sc.curso_id=e.curso_id
    AND sc.estado='finalizada' AND sc.inicia_en>=e.inscrito_en
  LEFT JOIN lms.asistencias a ON a.sesion_id=sc.id AND a.usuario_id=$1
)
SELECT e.curso_id AS "courseId",e.titulo AS course,count(s.id)::int AS finished,
  count(s.id) FILTER(WHERE s.state='presente')::int AS present,
  count(s.id) FILTER(WHERE s.state='tarde')::int AS late,
  count(s.id) FILTER(WHERE s.state='ausente')::int AS absent,
  count(s.id) FILTER(WHERE s.state='justificado')::int AS justified,
  coalesce(jsonb_agg(jsonb_build_object('id',s.id,'title',s.titulo,'startsAt',s.inicia_en,'endsAt',s.termina_en,
    'state',s.state,'recorded',s.recorded,'justification',s.justification) ORDER BY s.inicia_en,s.id)
    FILTER(WHERE s.id IS NOT NULL),'[]'::jsonb) AS sessions
FROM enrolled e LEFT JOIN sessions s ON s.curso_id=e.curso_id
GROUP BY e.curso_id,e.titulo ORDER BY lower(e.titulo),e.curso_id`;

/** $1 session, $2 teacher, $3 records [{student, state, justification}]. */
export const saveAttendanceSql = `INSERT INTO lms.asistencias(sesion_id,usuario_id,tipo,fuente,verificado_por,estado,justificacion)
  SELECT $1,r.student,'estudiante','manual',$2,r.state,r.justification
  FROM jsonb_to_recordset($3::jsonb) AS r(student uuid,state text,justification text)
  ON CONFLICT (sesion_id,usuario_id) DO UPDATE SET fuente='manual',verificado_por=EXCLUDED.verificado_por,
    estado=EXCLUDED.estado,justificacion=EXCLUDED.justificacion,updated_at=now()`;
