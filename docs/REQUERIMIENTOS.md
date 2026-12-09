# Requerimientos de E-SAPIENS

Este documento amplía la sección [Requisitos y casos de uso](ENTREGA_FINAL.md#requisitos-y-casos-de-uso) de la entrega final. Cada requisito funcional tiene una historia de usuario y criterios de aceptación en Gherkin, con al menos un caso feliz y uno de error. Cada escenario remite a la prueba automatizada que lo comprueba. Los escenarios están copiados sin cambios en [`docs/features`](features), un archivo `.feature` por requisito.

## Problema central

> La institución gestiona cursos, matrículas, seguimiento académico y pagos de forma dispersa y manual, sin control de acceso por perfil ni trazabilidad.

E-SAPIENS responde con un LMS web que reúne esos procesos bajo un solo origen, con permisos por perfil y por recurso, e historial en PostgreSQL.

## Requisitos funcionales

| ID    | Requisito                                     | Rol principal           | Escenarios                                                                                  |
| ----- | --------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------- |
| RF-01 | Catálogo y biblioteca públicos                | Visitante               | [RF-01](features/RF-01.feature)                                                             |
| RF-02 | Acceso por perfil, sesión y contraseñas       | Usuario aprobado        | [RF-02](features/RF-02.feature) · [contraseñas](features/RF-02-gestion-contrasenas.feature) |
| RF-03 | Jerarquía administrativa y finanzas           | Administrador general   | [RF-03](features/RF-03.feature)                                                             |
| RF-04 | Solicitudes, compras y comprobantes de pago   | Estudiante              | [RF-04](features/RF-04.feature)                                                             |
| RF-05 | Docencia y aprendizaje con acceso por recurso | Docente                 | [RF-05](features/RF-05.feature)                                                             |
| RF-06 | Agenda, informes y exportaciones              | Docente o administrador | [RF-06](features/RF-06.feature)                                                             |
| RF-07 | Ayuda contextual por perfil                   | Usuario de un portal    | [RF-07](features/RF-07.feature)                                                             |
| RF-08 | Administración de la biblioteca               | Director académico      | [RF-08](features/RF-08-administracion-biblioteca.feature)                                   |

### RF-01 · Catálogo y biblioteca públicos

**Historia de usuario.** Como visitante sin cuenta, quiero consultar las materias publicadas, su temario y la biblioteca, para decidir si me inscribo sin registrarme antes.

**Evidencia.** [public-catalog.e2e-spec.ts:184](../apps/api/test/public-catalog.e2e-spec.ts#L184) · [:216](../apps/api/test/public-catalog.e2e-spec.ts#L216) · [:268](../apps/api/test/public-catalog.e2e-spec.ts#L268) · [:371](../apps/api/test/public-catalog.e2e-spec.ts#L371)

```gherkin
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
```

### RF-02 · Acceso por perfil y sesión

**Historia de usuario.** Como usuario aprobado de la institución, quiero iniciar sesión y entrar al portal de mi perfil, para usar solo las funciones que me corresponden.

**Evidencia.** [identity.e2e-spec.ts:180](../apps/api/test/identity.e2e-spec.ts#L180) · [:309](../apps/api/test/identity.e2e-spec.ts#L309) · [:401](../apps/api/test/identity.e2e-spec.ts#L401) · [:463](../apps/api/test/identity.e2e-spec.ts#L463)

```gherkin
# language: es
Característica: RF-02 · Acceso por perfil y sesión
  Como usuario aprobado de la institución,
  quiero iniciar sesión y entrar al portal de mi perfil,
  para usar solo las funciones que me corresponden.

  Escenario: Una cuenta aprobada entra a su portal
    Dada una cuenta aprobada con perfil estudiante
    Cuando inicia sesión con credenciales correctas
    Entonces recibe una cookie de sesión HttpOnly con un JWT
    Y puede abrir su portal de estudiante
    Pero GET /api/v1/identity/dashboard/docente responde 403

  Escenario: Intentos reiterados con credenciales incorrectas
    Dada una dirección de correo sin credenciales válidas
    Cuando envía 10 intentos de inicio de sesión fallidos
    Entonces cada intento responde 401
    Y el undécimo intento responde 429 con el código "AUTH_RATE_LIMITED"

  Escenario: Una sesión revocada pierde el acceso
    Dada una sesión docente activa
    Cuando la sesión se revoca o el usuario queda suspendido
    Entonces GET /api/v1/identity/me responde 401
```

#### RF-02 · Gestión de contraseñas

**Historia de usuario.** Como usuario aprobado de la institución, quiero cambiar mi contraseña y, si la olvido, recibir de la administración una contraseña temporal, para recuperar el acceso sin compartir mi contraseña y cerrando las sesiones que no controlo.

**Criterios de aceptación.**

- Cambio propio en **Mi cuenta → Seguridad**: exige la contraseña actual; la nueva tiene de 15 a 128 caracteres y es distinta de la actual. Al guardarla se cierran las demás sesiones y se conserva la actual.
- Un intento con la contraseña actual incorrecta responde `400 CURRENT_PASSWORD_INVALID` (no `401`, que la web interpreta como sesión vencida). Se admiten 10 intentos cada 15 minutos por cuenta; el siguiente responde `429` con `Retry-After`.
- Restablecimiento por administración con `identity.manage` y la misma jerarquía que el cambio de estado: nadie restablece al administrador general ni su propia cuenta, y solo el administrador general restablece a un director académico. Solo cuentas aprobadas.
- La contraseña temporal se genera en el servidor (18 caracteres, sin `0/O/o` ni `1/l/I`), se muestra una sola vez con `Cache-Control: no-store` y nunca aparece en registros, errores ni auditoría. Se registra quién la restableció, a quién y el motivo.
- Tras un restablecimiento, la cuenta solo puede consultar `GET /identity/me`, cambiar su contraseña o cerrar sesión; cualquier otra ruta protegida responde `403 PASSWORD_CHANGE_REQUIRED`.
- En el login se indica: «¿Olvidaste tu contraseña? Comunícate con la administración de E-SAPIENS para restablecerla.»

**Evidencia.** [password-management.e2e-spec.ts:180](../apps/api/test/password-management.e2e-spec.ts#L180) · [:262](../apps/api/test/password-management.e2e-spec.ts#L262) · [:290](../apps/api/test/password-management.e2e-spec.ts#L290) · [password-management.spec.ts:242](../apps/api/src/modules/identity/password-management.spec.ts#L242) · [:422](../apps/api/src/modules/identity/password-management.spec.ts#L422) · [password-management.test.cjs:256](../apps/web/test/password-management.test.cjs#L256)

```gherkin
# language: es
Característica: RF-02 · Gestión de contraseñas
  Como usuario aprobado de la institución,
  quiero cambiar mi contraseña y, si la olvido, recibir de la administración una temporal,
  para recuperar el acceso sin compartir mi contraseña y cerrando las sesiones que no controlo.

  Antecedentes:
    Dado que las contraseñas deben tener entre 15 y 128 caracteres
    Y que toda escritura exige el origen de la aplicación y una sesión válida

  Escenario: Un usuario cambia su propia contraseña
    Dada una cuenta aprobada con dos sesiones abiertas
    Cuando envía POST /api/v1/identity/password con su contraseña actual y una nueva distinta
    Entonces el servidor responde 204
    Y la nueva contraseña queda guardada con Argon2id
    Y la otra sesión queda revocada
    Pero la sesión desde la que hizo el cambio sigue activa

  Escenario: La contraseña actual es incorrecta
    Dada una cuenta aprobada con sesión activa
    Cuando envía POST /api/v1/identity/password con una contraseña actual incorrecta
    Entonces el servidor responde 400 con el código "CURRENT_PASSWORD_INVALID"
    Y la sesión no se cierra

  Escenario: La nueva contraseña es igual a la actual o tiene una longitud inválida
    Dada una cuenta aprobada con sesión activa
    Cuando envía una nueva contraseña igual a la actual
    Entonces el servidor responde 400 con el código "PASSWORD_UNCHANGED"
    Y una contraseña de 14 o de 129 caracteres responde 400 con el código "VALIDATION_ERROR"

  Escenario: Intentos de cambio limitados
    Dada una cuenta aprobada con sesión activa
    Cuando envía 10 intentos de cambio con una contraseña actual incorrecta
    Entonces cada intento responde 400
    Y el undécimo intento responde 429 con el código "AUTH_RATE_LIMITED" y la cabecera Retry-After

  Escenario: La administración restablece la contraseña de una cuenta
    Dado un director académico con el permiso "identity.manage"
    Y una cuenta de estudiante aprobada con una sesión abierta
    Cuando envía POST /api/v1/identity/accounts/{id}/password-reset con un motivo
    Entonces el servidor responde 200 con "temporaryPassword" una sola vez y Cache-Control "no-store"
    Y la contraseña anterior deja de funcionar
    Y todas las sesiones de esa cuenta quedan revocadas
    Y se registra quién la restableció y el motivo, sin la contraseña ni su hash

  Escenario: La jerarquía protege el restablecimiento
    Dado un director académico con el permiso "identity.manage"
    Cuando intenta restablecer la contraseña del administrador general
    Entonces el servidor responde 403 con el código "ACCOUNT_PROTECTED"
    Y restablecer su propia cuenta responde 403 con el código "OWN_PASSWORD_RESET_FORBIDDEN"
    Y un docente sin "identity.manage" recibe 403 con el código "INSUFFICIENT_PERMISSION"
    Y una cuenta suspendida o pendiente responde 409 con el código "ACCOUNT_NOT_APPROVED"

  Escenario: Cambio obligatorio después de un restablecimiento
    Dada una cuenta cuya contraseña restableció la administración
    Cuando inicia sesión con la contraseña temporal
    Entonces GET /api/v1/identity/me responde 200 con "mustChangePassword" verdadero
    Y cualquier otra ruta protegida responde 403 con el código "PASSWORD_CHANGE_REQUIRED"
    Y la web solo muestra la pantalla de cambio de contraseña o permite cerrar sesión
    Cuando cambia la contraseña con POST /api/v1/identity/password
    Entonces "mustChangePassword" pasa a falso y recupera el acceso a su portal
```

### RF-03 · Jerarquía administrativa y finanzas

**Historia de usuario.** Como administrador general, quiero ser el único perfil que designa directores académicos y gestiona finanzas, para separar la autoridad académica de la financiera.

**Evidencia.** [administrative-hierarchy.spec.ts:28](../apps/api/src/modules/identity/administrative-hierarchy.spec.ts#L28) · [:33](../apps/api/src/modules/identity/administrative-hierarchy.spec.ts#L33) · [:52](../apps/api/src/modules/identity/administrative-hierarchy.spec.ts#L52) · [lms-workflows.e2e-spec.ts:167](../apps/api/test/lms-workflows.e2e-spec.ts#L167) · [payments.service.spec.ts:97](../apps/api/src/modules/payments/payments.service.spec.ts#L97)

```gherkin
# language: es
Característica: RF-03 · Jerarquía administrativa y finanzas
  Como administrador general,
  quiero ser el único perfil que designa directores académicos y gestiona finanzas,
  para separar la autoridad académica de la financiera.

  Escenario: El administrador general gestiona finanzas
    Dado un administrador general con el permiso "commerce.manage"
    Cuando descarga el comprobante de un pago por revisar
    Entonces el servidor entrega el archivo

  Escenario: Un director académico intenta operar finanzas
    Dado un director académico autenticado que conserva un permiso financiero obsoleto
    Cuando descarga un comprobante o intenta confirmar una transferencia
    Entonces el servidor responde 403

  Escenario: Un director académico intenta dar de alta a otro director
    Dado un director académico autenticado
    Cuando intenta crear una cuenta con perfil de director académico
    Entonces el servidor responde 403
    Y no se abre ninguna transacción en la base de datos
```

### RF-04 · Solicitudes, compras y comprobantes de pago

**Historia de usuario.** Como estudiante, quiero solicitar una materia, comprar su plan y enviar el comprobante de pago, para obtener acceso cuando la institución confirme el pago.

**Evidencia.** [lms-workflows.e2e-spec.ts:167](../apps/api/test/lms-workflows.e2e-spec.ts#L167) · [:930](../apps/api/test/lms-workflows.e2e-spec.ts#L930) · [payments.service.spec.ts:130](../apps/api/src/modules/payments/payments.service.spec.ts#L130) · [payments.service.ts:141](../apps/api/src/modules/payments/payments.service.ts#L141)

```gherkin
# language: es
Característica: RF-04 · Solicitudes, compras y comprobantes de pago
  Como estudiante,
  quiero solicitar una materia, comprar su plan y enviar el comprobante de pago,
  para obtener acceso cuando la institución confirme el pago.

  Escenario: El estudiante envía el comprobante de su orden
    Dada una orden pendiente del estudiante
    Cuando envía un comprobante PDF de hasta 1 MB con su referencia de transferencia
    Entonces el pago queda pendiente de revisión
    Y repetir el mismo envío devuelve el mismo pago

  Escenario: El estudiante reenvía una solicitud rechazada
    Dada una solicitud rechazada para una materia publicada sin matrícula
    Cuando el estudiante vuelve a solicitarla
    Entonces la solicitud conserva su identificador e incrementa el intento
    Y la decisión anterior permanece en el historial

  Escenario: El comprobante no coincide con el formato declarado
    Dada una orden pendiente del estudiante
    Cuando envía un archivo declarado como PDF que no empieza con la firma "%PDF-"
    Entonces el servidor responde 400
    Y el detalle es "El archivo no coincide con el formato declarado."

  Escenario: El estudiante envía un comprobante para una orden ajena
    Dada una orden que pertenece a otro estudiante
    Cuando envía un comprobante para esa orden
    Entonces el servidor responde 404

  Escenario: La revisión apunta a un intento obsoleto
    Dada una solicitud reenviada con un intento nuevo
    Cuando el docente revisa el intento anterior
    Entonces el servidor responde 409
```

### RF-05 · Docencia y aprendizaje con acceso por recurso

**Historia de usuario.** Como docente asignado a una materia, quiero habilitar materiales y tareas para matrículas concretas y revisar sus entregas, para acompañar a cada estudiante sin acceder a materias que no me corresponden.

**Evidencia.** [lms-workflows.e2e-spec.ts:994](../apps/api/test/lms-workflows.e2e-spec.ts#L994) · [identity.e2e-spec.ts:587](../apps/api/test/identity.e2e-spec.ts#L587) · [teaching.service.ts:96](../apps/api/src/modules/academic/teaching.service.ts#L96) · [classroom.service.ts:40](../apps/api/src/modules/academic/classroom.service.ts#L40)

```gherkin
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
```

### RF-06 · Agenda, informes y exportaciones

**Historia de usuario.** Como docente o administrador, quiero exportar la agenda y los informes con los mismos filtros que veo en pantalla, para planificar fuera de la plataforma con datos coherentes.

**Evidencia.** [agenda.spec.ts:62](../apps/api/src/modules/academic/agenda.spec.ts#L62) · [:218](../apps/api/src/modules/academic/agenda.spec.ts#L218) · [:290](../apps/api/src/modules/academic/agenda.spec.ts#L290) · [:316](../apps/api/src/modules/academic/agenda.spec.ts#L316) · [data-center.postgres.e2e-spec.ts:293](../apps/api/test/data-center.postgres.e2e-spec.ts#L293)

```gherkin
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
```

### RF-07 · Ayuda contextual por perfil

**Historia de usuario.** Como usuario de un portal, quiero preguntar con mis propias palabras cómo realizar una tarea, para llegar a la pantalla correcta sin conocer el menú.

**Evidencia.** [help-assistant.test.cjs:98](../apps/web/test/help-assistant.test.cjs#L98) · [:183](../apps/web/test/help-assistant.test.cjs#L183) · [:229](../apps/web/test/help-assistant.test.cjs#L229) · [help-conversation.tsx:168](../apps/web/src/features/portal/help-conversation.tsx#L168)

```gherkin
# language: es
Característica: RF-07 · Ayuda contextual por perfil
  Como usuario de un portal,
  quiero preguntar con mis propias palabras cómo realizar una tarea,
  para llegar a la pantalla correcta sin conocer el menú.

  Escenario: Ayuda reconoce una consulta con errores de escritura
    Dado un estudiante en su portal
    Cuando pregunta "como veo mi prógreso"
    Entonces Ayuda responde con los pasos y el enlace a su progreso

  Escenario: Ayuda recibe una consulta desconocida
    Dado un estudiante en su portal
    Cuando pregunta "¿Cuál es el clima en la luna?"
    Entonces Ayuda no propone ningún destino
    Y responde "Prueba con una acción más concreta o elige una de las preguntas de esta sección."

  Escenario: Un director académico pregunta en el área de pagos
    Dado un director académico sin autoridad financiera
    Cuando abre Ayuda en /portal/administrador/pagos
    Entonces ninguna respuesta enlaza a la gestión de pagos
```

### RF-08 · Administración de la biblioteca

**Historia de usuario.** Como director académico o administrador general, quiero crear, editar, publicar y ocultar fichas de la biblioteca desde el portal, para mantener la bibliografía de las materias sin depender de SQL.

**Criterios de aceptación.**

- Solo `academic.edit` (director académico y administrador general) ve **Biblioteca** en el menú y usa `/api/v1/academic/management/library`; docente y estudiante reciben `403`.
- La lista incluye fichas ocultas, busca en título y descripción y filtra por Publicadas, Ocultas o Todas.
- Los límites de la API se repiten en el formulario con mensajes en español junto a cada campo: título 3–200, descripción 10–2000, año 1000–3000, ISBN-10/13 válido, hasta 10 autores, 100 capítulos y 20 módulos sin repetir.
- Editar reemplaza autores, capítulos y módulos en una transacción; los autores existentes se reutilizan por nombre.
- Ocultar es `publicado = false`, con confirmación: no borra filas ni toca `lms.biblioteca_guardados`. La biblioteca pública solo muestra fichas publicadas.
- Sin migraciones: usa las tablas de biblioteca existentes.

**Evidencia.** [library-management.e2e-spec.ts:237](../apps/api/test/library-management.e2e-spec.ts#L237) · [:376](../apps/api/test/library-management.e2e-spec.ts#L376) · [library-management.spec.ts:109](../apps/api/src/modules/library-management/library-management.spec.ts#L109) · [:307](../apps/api/src/modules/library-management/library-management.spec.ts#L307) · [:343](../apps/api/src/modules/library-management/library-management.spec.ts#L343) · [:513](../apps/api/src/modules/library-management/library-management.spec.ts#L513) · [library-admin.test.cjs:147](../apps/web/test/library-admin.test.cjs#L147) · [:388](../apps/web/test/library-admin.test.cjs#L388)

```gherkin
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
```

## Requisitos no funcionales

Las mediciones se tomaron en entornos locales con datos ficticios. La carga sostenida corresponde a la Orden 9 sobre el gateway Docker en loopback. La auditoría técnica midió `d1401e1` con 20 peticiones secuenciales por ruta mediante `curl`, y la seguridad de pagos sobre `7f6eaf5`.

| ID     | Atributo       | Meta medible                                                                                                                                                                                                                                                                                                           | Evidencia medida                                                                                                                                                                                                                                                                                                                                                                | Estado                                                                                                                                                        |
| ------ | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RNF-01 | Rendimiento    | p95 menor de 200 ms por ruta de lectura del gateway.                                                                                                                                                                                                                                                                   | Carga sostenida: p95 entre 8,74 y 25,79 ms en seis rutas. Auditoría: `GET /api/v1/health/ready` 8,7 ms de promedio (máximo 26,7 ms), `GET /api/v1/courses` 10,1 ms (máximo 58,9 ms) y `GET /api/v1/library` 7,1 ms (máximo 27,0 ms).                                                                                                                                            | Cumple en local. Latencia cloud sin medir.                                                                                                                    |
| RNF-02 | Concurrencia   | 10 peticiones simultáneas durante 5 min con 10 sesiones JWT de los cuatro perfiles, p95 por ruta menor de 200 ms y errores por debajo del 1 %.                                                                                                                                                                         | 293.079 peticiones en 300,01 s con 0 errores. p95 máximo de 25,79 ms.                                                                                                                                                                                                                                                                                                           | Cumple en local. Login y escrituras bajo carga sin medir.                                                                                                     |
| RNF-03 | Seguridad      | Sesión JWT HS256 de 8 h en cookie `HttpOnly`, revocable en base de datos. Login limitado a 10 intentos por cuenta y 100 por IP cada 900 s, luego `429`. Un recurso ajeno responde `403` o `404` sin datos. Campos fuera del DTO responden `400` Problem Details. Comprobantes de hasta 1 MB con firma PDF, PNG o JPEG. | 100 intentos de login: 10 × `401` y 90 × `429`. Accesos cruzados a aula, docencia y pagos: `403` o `404`. Comprobante válido `201`, base64 inválido `400`, firma distinta `400`, 1,43 MB `400` y 1,56 MB `413`, todos en `application/problem+json`. El `429` incluye `Retry-After` entre 1 y 900 s ([`identity.e2e-spec.ts:475`](../apps/api/test/identity.e2e-spec.ts#L475)). | Cumple. Desde el PR #29 el `429` envía `Retry-After` ([`global-exception.filter.ts:54`](../apps/api/src/common/http/filters/global-exception.filter.ts#L54)). |
| RNF-04 | Usabilidad     | Sin desbordamiento horizontal a 360, 768 y 1440 px, con foco visible y uso por teclado.                                                                                                                                                                                                                                | Validación en Chrome de las Órdenes 11 y 12 con los cuatro perfiles.                                                                                                                                                                                                                                                                                                            | Cumple.                                                                                                                                                       |
| RNF-05 | Disponibilidad | `GET /api/v1/health/ready` responde `200` con Redis y servicios internos en `up`, y Swagger es accesible. Meta operativa de 99,5 % mensual medida con un monitor externo sobre readiness.                                                                                                                              | Readiness `200` en host y en Docker, healthchecks en Compose y reversión instantánea en Vercel. La web desplegada respondió `200` durante la auditoría técnica.                                                                                                                                                                                                                 | Parcial. La meta mensual aún no tiene serie histórica.                                                                                                        |
| RNF-06 | Mantenibilidad | Al menos 71 % de líneas y 70 % de sentencias, ramas y funciones de API con pruebas unitarias y E2E, umbrales de CI.                                                                                                                                                                                                    | 467 pruebas de API (unitarias y E2E) y 74 pruebas web. Cobertura de líneas de API: 86 %. CI exige además los umbrales de sentencias, ramas y funciones.                                                                                                                                                                                                                         | Cumple.                                                                                                                                                       |

[Carga sostenida](ENTREGA_FINAL.md#carga-sostenida) · [Script de medición](../scripts/measure-demo-load.mjs) · [Límite de login](../apps/api/src/modules/identity/identity-security.service.ts) · [JWT](../apps/api/src/modules/identity/session-jwt.service.ts) · [Validación HTTP](../apps/api/src/common/http/configure-http.ts) · [Cobertura](../apps/api/jest.coverage.config.cjs)

## Matriz de diagnóstico

Impacto, probabilidad y prioridad usan la escala Alta, Media o Baja. La prioridad combina impacto y probabilidad.

| ID   | Hallazgo                                                          | Causa                                                                    | Impacto                                                              | Probabilidad | Prioridad | Acción tomada                                                                                                                                                                                                                                                                                                               | Estado                                                   |
| ---- | ----------------------------------------------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------- | ------------ | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| D-01 | Errores con formato propio y sesión opaca                         | Contrato de errores ad hoc y token sin firma verificable                 | Alto: clientes sin contrato uniforme y sesiones difíciles de auditar | Alta         | Alta      | Problem Details RFC 7807 en todos los servicios y JWT HS256 revocable en cookie `HttpOnly`                                                                                                                                                                                                                                  | Resuelto                                                 |
| D-02 | Cobertura unitaria de líneas de 53,05 %                           | Las pruebas de integración no se sumaban a la cobertura                  | Alto: regresiones sin detectar                                       | Alta         | Alta      | Cobertura combinada de unitarias y E2E con PostgreSQL y Redis en CI, con umbral de 71 %                                                                                                                                                                                                                                     | Resuelto: 85,44 % en `83d9cd8`                           |
| D-03 | Ramas en 67,93 % y funciones en 69,08 %                           | Casos de error y variantes de exportación con menos pruebas              | Medio: rutas de error menos verificadas                              | Media        | Media     | Pruebas de ramas y funciones en `646f00a`. CI exige 70 % en sentencias, ramas y funciones ([umbrales](../apps/api/jest.coverage.config.cjs#L9))                                                                                                                                                                             | Resuelto: ramas 75,59 % y funciones 84,46 % en `83d9cd8` |
| D-04 | Medición breve de latencia                                        | Solo se medían peticiones aisladas                                       | Medio: sin evidencia de comportamiento concurrente                   | Media        | Media     | Carga sostenida de 300 s con 10 sesiones y auditoría de 20 peticiones por ruta                                                                                                                                                                                                                                              | Parcial: faltan cloud y escrituras                       |
| D-05 | Comprobante de pago sin validar formato ni tamaño                 | La validación de entrada no comprobaba la firma ni el tamaño del archivo | Alto: archivos arbitrarios o excesivos en la base                    | Media        | Alta      | `@IsBase64`, `@MaxLength`, límite de 1 MB, firma PDF, PNG o JPEG y parser JSON de 1500 kb solo para órdenes de pago, en el PR #27                                                                                                                                                                                           | Resuelto                                                 |
| D-06 | ORM limitado al catálogo                                          | Los demás dominios usan SQL parametrizado con `pg` desde su origen       | Medio: dos estilos de persistencia                                   | Alta         | Baja      | Decisión documentada. TypeORM mantiene `synchronize: false` y las migraciones SQL gobiernan el esquema                                                                                                                                                                                                                      | Aceptado                                                 |
| D-07 | Servicio de pagos ausente en `docker-compose.demo.yml`            | El servicio se incorporó después del Compose de demostración             | Medio: la demo Docker no ofrece pagos                                | Alta         | Media     | Servicio `payments` en [`docker-compose.demo.yml:140`](../docker-compose.demo.yml#L140). El gateway recibe `PAYMENTS_SERVICE_URL` (línea 156) y espera su healthcheck (línea 170), por lo que readiness lo incluye                                                                                                          | Resuelto en `7c3ef47` (PR #29)                           |
| D-08 | La respuesta `429` no incluye `Retry-After`                       | El limitador no fija la cabecera, aunque CORS y el proxy ya la admiten   | Bajo: el cliente no sabe cuándo reintentar                           | Alta         | Baja      | `RateLimitedException` lleva los segundos restantes y el filtro global fija la cabecera en [`global-exception.filter.ts:54`](../apps/api/src/common/http/filters/global-exception.filter.ts#L54). Prueba en [`global-exception.filter.spec.ts:33`](../apps/api/src/common/http/filters/global-exception.filter.spec.ts#L33) | Resuelto en `29c7a82` (PR #29)                           |
| D-09 | C4 de contenedores sin el servicio de pagos                       | Los diagramas no se actualizaron al incorporar pagos                     | Medio: la arquitectura documentada no coincide con el código         | Alta         | Media     | C4 nivel 2 y diagrama del manual con pagos en `:4005` y sus relaciones                                                                                                                                                                                                                                                      | Resuelto                                                 |
| D-10 | README con caracteres dañados, comandos inválidos y enlaces rotos | Revisión de texto sin comprobar enlaces ni comandos                      | Medio: instrucciones de instalación incorrectas                      | Alta         | Media     | Corrección del README y del enlace al modelo ER                                                                                                                                                                                                                                                                             | Resuelto                                                 |
| D-11 | Falta el video final                                              | La grabación quedó para el cierre de la entrega                          | Medio: la rúbrica lo exige                                           | Alta         | Alta      | Guía de demostración y capturas ficticias listas                                                                                                                                                                                                                                                                            | Pendiente                                                |

## Diagrama de Ishikawa (6M)

El efecto es el problema central. Las causas se agrupan por las 6M y la tabla siguiente vincula cada grupo con el requisito que lo atiende.

```mermaid
flowchart TB
  subgraph metodo["Método"]
    direction TB
    m1["Inscripciones y pagos<br/>por mensajes y planillas"]
    m2["Aprobaciones sin<br/>historial de decisiones"]
    m1 ~~~ m2
  end
  subgraph mano["Mano de obra"]
    direction TB
    p1["Responsabilidades difusas<br/>entre dirección y administración"]
    p2["Revisión manual<br/>de entregas"]
    p1 ~~~ p2
  end
  subgraph maquina["Maquinaria"]
    direction TB
    t1["Herramientas aisladas<br/>sin integración"]
    t2["Sin autenticación<br/>centralizada"]
    t1 ~~~ t2
  end
  subgraph material["Materiales"]
    direction TB
    i1["Datos de estudiantes<br/>duplicados"]
    i2["Comprobantes y bibliografía<br/>dispersos"]
    i1 ~~~ i2
  end
  subgraph medicion["Medición"]
    direction TB
    e1["Sin indicadores de avance<br/>ni entregas pendientes"]
    e2["Reportes manuales<br/>y tardíos"]
    e1 ~~~ e2
  end
  subgraph entorno["Medio ambiente"]
    direction TB
    a1["Acceso desde móviles<br/>con conexión variable"]
    a2["Calendario y feriados<br/>de Bolivia"]
    a3["Protección de<br/>datos personales"]
    a1 ~~~ a2 ~~~ a3
  end
  efecto["Gestión de cursos, matrículas, seguimiento y pagos<br/>dispersa y manual, sin control por perfil ni trazabilidad"]
  metodo --> efecto
  mano --> efecto
  maquina --> efecto
  material --> efecto
  medicion --> efecto
  entorno --> efecto
```

| 6M             | Causas                                                        | Respuesta de E-SAPIENS                                                                                        | Requisitos            |
| -------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------- |
| Método         | Inscripciones y pagos informales. Aprobaciones sin historial. | Solicitudes con intento y decisión registrados. Órdenes y comprobantes con revisión.                          | RF-04                 |
| Mano de obra   | Responsabilidades difusas. Revisión manual de entregas.       | Cuatro perfiles con permisos y jerarquía administrativa. Cola de entregas por revisar para cada docente.      | RF-02, RF-03, RF-05   |
| Maquinaria     | Herramientas aisladas. Sin autenticación centralizada.        | Un LMS con gateway, servicios por dominio y sesión JWT revocable.                                             | RF-02, RNF-03         |
| Materiales     | Datos duplicados. Comprobantes y bibliografía dispersos.      | PostgreSQL con integridad referencial, catálogo y biblioteca públicos y comprobantes validados.               | RF-01, RF-04          |
| Medición       | Sin indicadores. Reportes manuales.                           | Panel docente, Centro de Datos y exportaciones Excel, CSV e iCalendar con los mismos filtros.                 | RF-06                 |
| Medio ambiente | Móviles. Feriados locales. Protección de datos.               | Diseño adaptable, feriados de Nager.Date en la agenda, cookies `HttpOnly` y exportaciones sin datos privados. | RF-06, RNF-04, RNF-03 |
