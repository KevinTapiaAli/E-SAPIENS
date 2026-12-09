# language: es
Característica: RF-08 · Administración de la biblioteca
  Como director académico o administrador general,
  quiero crear, editar, publicar y ocultar fichas de la biblioteca desde el portal,
  para mantener la bibliografía de las materias sin depender de SQL.

  Antecedentes:
    Dado que administrar la biblioteca exige el permiso academic.edit
    Y que toda escritura exige el origen de la aplicación y una sesión válida

  Escenario: El director académico crea una ficha publicada
    Dado un director académico en Portal de administración → Biblioteca
    Cuando pulsa "Nueva ficha", completa título, tipo y descripción
    Y agrega dos autores, un capítulo con páginas 1 a 20 y la bibliografía de un módulo
    Y marca "Publicar en la biblioteca" y pulsa "Crear ficha"
    Entonces la API responde 201 con el identificador de la ficha
    Y la ficha aparece en la biblioteca pública con sus autores en el mismo orden

  Escenario: Editar reemplaza las relaciones sin dejar restos
    Dado una ficha con dos autores y un capítulo
    Cuando el director deja un solo autor, quita el capítulo y guarda
    Entonces la ficha conserva solo ese autor y ningún capítulo
    Y un autor existente con el mismo nombre se reutiliza aunque cambien mayúsculas o espacios

  Escenario: Ocultar una ficha no la borra
    Dado una ficha publicada que un estudiante guardó en Mi biblioteca
    Cuando el director pulsa "Ocultar" y confirma "Sí, ocultar"
    Entonces la ficha deja de aparecer en la biblioteca pública y su detalle público responde 404
    Y la fila de la ficha y el guardado del estudiante se conservan
    Cuando el director pulsa "Publicar" y confirma "Sí, publicar"
    Entonces la ficha vuelve a aparecer en la biblioteca pública y en Mi biblioteca

  Esquema del escenario: La API rechaza datos inválidos junto al campo
    Dado un director académico
    Cuando envía una ficha con <dato>
    Entonces recibe 400 VALIDATION_ERROR con el error en el campo "<campo>"

    Ejemplos:
      | dato                                   | campo              |
      | un título de 2 caracteres              | title              |
      | un título de 201 caracteres            | title              |
      | el año 999                             | year               |
      | el ISBN 978-84-376-0494-8              | isbn               |
      | página final menor que la inicial      | chapters.0.pageEnd |
      | el mismo módulo dos veces              | modules            |

  Escenario: Un módulo inexistente
    Dado un director académico
    Cuando asocia la ficha a un módulo que no existe
    Entonces recibe 404 MODULE_NOT_FOUND y no se guarda nada

  Escenario: Un docente intenta crear una ficha
    Dado un docente con sesión válida
    Cuando envía POST /api/v1/academic/management/library
    Entonces recibe 403 INSUFFICIENT_PERMISSION
    Y no ve "Biblioteca" en el menú de administración
