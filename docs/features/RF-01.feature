# language: es
Característica: RF-01 · Catálogo y biblioteca públicos
  Como visitante sin cuenta,
  quiero consultar las materias publicadas, su temario y la biblioteca,
  para decidir si me inscribo sin registrarme antes.

  Escenario: Un visitante consulta el catálogo publicado
    Dado un visitante sin sesión
    Cuando consulta GET /api/v1/courses
    Entonces recibe 200 solo con materias publicadas y sin duplicados entre páginas
    Y el temario muestra únicamente módulos y lecciones publicados

  Escenario: Un visitante pide una materia no publicada o inexistente
    Dado un visitante sin sesión
    Cuando consulta GET /api/v1/courses/{slug} de una materia en borrador o inexistente
    Entonces el servidor responde 404 en formato Problem Details
    Y el código del error es "COURSE_NOT_FOUND"

  Escenario: Un visitante usa un identificador de biblioteca inválido
    Dado un visitante sin sesión
    Cuando consulta GET /api/v1/library/no-es-uuid
    Entonces el servidor responde 400
