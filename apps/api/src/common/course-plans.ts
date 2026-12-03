import type { CoursePlanOffer } from '@esapiens/contracts';

// Plan p must cover published content in all its courses, including bundles.
export const activePlan = `p.activo
  AND EXISTS(SELECT 1 FROM lms.plan_modulos pm WHERE pm.plan_id=p.id)
  AND NOT EXISTS(SELECT 1 FROM lms.plan_modulos pm JOIN lms.modulos m ON m.id=pm.modulo_id
    JOIN lms.cursos c ON c.id=m.curso_id WHERE pm.plan_id=p.id AND (NOT m.publicado OR c.estado<>'publicado'))`;

export const coursePlans = `SELECT covered.curso_id AS "courseId",p.id,p.nombre AS name,
    p.precio::text AS price,p.moneda AS currency,p.dias_acceso AS days
  FROM (SELECT DISTINCT pm.plan_id,m.curso_id FROM lms.plan_modulos pm
    JOIN lms.modulos m ON m.id=pm.modulo_id WHERE m.curso_id=ANY($1::uuid[])) covered
  JOIN lms.planes_acceso p ON p.id=covered.plan_id
  WHERE ${activePlan} ORDER BY covered.curso_id,p.moneda,p.precio,p.id`;

export type CoursePlanRow = CoursePlanOffer & { courseId: string };

export function plansByCourse(rows: CoursePlanRow[]) {
  const map = new Map<string, CoursePlanOffer[]>();
  for (const { courseId, ...offer } of rows) {
    const current = map.get(courseId) ?? [];
    current.push(offer);
    map.set(courseId, current);
  }
  return map;
}
