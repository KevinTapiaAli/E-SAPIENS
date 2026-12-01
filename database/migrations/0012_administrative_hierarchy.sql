-- Preserve role codes and account assignments; separate academic and financial authority.
UPDATE lms.roles SET nombre='Director académico' WHERE codigo='administrador';
UPDATE lms.roles SET nombre='Administrador general' WHERE codigo='administrador_general';
DELETE FROM lms.rol_permisos rp USING lms.roles r,lms.permisos p
WHERE rp.rol_id=r.id AND rp.permiso_id=p.id AND r.codigo='administrador' AND p.codigo='commerce.manage';
INSERT INTO lms.rol_permisos(rol_id,permiso_id)
SELECT r.id,p.id FROM lms.roles r CROSS JOIN lms.permisos p
WHERE r.codigo='administrador_general' AND p.codigo='commerce.manage'
ON CONFLICT(rol_id,permiso_id) DO NOTHING;
