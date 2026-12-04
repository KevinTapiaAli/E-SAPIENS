> Estado actualizado: las ordenes de este informe quedaron integradas en main mediante [PR #26](https://github.com/KevinTapiaAli/E-SAPIENS/pull/26). Las referencias a PR abiertas describen el momento historico de cada fase. Consulta [estado vigente](../ESTADO_ACTUAL_PROYECTO.md).

# Entrega final de E-SAPIENS

## Producto y versión de referencia

E-SAPIENS es un LMS web para consultar materias y bibliografía, gestionar cuentas y matrículas, organizar la docencia y acompañar el aprendizaje. La demo ficticia incluye cinco materias de contabilidad con aulas, tareas, evaluaciones y datos de seguimiento. El sitio público ofrece catálogo y biblioteca. Los portales agregan agenda con iCalendar, informes filtrados y exportaciones Excel y CSV. El cobro consiste en registrar y revisar referencias de pago cuando la institución habilita ese flujo.

La entrega incorpora la candidata de la Orden 9C (`4240c553dc097221da0bb911bbb9826761dc30d7`) sobre `main` en `7fae1d7cf485aaa783dbfd1c12a44a2200210b08`. El PR #21 incorporó la jerarquía administrativa, el #22 mejoró contraste y navegación y el #23 compactó el calendario flotante y enlazó directamente a actividades. [Repositorio](https://github.com/KevinTapiaAli/E-SAPIENS) · [PR #21](https://github.com/KevinTapiaAli/E-SAPIENS/pull/21) · [PR #22](https://github.com/KevinTapiaAli/E-SAPIENS/pull/22) · [PR #23](https://github.com/KevinTapiaAli/E-SAPIENS/pull/23)

## Cambios por perfil

| Perfil                             | Funciones y cambios                                                                                                                                                                                                                                                                                                                                                 |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Estudiante                         | «Continuar estudiando» abre la próxima lección habilitada. El panel muestra próximas entregas, lecciones completadas y total por materia, y notas con actividad, fecha y escala. Oferta e inscripciones lleva a solicitudes, planes y aula según la situación de la cuenta.                                                                                         |
| Docente                            | «Entregas por revisar» prioriza tareas de las materias asignadas. El gráfico, la tabla y Excel comparten materia y período. Se cuenta el último intento por tarea y matrícula, con estados excluyentes. Una nota nula cuenta como pendiente y una nota registrada, incluso cero, como calificada. Desde el aula y seguimiento se gestionan recursos y evaluaciones. |
| Administrador · director académico | «Resumen» y «Pendientes» enlazan a materias, cuentas de su alcance y matrículas. El panel usa semanas y estados con el mismo filtro que sus tablas y descargas. Dirección académica reúne equipo docente, organización, inscripciones y seguimiento.                                                                                                                |
| Administrador general              | Puede designar directores y gestionar finanzas. Centro de Datos conserva métricas, tablas y exportaciones por período. La API exige rol general y `commerce.manage` para pagos, además de verificar los permisos de cada operación.                                                                                                                                 |

La marca utiliza las variantes horizontal, minimalista, símbolo, monocromática, vertical y premium de `BrandLogo`. Montserrat organiza títulos y controles e Inter facilita lectura de textos y tablas. Las tarjetas, barras y tablas adaptan su disposición a móvil y comunican estados con texto. La barra lateral conserva su modo compacto al recargar y en móvil se abre desde el menú. Ayuda usa una FAQ local y propone enlaces permitidos para el perfil. [Marca](../apps/web/src/shared/ui/brand-logo.tsx) · [Estudiante](../apps/web/src/features/portal/student-dashboard.tsx) · [Docente](../apps/web/src/features/teaching/teacher-dashboard.tsx) · [Administración](../apps/web/src/features/analytics/admin-dashboard.tsx) · [Dirección](../apps/web/src/features/management/administration-section.tsx) · [Navegación](../apps/web/src/features/portal/portal-shell.tsx)

Evidencia visual con cuentas ficticias de la semilla. [Estudiante antes](presentacion-final/capturas/estudiante-antes.webp) · [Estudiante después](presentacion-final/capturas/estudiante-despues.webp) · [Seguimiento docente móvil](presentacion-final/capturas/docente-seguimiento-movil.webp) · [Swagger UI](presentacion-final/capturas/candidata-swagger.webp)

## Orden 11 · Navegación y Ayuda

La rama `feat/usabilidad-navegacion-ayuda` parte de `934abab0a384657b7d2b797a7a943be464024a1d`, el último commit publicado de la Orden 10 al iniciar esta fase. El PR #24 seguía abierto. El futuro PR de Orden 11 depende de esa entrega y su base se confirmará al publicarlo. [PR #24 de la Orden 10](https://github.com/KevinTapiaAli/E-SAPIENS/pull/24)

El portal reúne el cambio entre Gestión académica y Aula virtual en un solo lugar. El menú y la ubicación actual usan los nombres de los destinos. «Buscar sección» encuentra acciones de ambos espacios, con resultados por perfil y permiso, y admite tildes, sinónimos y erratas. Ayuda reutiliza esas acciones, propone tres preguntas según la pantalla, aclara consultas ambiguas y conserva la conversación en la pestaña. [Navegación](../apps/web/src/features/portal/portal-shell.tsx) · [Acciones](../apps/web/src/features/portal/portal-actions.ts) · [Ayuda](../apps/web/src/features/portal/help-assistant-data.ts)

Pasaron el formato de los archivos modificados, los tipos, el lint, la compilación web y las 59 pruebas web. En Chrome, a 1440, 768 y 360 px, se comprobó el foco, Escape, la navegación por teclado, el plegado persistente y el compositor de Ayuda con el área visible reducida para simular el teclado móvil. Desde el inicio, un estudiante abrió sus notas recientes, un docente llegó a Gestionar acceso a través de la aclaración de Ayuda y un administrador general descargó el CSV de materias publicadas sin docente habilitado. Se verificaron 85 destinos con sesión activa entre los cuatro perfiles, incluidas anclas y rutas por materia.

## Orden 12 · Pantallas de trabajo

La fase continúa en `feat/usabilidad-navegacion-ayuda` sobre `b9d4ab049969c64c478e4564c9d4f5320a8d30ac`, el commit local de Orden 11. El PR #24 seguía abierto al comenzar. La Orden 13 decidirá la base de publicación según su estado. [PR #24](https://github.com/KevinTapiaAli/E-SAPIENS/pull/24)

| Pantalla             | Cambios                                                                                                                                                                 |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Notas y progreso     | Inicio con notas y avance por materia. Vistas Notas, Avance y Cárdex, filtros secundarios y lecciones completadas sobre el total.                                       |
| Planes y mis compras | Planes, condiciones de pago e historial en secciones diferenciadas. Las compras usan precio y duración de la orden. La oferta reúne precio, estado y acción.            |
| Panel y aula docente | Entregas y solicitudes enlazan a las colas. El gráfico y la tabla comparten materia y período. El aula destaca su apertura y el acceso individual muestra el plazo.     |
| Administración       | Pendientes antes de indicadores. Centro de Datos conserva filtros y muestra el total junto a los resultados. Formación y asignación se editan fuera de las tarjetas.    |
| Pagos y planes       | Separación entre pagos por revisar y planes publicados. El formulario muestra materia, precio, moneda, días y cobertura. Solo accede administración general autorizada. |
| Biblioteca           | Las fichas públicas y guardadas muestran el tipo y las materias públicas relacionadas, cuando existen. La acción abre la ficha bibliográfica.                           |

La interfaz conserva Montserrat, Inter y los componentes de marca. Los encabezados son más compactos. Ayuda y Calendario quedan en la cabecera para dejar despejada la zona de trabajo. [Notas y progreso](../apps/web/src/features/portal/student-progress.tsx) · [Panel docente](../apps/web/src/features/teaching/teacher-dashboard.tsx) · [Centro de Datos](../apps/web/src/features/analytics/data-center.tsx) · [Biblioteca](<../apps/web/src/app/(public)/biblioteca/page.tsx>)

El gateway reenvía la asignación docente tanto al consultar la tabla como al exportar. La API de notas aplica la materia elegida antes de seleccionar las notas recientes. La lectura financiera exige administrador general con `commerce.manage` para los planes publicados. La biblioteca informa títulos de materias publicadas vinculadas a módulos publicados. [Gateway](../apps/api/src/infrastructure/services/remote-services.ts) · [Progreso](../apps/api/src/modules/academic/progress.controller.ts) · [Planes](../apps/api/src/modules/academic/commerce.controller.ts)

Pasaron Prettier en los archivos modificados, tipos, lint, los builds Docker de web y API, 59 pruebas web y 234 pruebas de API en 23 suites. La cobertura de líneas de API fue **77,31 %**, con umbral de **71 %**. Lint de API informó dos avisos preexistentes en Excel.

En Chrome a 360, 768 y 1440 px se verificaron estados con datos y vacíos, filtros, teclado, foco, el compositor de Ayuda con teclado móvil simulado y pantallas de trabajo sin desbordamiento horizontal. La prueba abrió una nota reciente y el Cárdex, cotejó el gráfico docente con su tabla filtrada, abrió una entrega y habilitó un material para una matrícula. También comprobó la revisión de formación en un diálogo y el guardado y retiro de una ficha.

El CSV devolvió la misma materia publicada sin docente que mostraba la tabla. Administración general publicó un plan ficticio, y la cuenta de dirección recibió `403` al consultar la lectura financiera. La compra conservó 90 BOB y 30 días cuando el plan pasó a 110 BOB y 45 días. El formulario conservó sus valores tras un error simulado. En la demo se retiraron la materia y el material de prueba. La orden ficticia quedó cancelada y el plan desactivado, con su historial en la base local.

## Rediseño visual

El PR #30 aplicó la identidad de E-SAPIENS a la web mediante los tokens de `globals.css` y los componentes de `shared/ui`, sin cambiar textos funcionales, rutas, permisos ni llamadas a la API. El fondo claro es un azul tenue (`#e4edf8`) con superficies `#f1f6fd`, de modo que el blanco puro ya no domina. Los portales usan un marco azul profundo con el logo blanco, y el modo oscuro aplica la misma paleta en tonos nocturnos.

| Color de marca                | Valor     | Uso                                                                                    |
| ----------------------------- | --------- | -------------------------------------------------------------------------------------- |
| Azul (`--sapien-blue`)        | `#1e6bd6` | Contenido académico y acción principal                                                 |
| Verde (`--global-green`)      | `#2eb87d` | Progreso, avance y confirmaciones como aprobar o matricular                            |
| Naranja (`--circuit-orange`)  | `#f28c28` | Pendientes, alertas y acciones como suspender o revocar, que conservan su confirmación |
| Azul profundo (`--deep-blue`) | `#0f2a4a` | Marco de los portales, texto principal y saludo del administrador                      |

Las tarjetas llevan una franja superior según su tipo: azul para lo académico, verde para el progreso y naranja para pendientes. Las tablas tienen cabecera azul y filas alternas, y los badges combinan texto, fondo y borde.

El contraste cumple WCAG AA: al menos 4,5:1 en texto normal y 3:1 en texto grande y bordes de controles, con foco visible por teclado en claro y oscuro. Los rellenos verde y naranja llevan texto azul noche, porque el blanco no alcanza 4,5:1 sobre ellos. Ningún estado depende solo del color: cada tarjeta conserva su título e icono y cada badge su texto. [Tokens](../apps/web/src/app/globals.css) · [Tarjeta](../apps/web/src/shared/ui/card.tsx) · [Panel](../apps/web/src/shared/ui/dashboard-panel.tsx) · [Badge](../apps/web/src/shared/ui/badge.tsx)

## Correcciones de la Orden 9B

| Flujo                 | Resultado                                                                                                                                                                                                                                                                                                                                                         |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Solicitud y reenvío   | Confirmación inmediata y estado pendiente tras recargar o volver a iniciar sesión. El servidor conserva una solicitud por estudiante y materia ante envíos simultáneos. Un rechazo muestra su motivo y permite reenviar según elegibilidad. El reenvío incrementa el intento y conserva decisiones anteriores. La revisión de un intento obsoleto devuelve `409`. |
| Enlace de inscripción | El acceso apunta a `/portal/estudiante/oferta#solicitudes`. La ruta anterior redirige al destino vigente para el estudiante autorizado. Cuando el rechazo indica falta de pago, se ofrece el enlace a Planes y mis compras de la materia.                                                                                                                         |
| Precios e importes    | Catálogo y oferta consultan los planes activos con módulos publicados. Muestran «Desde» por moneda cuando se ofrecen varios importes, «Gratis» para un plan explícito de importe cero y «Precio no disponible» cuando falta oferta. El servidor comprueba la cotización al crear la orden. Mis compras conserva el importe registrado aunque cambie el plan.      |
| Acceso a recursos     | El docente asignado puede habilitar un material o tarea para una matrícula autorizada en el módulo. Se conservan la publicación general, el plazo de entrega, las notas y los comentarios.                                                                                                                                                                        |
| Ayuda                 | Reconoce variantes y errores de escritura. «como actualizo el modulo del estudiante» ofrece aclaraciones según rol y permisos. Una consulta desconocida devuelve orientación breve y mantiene disponibles las sugerencias pertinentes.                                                                                                                            |

[Solicitudes](../apps/api/src/modules/academic/enrollment.service.ts) · [Precios y compras](../apps/api/src/modules/academic/commerce.service.ts) · [Acceso docente](../apps/api/src/modules/academic/resource-access.ts) · [FAQ](../apps/web/src/features/portal/help-assistant-data.ts)

## Arquitectura y rúbrica

### C4 nivel 1 · Contexto

```mermaid
flowchart TB
  visitante["Visitante"] -->|Explora materias y guías| lms["E-SAPIENS<br/>Gestión y aprendizaje académico"]
  general["Administrador general"] -->|Designa directores y gestiona finanzas| lms
  director["Director académico"] -->|Gestiona materias, docentes y matrículas| lms
  docente["Docente"] -->|Publica, revisa y califica| lms
  estudiante["Estudiante"] -->|Estudia y consulta su avance| lms
  lms -->|Consulta feriados vía HTTPS| nager["Nager.Date<br/>Sistema externo"]
  lms -.->|El usuario importa un ICS| calendario["Calendario del usuario<br/>Sistema externo opcional"]
```

### C4 nivel 2 · Contenedores

```mermaid
flowchart TB
  navegador["Navegador"]
  nager["Nager.Date"]
  subgraph lms["E-SAPIENS"]
    web["Next.js<br/>Portales, FAQ y proxy"]
    gateway["Gateway NestJS :4000<br/>API, Swagger y salud"]
    identidad["Identidad · NestJS :4003<br/>Cuentas y sesiones"]
    academico["Académico · NestJS :4004<br/>Aulas, agenda y compras"]
    contenido["Contenido · NestJS :4001<br/>Catálogo y biblioteca"]
    analitica["Analítica · NestJS :4002<br/>Actividad e informes"]
    pagos["Pagos · NestJS :4005<br/>Órdenes, comprobantes y revisión"]
    pg[("PostgreSQL<br/>Esquema LMS compartido")]
    redis[("Redis<br/>Límites y salud")]
    web -->|HTTP y cookie| gateway
    gateway -->|HTTP interno autenticado| identidad & academico & contenido & analitica & pagos
    identidad -->|pg| pg
    academico -->|pg| pg
    contenido -->|TypeORM y pg| pg
    analitica -->|pg| pg
    pagos -->|pg, transacciones| pg
    identidad & academico & analitica -->|Límites| redis
    gateway -.->|Readiness| redis
  end
  navegador -->|Mismo origen| web
  academico -->|HTTPS| nager
```

El gateway resuelve el puerto de cada servicio interno, incluido pagos en `4005`, y reenvía `/api/v1/payments` con el token de servicio. Pagos valida el comprobante y registra órdenes, pagos y revisiones en PostgreSQL dentro de transacciones. Next.js publica el gateway bajo el mismo origen. [Puertos](../apps/api/src/infrastructure/services/service-client.ts#L18) · [Proxy de dominio](../apps/api/src/infrastructure/services/domain-proxy.controller.ts#L34) · [Arranque de pagos](../apps/api/src/payments-main.ts#L4) · [Servicio de pagos](microservicio-pagos-y-arquitectura.md)

### Principios de diseño

E-SAPIENS sigue una **arquitectura modular por dominios**: un gateway y cinco servicios NestJS con módulos, controladores, servicios y DTO propios. **No es una arquitectura hexagonal completa.** Los servicios de dominio consultan PostgreSQL directamente con `pg`, y con TypeORM en catálogo, sin puertos ni adaptadores de persistencia. Además comparten esquema, proveedores de autorización y compilación.

| Principio | Aplicación                                                                                                                                                                                                                 | Evidencia                                                                                                                                                                                                                                                                                                                                           |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SRP       | Agenda separa cuatro responsabilidades: HTTP y autorización, consultas de dominio, serialización iCalendar y consulta de feriados externos.                                                                                | [agenda.controller.ts:70](../apps/api/src/modules/academic/agenda.controller.ts#L70) · [agenda.service.ts:67](../apps/api/src/modules/academic/agenda.service.ts#L67) · [agenda-ical.ts:57](../apps/api/src/modules/academic/agenda-ical.ts#L57) · [agenda-holidays.service.ts:66](../apps/api/src/modules/academic/agenda-holidays.service.ts#L66) |
| SRP       | Validación de entrada, contrato de errores y límites de escritura están fuera de los controladores.                                                                                                                        | [configure-http.ts:37](../apps/api/src/common/http/configure-http.ts#L37) · [global-exception.filter.ts:37](../apps/api/src/common/http/filters/global-exception.filter.ts#L37) · [academic-write-limiter.ts:9](../apps/api/src/modules/academic/academic-write-limiter.ts#L9)                                                                      |
| DIP       | `CatalogController` recibe `CatalogService` por inyección. El servicio de contenido registra la implementación local y el gateway registra `RemoteCatalogService` con `useClass`. El controlador no cambia entre procesos. | [catalog.controller.ts:31](../apps/api/src/modules/catalog/catalog.controller.ts#L31) · [catalog.module.ts:7](../apps/api/src/modules/catalog/catalog.module.ts#L7) · [gateway.module.ts:38](../apps/api/src/infrastructure/services/gateway.module.ts#L38)                                                                                         |
| Límite    | La abstracción del DIP es el token de clase de NestJS con tipado estructural, no una interfaz explícita. Los servicios de dominio dependen de `DatabaseService` y de SQL concretos.                                        | [payments.service.ts:22](../apps/api/src/modules/payments/payments.service.ts#L22) · [agenda.service.ts:68](../apps/api/src/modules/academic/agenda.service.ts#L68)                                                                                                                                                                                 |

### Requisitos y casos de uso

Cada requisito funcional tiene historia de usuario y escenarios Gherkin con caso feliz y caso de error en [Requerimientos](REQUERIMIENTOS.md#requisitos-funcionales). Los mismos escenarios están en [`docs/features`](features), un archivo por requisito. Las metas y mediciones de cada RNF están en [Requisitos no funcionales](REQUERIMIENTOS.md#requisitos-no-funcionales).

| ID     | Resultado medible                                                                                                                                                    | Evidencia                                                                                                                                                                  |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RF-01  | Catálogo, temario y biblioteca permiten lectura pública de los datos publicados. Una materia no publicada responde `404`.                                            | [E2E de catálogo](../apps/api/test/public-catalog.e2e-spec.ts) · [RF-01.feature](features/RF-01.feature)                                                                   |
| RF-02  | Cuatro perfiles aprobados abren su portal. Una sesión ausente, vencida o revocada pierde acceso a recursos privados.                                                 | [E2E de identidad](../apps/api/test/identity.e2e-spec.ts) · [RF-02.feature](features/RF-02.feature)                                                                        |
| RF-03  | Solo administración general puede dar de alta directores y gestionar finanzas.                                                                                       | [Casos de jerarquía](../apps/api/src/modules/identity/administrative-hierarchy.spec.ts) · [RF-03.feature](features/RF-03.feature)                                          |
| RF-04  | La solicitud conserva el mismo ID al reenviar y un registro por decisión. Las compras conservan importe y moneda. El comprobante se valida por formato y tamaño.     | [E2E LMS](../apps/api/test/lms-workflows.e2e-spec.ts) · [RF-04.feature](features/RF-04.feature)                                                                            |
| RF-05  | Docencia solo consulta y modifica materias asignadas. Estudiantes ven progreso propio y recursos autorizados.                                                        | [E2E LMS](../apps/api/test/lms-workflows.e2e-spec.ts) · [RF-05.feature](features/RF-05.feature)                                                                            |
| RF-06  | Agenda exporta el período y tipo elegidos como `text/calendar` con UID únicos. Centro de Datos y Excel respetan filtros y permisos.                                  | [Agenda](../apps/api/src/modules/academic/agenda.spec.ts) · [Centro de Datos](../apps/api/test/data-center.postgres.e2e-spec.ts) · [RF-06.feature](features/RF-06.feature) |
| RF-07  | Ayuda muestra respuestas de su perfil, y una consulta desconocida recibe orientación breve.                                                                          | [Pruebas de Ayuda](../apps/web/test/help-assistant.test.cjs) · [RF-07.feature](features/RF-07.feature)                                                                     |
| RNF-01 | p95 inferior a 200 ms por ruta de lectura. Medido: p95 máximo de 25,79 ms en carga sostenida y promedios de 7,1 a 10,1 ms en la auditoría local.                     | [Carga sostenida](#carga-sostenida) · [Mediciones](REQUERIMIENTOS.md#requisitos-no-funcionales)                                                                            |
| RNF-02 | 10 peticiones simultáneas durante 5 min con sesiones distintas, p95 por ruta menor de 200 ms y errores por debajo del 1 %. Medido: 293.079 peticiones con 0 errores. | [Carga sostenida](#carga-sostenida)                                                                                                                                        |
| RNF-03 | JWT revocable, origen explícito en escrituras y denegación por rol o propiedad. Login limitado a 10 intentos por cuenta y 100 por IP cada 900 s.                     | [Seguridad y CI](#seguridad-pruebas-y-ci)                                                                                                                                  |
| RNF-04 | Navegación comprobada a 360, 768 y 1440 px. Plegado de escritorio persistente.                                                                                       | [Validación](#resultados-de-validación)                                                                                                                                    |
| RNF-05 | Readiness `200` con Redis y servicios internos en `up` y Swagger accesible. Meta operativa de 99,5 % mensual, todavía sin serie histórica.                           | [Arranque reproducible](#arranque-reproducible)                                                                                                                            |
| RNF-06 | Al menos 71 % de líneas y 70 % de sentencias, ramas y funciones de API con unitarias y E2E, umbrales de CI. Medido en `83d9cd8`: 85,44 % de líneas.                  | [Cobertura combinada](../apps/api/jest.coverage.config.cjs)                                                                                                                |

### Diagnóstico e Ishikawa

La [matriz de diagnóstico](REQUERIMIENTOS.md#matriz-de-diagnóstico) registra causa, impacto, probabilidad, prioridad, acción tomada y estado de cada hallazgo. El [diagrama de Ishikawa](REQUERIMIENTOS.md#diagrama-de-ishikawa-6m) ordena por 6M las causas del problema que dio origen al proyecto. El servicio de pagos en el Compose de demostración (D-07) y la cabecera `Retry-After` (D-08) quedaron resueltos en el PR #29. Siguen pendientes la medición en cloud y el video final.

La carga local cuantifica las lecturas de la muestra. La latencia de cloud, los tiempos de arranque en frío y el efecto de escrituras simultáneas siguen por medir.

### API, persistencia y operación

- **API y Problem Details.** NestJS separa módulos, controladores y servicios. Los DTO validan entradas. El contrato devuelve `application/problem+json` con `type`, `title`, `status`, `detail` e `instance`, además de `code`, `requestId` y errores de campo cuando corresponden. El gateway preserva `X-Request-Id` y web admite el sobre anterior durante la transición. Las pruebas verifican `400`, `401`, `403`, `404` y `503`. Swagger publica las rutas y el esquema. [Filtro](../apps/api/src/common/http/filters/global-exception.filter.ts) · [OpenAPI](../apps/api/src/common/http/problem-openapi.ts) · [Pruebas](../apps/api/src/common/http/problem-details.spec.ts) · [RFC 7807](https://www.rfc-editor.org/rfc/rfc7807.html)
- **Persistencia.** PostgreSQL conserva claves, referencias y restricciones de integridad. TypeORM lee cursos, categorías, niveles y módulos desde el catálogo público. Las ofertas se resuelven con SQL parametrizado dentro de la consulta de catálogo. El resto de módulos usa `pg`, incluidas transacciones de altas, pagos y matrículas. TypeORM mantiene `synchronize: false`; SQL gobierna el esquema y la semilla. [Modelo ER](../MANUAL_TECNICO.md#modelo-académico-que-funciona-en-la-aplicación) · [Integridad referencial](#integridad-referencial) · [Entidades](../apps/api/src/modules/catalog/catalog.entities.ts) · [Configuración ORM](../apps/api/src/modules/catalog/catalog.database.ts) · [Migraciones](../database/migrations)
- **Docker y cloud.** Docker compila por etapas, sirve Next.js standalone y ejecuta NestJS con sus artefactos y dependencias de ejecución. Compose usa bridge, healthchecks y `db-prepare` de una ejecución para ordenar la puesta en marcha. Vercel define siete servicios (web, gateway y cinco servicios de dominio) con bindings y almacenes externos. [Dockerfile](../Dockerfile) · [Compose](../docker-compose.demo.yml) · [Vercel](../vercel.json)

### Integridad referencial

Las migraciones declaran 153 claves foráneas. **150 no definen `ON DELETE`**, por lo que PostgreSQL aplica `NO ACTION`: rechaza borrar un usuario, una materia, una orden o un plan mientras existan matrículas, intentos, calificaciones, pagos o decisiones que lo referencien. Así ninguna eliminación puede arrastrar notas, comprobantes ni auditoría, y el historial académico y financiero se conserva.

El ciclo de vida se registra con estados en lugar de borrados físicos:

- Usuarios: `pendiente`, `aprobado`, `rechazado` o `suspendido`, con responsable y motivo en `historial_estado_usuario`. [0001:51](../database/migrations/0001_initial_schema.sql#L51) · [0001:82](../database/migrations/0001_initial_schema.sql#L82)
- Materias: `borrador`, `revision`, `publicado` o `archivado`. [0001:148](../database/migrations/0001_initial_schema.sql#L148)
- Órdenes: `pendiente`, `pagada`, `cancelada` o `reembolsada`. Pagos: `pendiente`, `confirmado` o `fallido`. [0001:372](../database/migrations/0001_initial_schema.sql#L372) · [0001:426](../database/migrations/0001_initial_schema.sql#L426)
- Inscripciones: `activa`, `suspendida`, `abandonada` o `cancelada`. [0001:458](../database/migrations/0001_initial_schema.sql#L458)
- Sesiones: se revocan con `revocada_en` y conservan su fila. [0001:94](../database/migrations/0001_initial_schema.sql#L94)

Solo tres referencias usan `ON DELETE CASCADE`, sobre datos personales o derivados que no forman parte del historial: la foto de perfil y la agenda personal del usuario, y las visitas diarias agregadas por materia. La aplicación ejecuta solo dos `DELETE` físicos: retirar una ficha guardada de la biblioteca y quitar la foto de perfil. [0007:2](../database/migrations/0007_personal_workspace.sql#L2) · [0007:9](../database/migrations/0007_personal_workspace.sql#L9) · [0008:12](../database/migrations/0008_executive_analytics.sql#L12) · [saved-library.controller.ts:70](../apps/api/src/modules/academic/saved-library.controller.ts#L70) · [avatar.controller.ts:119](../apps/api/src/modules/identity/avatar.controller.ts#L119)

### Seguridad, pruebas y CI

El JWT `HS256` se emite por ocho horas, con emisor `APP_URL` y audiencia `esapiens-portal`. La cookie es `HttpOnly` y en HTTPS usa `Secure` y `SameSite=Lax`. La sesión sigue consultándose en PostgreSQL y puede revocarse. El servidor comprueba estado, permisos y acceso al recurso en cada operación. Gateway permite el origen configurado con credenciales, las escrituras validan origen y los servicios aplican límites de Redis en los flujos cubiertos. Swagger opera bajo el mismo origen de la web en Vercel. [JWT](../apps/api/src/modules/identity/session-jwt.service.ts) · [Seguridad de sesión](../apps/api/src/modules/identity/identity-security.service.ts) · [CORS](../apps/api/src/common/http/gateway-cors.ts) · [CI](../.github/workflows/ci.yml)

| Criterio impreso                 | Evidencia disponible                                                                                                                                                                                                                                                                                                                                         | Brecha                                                                                   |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| 1. Requerimientos y casos de uso | Historias de usuario, Gherkin por RF, RNF medidos, matriz de diagnóstico, Ishikawa 6M y p95.                                                                                                                                                                                                                                                                 | Medición cloud y recorridos de escritura bajo carga.                                     |
| 2. Arquitectura y modelo C4      | Contexto y contenedores con los seis procesos NestJS. Principios SRP y DIP con evidencia.                                                                                                                                                                                                                                                                    | Clean/Hexagonal y DIP tienen alcance parcial en persistencia y dominio.                  |
| 3. Backend y servicios API       | Módulos NestJS, DTO, Swagger, Problem Details y `Retry-After` en las respuestas `429`.                                                                                                                                                                                                                                                                       | Comprobar contratos y bindings en Preview HTTPS.                                         |
| 4. Base de datos y persistencia  | ER, ORM de catálogo, SQL incremental y ensayos con datos poblados y base vacía.                                                                                                                                                                                                                                                                              | El resto de dominios conserva acceso con `pg`. Confirmar el ledger real antes del corte. |
| 5. Contenerización y cloud       | Docker multietapa, Compose bridge con los cinco servicios de dominio y healthchecks. CI compila las imágenes Docker de web y API. Configuración de Vercel.                                                                                                                                                                                                   | Confirmar el Preview aislado y ensayar el despliegue.                                    |
| 6. Seguridad, SQA y CI/CD        | JWT, permisos por recurso, CORS, rate limiting, pruebas y umbrales de CI (71 % de líneas; 70 % de sentencias, ramas y funciones). Cobertura de API: 85,44 % de líneas. CI de la entrega en GitHub cumplido: el PR #30 se fusionó como `bda4ce2` con Quality Gate, Docker build, Vercel y Vercel Preview Comments en verde; los PR #28 y #29 también pasaron. | Comprobación HTTPS del propietario.                                                      |
| 7. Documentación y Git Flow      | README, guía, documentación consolidada, Swagger y PR #28, #29 y #30 fusionados en `main`.                                                                                                                                                                                                                                                                   | Video final de 5 a 10 minutos.                                                           |

## Arranque reproducible

Requisitos del host. Node `>=24.15.0 <25`, pnpm `10.34.5` y Docker Desktop con contenedores Linux. El lockfile y `.node-version` fijan la instalación. Elegir un entorno de prueba y verificar PostgreSQL y Redis antes de migrar o sembrar. [Versión de Node](../.node-version) · [Scripts](../package.json)

### Demo completa con Docker Desktop

Desde PowerShell, comprobar que los puertos `13000` y `14100` estén libres o sean de la demo. El archivo `.env.docker.local` queda ignorado por Git. Para una demo existente, conservar sus valores y volúmenes. Si falta solo `ESAPIENS_DOCKER_JWT_SECRET`, añadir esa clave generada y conservar las otras.

```powershell
if (!(Test-Path -LiteralPath '.env.docker.local')) {
  $vars = @('ESAPIENS_DOCKER_DB_PASSWORD', 'ESAPIENS_DOCKER_INTERNAL_TOKEN', 'ESAPIENS_DOCKER_JWT_SECRET')
  $lines = foreach ($name in $vars) {
    $value = node -p "require('node:crypto').randomBytes(32).toString('hex')"
    if ($LASTEXITCODE -ne 0) { throw 'No se generó la configuración local.' }
    "$name=$value"
  }
  $lines | Set-Content -LiteralPath '.env.docker.local' -Encoding ascii
  Remove-Variable lines, value
}

$demo = @('--project-name', 'esapiens-docker-demo', '--env-file', '.env.docker.local', '-f', 'docker-compose.demo.yml')
docker compose @demo config --quiet
docker compose @demo build gateway web db-prepare
docker compose @demo up -d --wait postgres redis
docker compose @demo exec -T postgres psql -X -U esapiens -d esapiens_docker_demo -Atc 'select current_database(), current_user'
docker compose @demo exec -T redis redis-cli ping
```

Una vez confirmado `esapiens_docker_demo|esapiens` y `PONG`, iniciar y verificar salud. En una base nueva, ejecutar la semilla con el perfil `demo`. Usar la cuenta de cada rol desde el archivo local generado en el volumen de la demo.

```powershell
docker compose @demo up -d --no-build --wait
Invoke-RestMethod http://127.0.0.1:14100/api/v1/health/ready
docker compose @demo --profile demo run --rm --no-deps -T demo-seed
New-Item -ItemType Directory -Force -Path '.tmp' | Out-Null
docker compose @demo --profile demo run --rm --no-deps -T demo-seed cat /demo/CREDENCIALES_DEMO_DOCKER.txt |
  Set-Content -LiteralPath '.tmp/CREDENCIALES_DEMO_DOCKER.txt' -Encoding utf8
```

Web en [13000](http://127.0.0.1:13000), login en [13000/login](http://127.0.0.1:13000/login) y Swagger en [14100/api/docs](http://127.0.0.1:14100/api/docs). OpenAPI está en `/api/docs-json`. `docker compose @demo stop` conserva el volumen. Los servicios internos permanecen en la red bridge.

### Arranque en host

Configurar los archivos privados a partir de los ejemplos, con `APP_ENV=local`, `COMPOSE_PROJECT_NAME=esapiens_demo_local` y `LOCAL_DB_NAME=esapiens_demo_local`. Usar PostgreSQL y Redis de loopback en `55433` y `56379` con `LOCAL_POSTGRES_PORT` y `LOCAL_REDIS_PORT`. Ajustar `DATABASE_URL` y `REDIS_URL` al mismo destino, `API_PORT=4100`, `APP_URL` a la web y `API_URL` y `SWAGGER_ORIGIN` al gateway. Generar `INTERNAL_SERVICE_TOKEN` y `SESSION_JWT_SECRET` localmente. [Ejemplo de entorno](../.env.example) · [Guía de demo](../GUIA_DEMOSTRACION_FINAL.md)

```powershell
pnpm.cmd install --frozen-lockfile
pnpm.cmd infra:up
pnpm.cmd db:check
# Confirmar primero el destino aislado y que Redis responde PONG.
pnpm.cmd db:prepare
pnpm.cmd demo:seed
pnpm.cmd build
pnpm.cmd demo:start
```

Preparar y sembrar la demo nueva una vez. Después, usar `demo:start` y consultar las credenciales ficticias en privado. Web en [3000](http://localhost:3000), gateway en [4100](http://localhost:4100/api/v1/health/ready) y [Swagger](http://localhost:4100/api/docs). Para exportar un ICS, usar la página completa de Agenda y elegir período y tipo. Grabación final pendiente.

## Resultados de validación

Las mediciones más recientes, sobre `93e2bdb`, están en [Evidencias de pruebas](EVIDENCIAS_PRUEBAS.md): 467 pruebas de API y 74 web, cobertura de líneas de 86,01 %, seguridad y latencia en producción, carga de 50 usuarios, disponibilidad con servicios detenidos y respaldo y restauración. Las cifras de esta sección son anteriores y se conservan como historial.

La validación de 9C (`4240c553dc097221da0bb911bbb9826761dc30d7`) pasó formato, tipos, lint, build de Next.js y NestJS, los cinco builds NestJS de Vercel y el preflight con valores ficticios. Pasaron **323 pruebas** (90 web y 233 API en 23 suites unitarias y E2E). Lint tuvo dos avisos previos en Excel. El alcance de API y su esquema se conservan en la entrega. [Configuración de cobertura](../apps/api/jest.coverage.config.cjs)

La cobertura vigente se midió en `83d9cd8` (PR #29) con 438 pruebas de API, tras ampliar las pruebas de ramas y funciones en `646f00a`.

| Métrica de API |      9B | 9C (cubierto / total) | Cierre (cubierto / total) |
| -------------- | ------: | --------------------: | ------------------------: |
| Líneas         | 76,59 % | 77,03 % (2288 / 2970) | **85,44 %** (2706 / 3167) |
| Sentencias     | 76,77 % | 77,17 % (2499 / 3238) | **85,63 %** (2950 / 3445) |
| Ramas          | 66,58 % | 66,93 % (1423 / 2126) | **75,59 %** (1713 / 2266) |
| Funciones      | 66,73 % |   67,76 % (330 / 487) |   **84,46 %** (435 / 515) |

La cobertura combinada instrumenta `src`, `libs` y `apps` del proyecto Jest de API. CI exige 71 % de líneas y 70 % de sentencias, ramas y funciones. Web, SQL y scripts tienen comprobaciones propias.

Al incorporar el PR #23, se repitieron build, lint, tipos y las 90 pruebas web. Chrome revalidó la apertura al pasar el puntero, el paso hacia el panel, el cierre y la restauración de foco por teclado, el enlace directo a una tarea habilitada y el toque a 360 px. Desde la agenda completa se descargó un ICS válido y se abrió Ayuda. A 768 px se verificó la apertura y el cierre también con docente, director y administrador general. [Calendario flotante](../apps/web/src/features/portal/agenda-drawer.tsx)

| Ensayo                      | Resultado                                                                                                                                                                                                                                                                               |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Navegador y HTTP de 9C      | Cuatro perfiles, alta y finanzas por rol, Ayuda y plegado, rechazo y reenvío, precio en catálogo, compra histórica de 90 BOB tras subir el plan a 110 BOB, desbloqueo de material y tarea, Swagger y Problem Details. Las comprobaciones a 360, 768 y 1440 px usaron la demo compilada. |
| Base vacía en 9C            | `db:init` y `db:migrate` aplicaron 11 migraciones incrementales. El segundo pase verificó checksums sin cambios.                                                                                                                                                                        |
| Actualización poblada en 9C | `0012` y `0013` preservaron IDs, cuentas, hashes, asignaciones, matrículas, compra, pago, precios guardados e historial. Las mismas contraseñas funcionaron en los cuatro perfiles. Hubo una espera real de bloqueo sobre solicitudes mientras una lectura anterior retenía la tabla.   |
| Docker en Orden 9           | Ocho contenedores saludables, `db-prepare` correcto, datos conservados al recrear y descargas ICS, Excel y CSV cotejadas con filtros.                                                                                                                                                   |

### Carga sostenida

La Orden 9 midió lecturas del gateway Docker en loopback. Registró **293.079 peticiones en 300,01 s con 0 errores**, con 10 solicitudes en vuelo, 10 sesiones JWT de los cuatro perfiles y 15 s de calentamiento. El p95 incluye el consumo del cuerpo. La muestra satisface RNF-01 y RNF-02 en ese entorno. [Script de medición](../scripts/measure-demo-load.mjs)

| Ruta bajo `/api/v1`                              | Peticiones |      p95 |
| ------------------------------------------------ | ---------: | -------: |
| `/courses?limit=8`                               |     28.786 |  9,13 ms |
| `/library?limit=8`                               |     29.828 |  8,74 ms |
| `/academic/progress/student-home`                |     70.752 | 16,35 ms |
| `/academic/teaching/report/deliveries`           |     90.045 | 13,16 ms |
| `/academic/dashboard?days=30`                    |     44.398 | 17,30 ms |
| `/analytics/data-center` con filtros de catálogo |     29.270 | 25,79 ms |

Se midió una mezcla de rutas con datos ficticios. Quedan por medir HTTPS en cloud, renderizado de Next.js, login y escrituras bajo carga. CI de GitHub y Preview quedaron verificados en el PR #30, fusionado como `bda4ce2` con sus 4 checks en verde.

## Publicación y recuperación

Para la versión con asistencia (migración `0014`), seguir [PRODUCCION_ASISTENCIA.md](PRODUCCION_ASISTENCIA.md): respaldo en Neon, comprobación de solo lectura, migración antes del merge, carga de la demo `[DEMO]` y vuelta atrás.

El migrador verifica checksums y aplica los archivos pendientes por nombre dentro de una transacción. El orden tras `0001` es `0002` a `0010`, `0012` y `0013`. `0012` reserva `commerce.manage` para administrador general y conserva códigos de rol y asignaciones. `0013` agrega historial de decisiones y excepciones por matrícula. Si la base publicada registra una migración ausente en la candidata, como `0011`, reconciliar el historial con el propietario antes de seguir. [Migrador](../scripts/migrate.mjs) · [Jerarquía](../database/migrations/0012_administrative_hierarchy.sql) · [Decisiones y recursos](../database/migrations/0013_solicitudes_y_acceso_individual.sql)

| Variables                                                                                                                          | Destino                                                                                                                                              |
| ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `APP_URL`                                                                                                                          | Origen HTTPS exacto en web, gateway, identidad, académico y pagos.                                                                                   |
| `API_URL` y `CONTENT_SERVICE_URL`, `ANALYTICS_SERVICE_URL`, `IDENTITY_SERVICE_URL`, `ACADEMIC_SERVICE_URL`, `PAYMENTS_SERVICE_URL` | Bindings de Vercel entre web y gateway, y entre gateway e internos.                                                                                  |
| `DATABASE_URL`                                                                                                                     | PostgreSQL compartido por los cinco servicios internos.                                                                                              |
| `REDIS_URL`                                                                                                                        | Gateway, identidad, académico, analítica y pagos.                                                                                                    |
| `INTERNAL_SERVICE_TOKEN`, `SESSION_JWT_SECRET`                                                                                     | Gateway e internos comparten el token de servicio. Identidad, académico y pagos comparten la clave JWT de 32 bytes en hexadecimal.                   |
| `DATABASE_POOL_MAX`, `CATALOG_DB_POOL_MAX`                                                                                         | Capacidad de conexión del pool `pg` y del pool TypeORM. Valores predeterminados 10 y 1.                                                              |
| `NODE_ENV`, `APP_ENV`, `PAYMENT_INSTRUCTIONS`                                                                                      | En Vercel usar runtime de producción fuera de `compose-demo`. Académico y pagos habilitan el flujo financiero con las instrucciones institucionales. |

El Preview automático está desactivado para `feat/preparacion-presentacion` mientras su destino esté por confirmar. Antes de habilitarlo, el propietario debe verificar un PostgreSQL y un Redis exclusivos con datos ficticios, credenciales propias, claves separadas y `APP_URL` apuntando al alias HTTPS estable de Preview. Configurar las variables en el ámbito de esa rama. [Regla Git de Vercel](https://vercel.com/docs/project-configuration/git-configuration#gitdeploymentenabled) · [Variables por entorno](https://vercel.com/docs/environment-variables)

1. Antes de fusionar, confirmar el SHA que atiende producción, versión de PostgreSQL, ledger real y destino de cada servicio. Esperar el Quality Gate. En **Settings → Environments → Production → Branch Tracking**, desactivar la asignación automática de dominios y comprobar que el dominio público siga en la versión anterior.
2. Con el SHA fusionado, preparar el despliegue **Staged** con variables de producción y conservar el identificador del despliegue anterior. El comando equivalente es `vercel deploy --prod --skip-domain`. [Promoción controlada](https://vercel.com/docs/deployments/promoting-a-deployment)
3. En la ventana autorizada, confirmar respaldo restaurable, pausar y drenar escrituras y verificar el destino de `DATABASE_URL` en privado. Ejecutar `pnpm db:migrate` desde el SHA fusionado. Comprobar salida, ledger y separación de roles. Aplicar `0012` y `0013` según cuáles falten. La instalación inicial se reserva a la demo aislada; producción solo recibe la demo ficticia `[DEMO]` mediante `db:seed:deployed-demo`.
4. Promover como unidad los siete servicios con **Promote** o `vercel promote <id-staged>`. Comprobar salud, catálogo, Swagger y una cuenta autorizada por el dominio actual. Reabrir escrituras tras confirmar el corte. Si la versión anterior usa sesiones opacas, informar que se requiere iniciar sesión con la misma contraseña. Una sesión JWT vigente se conserva si mantiene clave, origen y registro de sesión.
5. Si el migrador falla, comprobar que el lote se revirtió y recuperar el tráfico anterior. Si falla la versión preparada después de migrar, recuperar el despliegue anterior tras comprobar compatibilidad con el esquema y los permisos. La reversión de Vercel recupera tráfico y artefactos. Conservar los datos y reconciliar cualquier escritura posterior antes de restaurar un respaldo. La versión anterior carece del control por intento y el acceso individual, por lo que esas operaciones deben seguir pausadas hasta recuperar la integrada. [Instant Rollback](https://vercel.com/docs/instant-rollback)
