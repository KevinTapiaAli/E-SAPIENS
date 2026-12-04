# language: es
Característica: RF-06 · Agenda, informes y exportaciones
  Como docente o administrador,
  quiero exportar la agenda y los informes con los mismos filtros que veo en pantalla,
  para planificar fuera de la plataforma con datos coherentes.

  Escenario: Exportar la agenda del período elegido
    Dado un usuario con eventos académicos en el período elegido
    Cuando descarga GET /api/v1/academic/agenda/export.ics con período y tipo
    Entonces recibe un archivo text/calendar con líneas CRLF y plegado de 75 octetos
    Y cada evento tiene un UID estable que no revela el identificador del usuario

  Escenario: El CSV del Centro de Datos respeta el filtro de la tabla
    Dado un administrador que filtra las materias publicadas sin docente habilitado
    Cuando exporta el CSV
    Entonces el archivo contiene las mismas materias que la tabla filtrada

  Escenario: Una sesión intenta leer la agenda de otro perfil
    Dada una sesión de estudiante
    Cuando consulta o exporta la agenda indicando el perfil docente
    Entonces el servidor responde 403 antes de consultar datos

  Escenario: El día no existe en el mes consultado
    Dado un usuario autenticado
    Cuando consulta la agenda de 2026-12 con el día 2026-11-30
    Entonces el servidor responde 400 sin consultar la base de datos
