export const libraryCourseTitles = `COALESCE((
  SELECT jsonb_agg(DISTINCT c.titulo ORDER BY c.titulo)
  FROM lms.modulo_biblioteca mb
  JOIN lms.modulos m ON m.id = mb.modulo_id AND m.publicado
  JOIN lms.cursos c ON c.id = m.curso_id AND c.estado = 'publicado'
  WHERE mb.item_id = b.id
), '[]'::jsonb) AS "courseTitles"`;
