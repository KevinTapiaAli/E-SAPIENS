-- Gestión de contraseñas: cambio propio, restablecimiento por administración
-- y cambio obligatorio después de un restablecimiento.
-- La auditoría genérica (lms.auditar) ya omite password_hash y token_hash y
-- solo guarda nombres de campos, nunca valores; no requiere cambios.
ALTER TABLE lms.usuarios
 ADD COLUMN debe_cambiar_contrasena boolean NOT NULL DEFAULT false,
 ADD COLUMN contrasena_actualizada_en timestamptz;

COMMENT ON COLUMN lms.usuarios.debe_cambiar_contrasena IS 'true tras un restablecimiento administrativo: la sesión solo puede cambiar la contraseña o cerrarse.';
COMMENT ON COLUMN lms.usuarios.contrasena_actualizada_en IS 'Último cambio o restablecimiento de contraseña; NULL si no hubo cambios desde esta migración.';

-- Quién restableció a quién y por qué. Nunca guarda la contraseña temporal ni su hash.
CREATE TABLE lms.restablecimientos_contrasena (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 usuario_id uuid NOT NULL REFERENCES lms.usuarios,
 responsable_id uuid NOT NULL REFERENCES lms.usuarios,
 motivo text NOT NULL CHECK(motivo = btrim(motivo) AND length(motivo) BETWEEN 3 AND 300),
 creado_en timestamptz NOT NULL DEFAULT now(),
 CHECK(usuario_id <> responsable_id)
);

COMMENT ON TABLE lms.restablecimientos_contrasena IS 'Restablecimientos administrativos de contraseña (append-only), sin contraseñas ni hashes.';

CREATE INDEX restablecimientos_contrasena_usuario ON lms.restablecimientos_contrasena(usuario_id, creado_en DESC);
CREATE INDEX restablecimientos_contrasena_responsable ON lms.restablecimientos_contrasena(responsable_id);

CREATE TRIGGER auditar_restablecimiento_contrasena AFTER INSERT
 ON lms.restablecimientos_contrasena FOR EACH ROW EXECUTE FUNCTION lms.auditar();
CREATE TRIGGER restablecimiento_contrasena_inmutable BEFORE UPDATE OR DELETE
 ON lms.restablecimientos_contrasena FOR EACH ROW EXECUTE FUNCTION lms.prohibir_cambio();
