# language: es
Característica: RF-05 · Docencia y aprendizaje con acceso por recurso
  Como docente asignado a una materia,
  quiero habilitar materiales y tareas para matrículas concretas y revisar sus entregas,
  para acompañar a cada estudiante sin acceder a materias que no me corresponden.

  Escenario: El docente habilita una tarea para una sola matrícula
    Dado un docente asignado y dos estudiantes matriculados con acceso al módulo
    Cuando el docente habilita una tarea para uno de ellos
    Entonces el destinatario puede abrirla y el otro conserva su acceso anterior
    Y el plazo de entrega de la tarea se mantiene

  Escenario: Un docente modifica una materia que no tiene asignada
    Dado un docente autenticado sin asignación en una materia
    Cuando intenta modificar el contenido de esa materia
    Entonces el servidor responde 404 con el código "TEACHING_COURSE_NOT_FOUND"

  Escenario: Un estudiante abre el aula de una materia sin matrícula
    Dado un estudiante autenticado sin matrícula en una materia
    Cuando abre el aula de esa materia
    Entonces el servidor responde 404 con el código "ENROLLMENT_NOT_FOUND"
