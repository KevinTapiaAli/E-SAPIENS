import { progressCte } from './progress.queries';
import { taskPublishedForSubmission } from './resource-access';

// progressCte ya limita las matrículas al estudiante autenticado.
export const studentHomeQuery = `${progressCte}, active_courses AS (
  SELECT p.id,p."courseId",p.course,p."totalLessons",p."completedLessons",p.percent,
    p.stage,p."lastActivityAt",p."enrolledAt"
  FROM progress p JOIN lms.cursos c ON c.id=p."courseId" WHERE c.estado='publicado'
), accessible_modules AS (
  SELECT a.*,m.id AS module_id,m.titulo AS module,m.orden AS module_order
  FROM active_courses a JOIN lms.modulos m ON m.curso_id=a."courseId"
  WHERE m.publicado AND lms.puede_acceder_modulo($1,m.id)
), next_lesson AS (
  SELECT l.id,l.titulo AS title,a.module,a."courseId",a.course,l.duracion_minutos AS "durationMinutes"
  FROM accessible_modules a JOIN lms.lecciones l ON l.modulo_id=a.module_id
  LEFT JOIN lms.progreso_lecciones p ON p.leccion_id=l.id AND p.inscripcion_id=a.id
  WHERE l.publicada AND p.completado_en IS NULL
  ORDER BY a."lastActivityAt" DESC NULLS LAST,a."enrolledAt" DESC,a."courseId",a.module_order,l.orden
  LIMIT 1
), home_grades AS (
  SELECT e.id,t.id AS "activityId",t.titulo AS title,a."courseId",a.course,
    'tarea' AS kind,e.nota::float8 AS score,100 AS scale,e.calificado_en AS "gradedAt"
  FROM accessible_modules a JOIN lms.tareas t ON t.modulo_id=a.module_id
  JOIN lms.entregas_tarea e ON e.tarea_id=t.id AND e.inscripcion_id=a.id
  WHERE ${taskPublishedForSubmission} AND e.nota IS NOT NULL
  UNION ALL
  SELECT i.id,e.id,e.titulo,a."courseId",a.course,'evaluacion',i.nota::float8,100,i.calificado_en
  FROM accessible_modules a JOIN lms.evaluaciones e ON e.modulo_id=a.module_id
  JOIN lms.intentos_evaluacion i ON i.evaluacion_id=e.id AND i.inscripcion_id=a.id
  WHERE e.publicada AND e.tipo='modulo' AND i.estado='calificado'
), latest_home_grades AS (
  SELECT DISTINCT ON(kind,"activityId") * FROM home_grades
  ORDER BY kind,"activityId","gradedAt" DESC,id
), recent_grades AS (
  SELECT * FROM latest_home_grades ORDER BY "gradedAt" DESC,id LIMIT 5
)
SELECT (SELECT row_to_json(n) FROM next_lesson n) AS "nextLesson",
  coalesce((SELECT jsonb_agg(g ORDER BY g."gradedAt" DESC,g.id) FROM recent_grades g),'[]') AS grades,
  coalesce((SELECT jsonb_agg(jsonb_build_object(
    'courseId',a."courseId",'course',a.course,'totalLessons',a."totalLessons",'completedLessons',a."completedLessons",
    'percent',a.percent,'stage',a.stage)
    ORDER BY (a."courseId"=(SELECT "courseId" FROM next_lesson)) DESC NULLS LAST,
      CASE a.stage WHEN 'en_curso' THEN 0 WHEN 'sin_iniciar' THEN 1 WHEN 'completado' THEN 2 ELSE 3 END,
      a."lastActivityAt" DESC NULLS LAST,lower(a.course),a."courseId") FROM active_courses a),'[]') AS courses`;
