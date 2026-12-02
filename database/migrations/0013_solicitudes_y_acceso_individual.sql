ALTER TABLE lms.solicitudes_inscripcion
 ADD COLUMN intento integer NOT NULL DEFAULT 1 CHECK(intento > 0);

CREATE TABLE lms.decisiones_solicitud_inscripcion (
 solicitud_id uuid NOT NULL REFERENCES lms.solicitudes_inscripcion,
 intento integer NOT NULL CHECK(intento > 0),
 estado text NOT NULL CHECK(estado IN ('aprobada','rechazada')),
 revisado_por uuid NOT NULL REFERENCES lms.usuarios,
 revisado_en timestamptz NOT NULL,
 motivo text NOT NULL,
 PRIMARY KEY(solicitud_id,intento)
);

INSERT INTO lms.decisiones_solicitud_inscripcion
 SELECT id,intento,estado,revisado_por,revisado_en,motivo
 FROM lms.solicitudes_inscripcion WHERE estado IN ('aprobada','rechazada');

CREATE FUNCTION lms.registrar_decision_inscripcion() RETURNS trigger
 LANGUAGE plpgsql SET search_path=lms,public AS $$
BEGIN
 IF NEW.estado IN ('aprobada','rechazada')
    AND (TG_OP='INSERT' OR OLD.estado IS DISTINCT FROM NEW.estado) THEN
  INSERT INTO decisiones_solicitud_inscripcion
  VALUES(NEW.id,NEW.intento,NEW.estado,NEW.revisado_por,NEW.revisado_en,NEW.motivo);
 END IF;
 RETURN NEW;
END $$;

CREATE TRIGGER registrar_decision_inscripcion
 AFTER INSERT OR UPDATE OF estado ON lms.solicitudes_inscripcion
 FOR EACH ROW EXECUTE FUNCTION lms.registrar_decision_inscripcion();

ALTER TABLE lms.materiales_docentes ADD UNIQUE(id,curso_id);

CREATE TABLE lms.accesos_recurso_docente (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 inscripcion_id uuid NOT NULL,
 curso_id uuid NOT NULL,
 material_id uuid,
 tarea_id uuid,
 otorgado_por uuid NOT NULL REFERENCES lms.usuarios,
 creado_en timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(inscripcion_id,curso_id) REFERENCES lms.inscripciones(id,curso_id),
 FOREIGN KEY(material_id,curso_id) REFERENCES lms.materiales_docentes(id,curso_id),
 FOREIGN KEY(tarea_id,curso_id) REFERENCES lms.tareas(id,curso_id),
 CHECK(num_nonnulls(material_id,tarea_id)=1),
 UNIQUE NULLS NOT DISTINCT(inscripcion_id,material_id,tarea_id)
);

CREATE TRIGGER auditar_acceso_recurso_docente AFTER INSERT
 ON lms.accesos_recurso_docente FOR EACH ROW EXECUTE FUNCTION lms.auditar();
