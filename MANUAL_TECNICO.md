> Manual ampliado. Las secciones de fases y pruebas locales son historicas. Para el estado publicado vigente consulta [ESTADO_ACTUAL_PROYECTO.md](ESTADO_ACTUAL_PROYECTO.md).

# E-SAPIENS

Plataforma educativa web para consultar materias y bibliografía, gestionar cuentas e inscripciones, organizar la docencia y acompañar el progreso de los estudiantes. Proyecto académico de Tecnologías Web II, organizado como monorepo TypeScript con frontend y API independientes.

Este README concentra la instalación, arquitectura, operación, demostración y mantenimiento del proyecto. La referencia publicada es [`main`](https://github.com/KevinTapiaAli/E-SAPIENS/tree/main). Las mejoras se revisan mediante pull requests hacia `main`; `develop` conserva el historial anterior.

## Contenido

- [Entrega final de Tecnologías Web II](docs/ENTREGA_FINAL.md)
- [Entrega local de las cuatro fases](#entrega-local-de-las-cuatro-fases)
- [Dos espacios de trabajo](#dos-espacios-de-trabajo)
- [Evolución LMS: pagos, evaluaciones e identidad](#evolución-lms-pagos-evaluaciones-e-identidad)
- [Guía rápida para defender el proyecto](#guía-rápida-para-defender-el-proyecto)
- [Estado del avance y presentación](#estado-del-avance-y-presentación)
- [Funciones por perfil](#funciones-por-perfil)
- [Tecnologías y decisiones](#tecnologías-y-decisiones)
- [Estructura del código](#estructura-del-código)
- [Servicios independientes](#servicios-independientes)
- [Instalación en otra computadora](#instalación-en-otra-computadora)
- [Usar Swagger y OpenAPI](#usar-swagger-y-openapi)
- [Mapa de la API REST](#mapa-de-la-api-rest)
- [Recorrido para revisar el sistema](#recorrido-para-revisar-el-sistema)
- [Configuración](#configuración)
- [Despliegue de la web y los servicios](#despliegue-de-la-web-y-los-servicios)
- [Comandos disponibles](#comandos-disponibles)
- [Actualizar después de un cambio](#actualizar-después-de-un-cambio)
- [Base de datos y seguridad](#base-de-datos-y-seguridad)
- [Gestión de contraseñas](#gestión-de-contraseñas)
- [Administración de la biblioteca](#administración-de-la-biblioteca)
- [Cómo explicar la relación entre estudiantes, docentes y pagos](#cómo-explicar-la-relación-entre-estudiantes-docentes-y-pagos)
- [Indicadores ejecutivos](#indicadores-ejecutivos)
- [Centro de Datos administrativo](#centro-de-datos-administrativo)
- [Capturas de ejecución](#capturas-de-ejecución)
- [Problemas frecuentes](#problemas-frecuentes)
- [Calidad y alcance](#calidad-y-alcance)

## Entrega local de las cuatro fases

El recorrido de la versión integrada está en [GUIA_DEMOSTRACION_FINAL.md](GUIA_DEMOSTRACION_FINAL.md). Los informes [fase 1](FASE_1_ESTABILIZACION.md), [fase 2](FASE_2_UX_NAVEGACION.md), [fase 3](FASE_3_CALENDARIO.md) y [fase 4](FASE_4_ASISTENTE_CIERRE.md) distinguen implementación, pruebas y limitaciones. La versión local no implica que exista un despliegue de producción verificado.

Esta computadora conserva una base ficticia aislada: proyecto Docker `esapiens_demo_local`, PostgreSQL en `127.0.0.1:55433/esapiens_demo_local` y Redis en `127.0.0.1:56379`. El gateway utiliza **4100** porque 4000 pertenece a otra aplicación. Los ejemplos de instalación nueva posteriores conservan el puerto predeterminado **4000**; para esta demostración utilizar las siguientes direcciones:

| Acceso                   | Dirección local                                                                |
| ------------------------ | ------------------------------------------------------------------------------ |
| Web / acceso             | http://localhost:3000 / http://localhost:3000/login                            |
| Administración           | http://localhost:3000/portal/administrador                                     |
| Centro de Datos          | http://localhost:3000/portal/administrador/datos                               |
| Docente / estudiante     | http://localhost:3000/portal/docente / http://localhost:3000/portal/estudiante |
| Swagger / disponibilidad | http://localhost:4100/api/docs / http://localhost:4100/api/v1/health/ready     |

Con Docker Desktop disponible, arrancar desde PowerShell en la raíz:

```powershell
.\scripts\dev-demo.ps1
```

El script selecciona la instalación local de Node **24.21.0**, si existe, y ejecuta `pnpm.cmd demo:start` con los artefactos compilados. El proyecto fija pnpm **10.34.5**. Si se cambió código, seleccionar primero Node 24 y ejecutar `pnpm.cmd build`; para desarrollar con recarga, usar `pnpm.cmd dev`. No iniciar otro supervisor si esta copia ya está funcionando. `Ctrl+C` detiene sus procesos sin eliminar los datos.

Las **20 cuentas ficticias** y sus contraseñas individuales están en `CREDENCIALES_DEMO_LOCAL.txt`, excluido de Git. No se vuelven a crear para reiniciar la aplicación. El preparador completo `pnpm.cmd demo:seed` es idempotente y exige la base local aislada; conservar el archivo de credenciales y la configuración existente. Las cinco materias de contabilidad, sus docentes, matrículas y actividades proceden de PostgreSQL. Los datos de esta copia pueden haber evolucionado después del seed.

- **Rendimiento:** lecturas docentes en paralelo, curso y módulos en una consulta, agregaciones de evaluaciones/progreso y reducción de cuatro a dos consultas en el Centro de Datos. Las mediciones y sus límites están en la fase 1; no se afirma una mejora general de todas las páginas.
- **Navegación:** barra lateral expandida/compacta, grupos independientes, preferencia local con estado inicial estable, menú móvil y accesos por permiso. Administración organiza resumen, pendientes, acciones e información detallada; docencia prioriza entregas y próximas clases.
- **Datos y exportaciones:** seis vistas del Centro de Datos, Excel de docentes y estudiantes con filtros, Excel docente limitado a sus materias y CSV del Centro de Datos. No se duplican los módulos existentes.
- **Agenda:** calendario lateral conservado y agenda completa mensual, semanal y de próximos 30 días; filtros, detalles y descarga `.ics` con el alcance del usuario. Los feriados nacionales de Bolivia se consultan desde el servidor con [Nager.Date v4](https://github.com/nager/Nager.Date/blob/main/doc/examples/rest-api.md), timeout y caché por año. Su ausencia no bloquea actividades internas ni modifica fechas académicas.
- **Asistente E-SAPIENS:** ayuda local en los portales autenticados, cerrada inicialmente y cargada bajo demanda. Responde preguntas frecuentes verificadas, sugiere temas de la página y del perfil y ofrece enlaces permitidos. No usa IA externa, no envía mensajes a proveedores y no ejecuta operaciones académicas o administrativas.

## Guía rápida para defender el proyecto

### Presentación en un minuto

> E-SAPIENS es una plataforma educativa desarrollada como avance de Tecnologías Web II. Next.js presenta la interfaz y NestJS implementa la API. Tenemos acceso por perfiles de administración, docente y estudiante. La API comprueba sesiones, permisos y la relación del usuario con cada materia. Separamos el catálogo y la biblioteca en un servicio de contenido, y las visitas e indicadores en un servicio de analítica. Los cinco procesos del backend se comunican por HTTP y comparten PostgreSQL en esta etapa. Swagger documenta y permite consultar las APIs; no sustituye los controles de seguridad. El marketplace registra órdenes y referencias de transferencia o QR, y un administrador verifica el ingreso bancario antes de habilitar el acceso. Los cobros automáticos siguen pendientes.

### Autorizar el Swagger que aparece en pantalla

La API principal usa por defecto **http://localhost:4000/api/docs**. Si se configura el puerto alternativo 4100, ajustar `API_PORT`, `API_URL` y `SWAGGER_ORIGIN` como se indica en Configuración. La web local usa http://localhost:3000.

| Interfaz                                        | Cómo autenticarte                                                                                                                       | Cómo confirmar el acceso                                                                      |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Principal, puerto 4000 (o 4100 si se configura) | **Identity → POST /api/v1/identity/login → Try it out**. Introducir tu correo y contraseña de una cuenta aprobada y pulsar **Execute**. | Login `200`; después `GET /api/v1/identity/me` debe devolver tu identidad, roles y permisos.  |
| Contenido, http://127.0.0.1:4001/api/docs       | **Authorize → internal-service**: introducir el valor de `INTERNAL_SERVICE_TOKEN` del `.env` local, sin `Bearer` ni comillas.           | `GET /api/v1/courses` devuelve contenido; sin clave devuelve `401`.                           |
| Analítica, http://127.0.0.1:4002/api/docs       | Autorizar por separado con la misma clave interna de esta instalación.                                                                  | `GET /api/v1/analytics/dashboard?days=30` devuelve los indicadores; sin clave devuelve `401`. |

En Swagger principal **no pegues contraseñas en Authorize**: se usa una cookie `HttpOnly` que el navegador recibe al iniciar sesión y envía automáticamente. El candado representa el requisito de seguridad; no es un indicador fiable de que la sesión esté activa. La comprobación es `identity/me`. Los correos de ejemplo no son cuentas creadas ni tienen contraseña predeterminada.

Para demostrar seguridad: consulta `identity/me` sin sesión (`401`), inicia sesión con una cuenta aprobada (`200`), consulta sus permisos y termina con `POST /identity/logout`. Al repetir `identity/me`, debe responder `401`. Una cuenta de estudiante no puede consultar el panel administrativo: recibe `403`. Usa **Try it out** solo cuando quieras ejecutar realmente una operación; los `POST` pueden modificar la base. No proyectes la contraseña, la cookie ni la clave interna al público.

Si el login responde `403 ORIGIN_NOT_ALLOWED`, abre exactamente `http://localhost:4100` y confirma que `.env` contiene `SWAGGER_ORIGIN=http://localhost:4100`, mientras `APP_URL` sigue siendo `http://localhost:3000`. Si cambias esas variables, debes reiniciar la API. `401` en login indica credenciales incorrectas; `403` también puede indicar cuenta pendiente/suspendida. `503` requiere revisar disponibilidad de API, PostgreSQL o Redis, no cambiar la contraseña.

### Explicación y demostración de microservicios

> Tenemos un gateway y cinco servicios de dominio: identidad, académico, contenido, analítica y pagos. Cada servicio tiene su proceso y puerto; el gateway no abre conexiones SQL. Las llamadas internas llevan una clave privada y las rutas privadas mantienen sus controles de sesión y permisos. PostgreSQL sigue compartido: la independencia de ejecución no implica independencia de datos.

| Proceso                 | Qué hace                                                               | Qué mostrar durante la defensa                                                                                                       |
| ----------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| API principal / gateway | Autoriza el Centro de Datos y delega por HTTP; no abre conexiones SQL. | Login, `identity/me` y una consulta de materias de tu perfil.                                                                        |
| Contenido               | Lecturas públicas de cursos, temarios y biblioteca.                    | Consultar `/api/v1/courses` en Swagger principal y en Swagger de contenido autorizado: proceden del mismo servicio y datos.          |
| Analítica               | Registra visitas y calcula indicadores.                                | En Swagger principal, consultar `/api/v1/analytics/dashboard` como administrador; en el interno, autorizar con la clave de servicio. |
| Identidad               | Cuentas, sesiones, contraseñas y permisos.                             | Puerto 4003; consultas por gateway.                                                                                                  |
| Académico               | Materias, matrículas, docencia, tareas, evaluaciones y pagos manuales. | Puerto 4004; operaciones por gateway.                                                                                                |

Para mostrar separación, abre los documentos Swagger y sus archivos de entrada. No necesitas detener servicios durante la exposición. `GET /api/v1/health/ready` de la API principal permite mostrar si identidad, académico, contenido, analítica y Redis están disponibles. La documentación por sí sola no prueba un despliegue distribuido: explica también la llamada HTTP del gateway.

**Ventajas actuales:** responsabilidades separadas y posibilidad de ejecutar cada backend por separado. **Límites actuales:** mismo repositorio, compilación y base de datos; no hay colas, bases por servicio ni escalado automático implementado. La clave interna autentica procesos de confianza; los roles de usuario se verifican en la API principal antes de delegar. Por eso la clave de servicios no se entrega a estudiantes ni se publica en el frontend.

### Código que puedes abrir durante la defensa

Las líneas son referencias de esta revisión y pueden moverse con futuras ediciones.

| Tema                  | Archivo y línea de inicio                                                                                                                                                        | Qué explicar                                                               |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Composición principal | [app.module.ts](apps/api/src/app.module.ts#L6), línea 6                                                                                                                          | Reúne salud y gateway; identidad y académico son procesos remotos.         |
| Entrada de contenido  | [content-main.ts](apps/api/src/content-main.ts#L4), línea 4                                                                                                                      | Inicia el proceso de contenido en 4001.                                    |
| Entrada de analítica  | [analytics-main.ts](apps/api/src/analytics-main.ts#L4), línea 4                                                                                                                  | Inicia el proceso de analítica en 4002.                                    |
| Módulos internos      | [content.module.ts](apps/api/src/services/content.module.ts#L10), línea 10; [analytics.module.ts](apps/api/src/services/analytics.module.ts#L73), línea 73                       | Dependencias, controladores y guard de cada servicio.                      |
| Arranque compartido   | [bootstrap.ts](apps/api/src/services/bootstrap.ts#L10), línea 10                                                                                                                 | Validación HTTP, escucha y Swagger interno solo fuera de producción.       |
| Gateway               | [gateway.module.ts](apps/api/src/infrastructure/services/gateway.module.ts#L36), línea 36                                                                                        | Sustituye proveedores de negocio por clientes remotos.                     |
| Llamada HTTP          | [service-client.ts](apps/api/src/infrastructure/services/service-client.ts#L63), línea 63                                                                                        | Clave interna, timeout de ocho segundos, destinos seguros y errores `503`. |
| Seguridad interna     | [internal-security.ts](apps/api/src/services/internal-security.ts#L24), línea 24                                                                                                 | Exige y compara la clave antes de permitir el endpoint.                    |
| Lógica real           | [catalog.service.ts](apps/api/src/modules/catalog/catalog.service.ts#L100), línea 100; [analytics.service.ts](apps/api/src/modules/analytics/analytics.service.ts#L35), línea 35 | Consulta de cursos y cálculo de indicadores en PostgreSQL.                 |
| Swagger principal     | [swagger.ts](apps/api/src/common/http/swagger.ts#L14), línea 14                                                                                                                  | Documento OpenAPI, cookie, instrucciones y respuestas de acceso.           |
| Sesión y permisos     | [identity.service.ts](apps/api/src/modules/identity/identity.service.ts#L98), líneas 98 y 157                                                                                    | Autentica la sesión y autoriza rol/permiso.                                |
| Origen permitido      | [identity-security.service.ts](apps/api/src/modules/identity/identity-security.service.ts#L56), líneas 56 y 87                                                                   | Swagger local explícito y protección del origen de las escrituras.         |

### Respuestas cortas a preguntas habituales

| Pregunta                             | Respuesta                                                                                                                                                                                                                                                           |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ¿Swagger es otro microservicio?      | No. Es la interfaz de documentación OpenAPI de cada API. Describe rutas, cuerpos, respuestas y mecanismos de autenticación.                                                                                                                                         |
| ¿Usan JWT?                           | Sí. El login emite un JWT de ocho horas en una cookie `HttpOnly`. La sesión es revocable y los permisos siguen vigentes en PostgreSQL.                                                                                                                              |
| ¿Ocultar un botón impide el acceso?  | No. La API comprueba la sesión y permisos en cada operación, aunque se invoque desde Swagger.                                                                                                                                                                       |
| ¿Cada servicio tiene su base?        | No en esta etapa. Los procesos son independientes, pero comparten PostgreSQL y sus migraciones.                                                                                                                                                                     |
| ¿Estar matriculado da acceso a todo? | No. También se comprueban autorizaciones de módulos, vigencia, estado y progresión cuando corresponda.                                                                                                                                                              |
| ¿Ya se puede pagar desde la web?     | La web registra órdenes y referencias de transferencia/QR. El pago se realiza mediante el banco y administración verifica el ingreso antes de habilitar el acceso. Requiere configurar las instrucciones institucionales; no existe cobro automático ni blockchain. |

## Estado del avance y presentación

E-SAPIENS es una **versión académica en desarrollo** con catálogo público, identidad, tres portales, gestión académica y cinco servicios de dominio (identidad, académico, contenido, analítica y pagos). Las funciones descritas a continuación están implementadas; requieren una instalación configurada, cuentas aprobadas y servicios disponibles. Este repositorio no contiene contraseñas de usuarios ni sustituye la preparación de la base de datos.

| Área                               | Avance implementado                                                                                                                                                              | Dónde revisarlo                                                    |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Web pública                        | Inicio, materias publicadas, temarios, biblioteca, registro y acceso.                                                                                                            | `/`, `/cursos`, `/biblioteca`, `/registro`, `/login`               |
| Identidad                          | Sesiones revocables, aprobación de cuentas, roles, permisos y foto de perfil.                                                                                                    | `apps/api/src/modules/identity/`                                   |
| Administración, docencia y estudio | Materias, asignaciones, inscripciones, acceso a módulos, lecciones, tareas, entregas, calificaciones, avance y agenda.                                                           | `/portal` y `apps/api/src/modules/academic/`                       |
| Microservicios                     | Identidad, académico, contenido y analítica por HTTP autenticado; gateway sin SQL.                                                                                               | `apps/api/src/services/` y `apps/api/src/infrastructure/services/` |
| Documentación de API               | Tres interfaces Swagger, esquemas, ejemplos, autenticación por cookie o clave interna y errores de acceso.                                                                       | [Swagger y OpenAPI](#usar-swagger-y-openapi)                       |
| Renderizado privado                | `/login` y las consultas privadas esperan una solicitud real mediante `connection()`; no consultan sesiones al compilar.                                                         | `apps/web/src/features/auth/server.ts`                             |
| Mantenimiento                      | Migraciones, semillas opcionales, pruebas y Quality Gate. Retirados el módulo monolítico de analítica sin uso y las variables de integraciones no implementadas de la plantilla. | `database/`, `scripts/`, `.github/workflows/ci.yml`                |

**Preparación de la presentación:** seguir la instalación, ejecutar `setup:demo`, disponer de una cuenta aprobada por perfil e iniciar `pnpm.cmd dev`. Usar el recorrido de este README para preparar una materia asignada, una matrícula con módulos autorizados y una tarea. Estos datos académicos no se crean automáticamente al clonar. Mantener las contraseñas y la clave interna fuera de diapositivas y capturas.

**Recorrido sugerido de 10 minutos:** portada y catálogo (2 min), administración y asignación (2 min), docente con tarea (2 min), estudiante con acceso y entrega (2 min), Swagger y arquitectura de servicios (2 min). El panel muestra actividad de esa base; un indicador sin actividad no se rellena con cifras inventadas.

## Funciones por perfil

| Perfil         | Funciones implementadas                                                                                                                                   |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Visitante      | Inicio institucional, muestra de materias publicadas, catálogo con búsqueda y paginación, temarios, fichas bibliográficas y solicitud de cuenta.          |
| Estudiante     | Materias inscritas, solicitudes de inscripción, lecciones autorizadas, avance, materiales, tareas, entregas, cárdex y calendario personal.                |
| Docente        | Materias asignadas, materiales, tareas, revisión de entregas, calificaciones, solicitudes de inscripción y seguimiento de estudiantes.                    |
| Administración | Panel ejecutivo, gestión de personas y materias, revisión de formación docente, asignaciones, matrículas, autorizaciones por módulo y análisis académico. |

Los tres portales comparten navegación con búsqueda, accesos móviles, ayuda contextual y preferencias. La barra de escritorio puede contraerse y sus grupos son independientes. El calendario lateral permanece cerrado hasta abrirlo; la agenda completa añade vistas de mes, semana y próximos eventos, filtros y exportación `.ics`. El Asistente E-SAPIENS ofrece preguntas frecuentes según rol, permisos y página, sin consultar datos académicos privados. El carrusel institucional cambia cada cinco segundos y ofrece controles de pausa. Las opciones visibles dependen de los permisos; la API vuelve a comprobar la autorización en cada operación.

## Tecnologías y decisiones

Las versiones exactas de dependencias están fijadas en `pnpm-lock.yaml`; no es necesario instalar NestJS ni Next.js globalmente.

| Tecnología                                 | Uso y motivo                                                                                                                                           |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Node.js 24                                 | Entorno común de ejecución; `.node-version` fija la referencia 24.21.0 para desarrollo y CI.                                                           |
| TypeScript                                 | Contratos explícitos y comprobación estática entre capas.                                                                                              |
| Next.js 16 + React 19                      | Renderizado en servidor del catálogo y composición de interfaces privadas; componentes cliente únicamente para interacciones.                          |
| Tailwind CSS 4 + CSS Modules               | Estilos compartidos, temas y componentes aislados sin una biblioteca adicional de interfaz. Las fuentes del sistema evitan descargas al compilar.      |
| NestJS 12                                  | API modular con inyección de dependencias, DTO, validación y autorización centralizada.                                                                |
| PostgreSQL 18 + `pg` + TypeORM             | Integridad y migraciones SQL, transacciones con `pg` y lecturas ORM de catálogo. [Alcance del ORM](docs/ENTREGA_FINAL.md#api-persistencia-y-operación) |
| Redis 7.4                                  | Límites compartidos de autenticación y medición entre instancias. El acceso se bloquea si no puede aplicarse su protección.                            |
| pnpm 10.34.5 + Turborepo                   | Dependencias de workspace, lockfile único y coordinación de tareas de web/API.                                                                         |
| Docker Compose                             | PostgreSQL y Redis reproducibles para desarrollo, con volumen persistente y comprobaciones de disponibilidad.                                          |
| OpenAPI / Swagger                          | Documentación interactiva generada desde la API.                                                                                                       |
| Argon2id, Helmet y Pino                    | Hash de contraseñas, cabeceras de protección y registros estructurados con ocultación de secretos.                                                     |
| Jest, Supertest, ESLint, Oxlint y Prettier | Infraestructura de calidad y estilo del repositorio. GitHub Actions ejecuta el flujo de integración.                                                   |

Se utiliza una **arquitectura de servicios HTTP con gateway y base compartida**. Identidad, gestión académica, contenido público, analítica y pagos se ejecutan en cinco procesos NestJS independientes. Next.js conserva las rutas existentes. El gateway delega identidad, académico y pagos, preservando cookies, cuerpos, estados HTTP y origen; cada servicio aplica sus validaciones. Todavía se comparten esquema SQL, proveedores de autorización y compilación. No es una arquitectura con propiedad exclusiva de datos por servicio.

```mermaid
flowchart LR
    Browser[Navegador] --> Web[Next.js · web]
    Browser --> Assistant[Asistente E-SAPIENS · cliente bajo demanda]
    Assistant --> FAQ[FAQ locales y enlaces por perfil y permiso]
    Web --> API[NestJS · API principal :4000]
    API --> Content[Contenido público :4001]
    API --> Analytics[Analítica :4002]
    API --> Identity[Identidad :4003]
    API --> Academic[Académico :4004]
    API --> Payments[Pagos :4005]
    Identity --> DB[(PostgreSQL compartido)]
    Academic --> DB
    Academic --> Holidays[Nager.Date v4 · feriados BO por año]
    Content --> DB
    Analytics --> DB
    Payments --> DB
    API --> Redis[(Redis)]
    Analytics --> Redis
    Identity --> Redis
    Academic --> Redis
    Contracts[Contratos TypeScript] -.-> Web
    Contracts -.-> API
```

El puerto del gateway del diagrama es el predeterminado; esta demostración usa 4100. La ayuda local se resuelve en el navegador y no incorpora un backend adicional. La consulta externa de feriados pertenece únicamente al servicio académico; no transmite conversaciones, sesiones ni datos privados y su fallo no interrumpe la agenda interna.

## Estructura del código

```text
apps/
  web/src/
    app/                 Rutas públicas, portales y proxies de Next.js
    features/            Catálogo, autenticación, aula, docencia y analítica
    shared/              Componentes visuales y clientes HTTP
  api/src/
    modules/             Identidad, académico, catálogo, biblioteca y analítica
    infrastructure/      Conexiones con PostgreSQL y Redis
    services/            Arranque y rutas internas de los cinco servicios de dominio
    common/              Validación HTTP y tratamiento de errores
    cli/                 Creación autorizada de cuentas
  api/test/              Pruebas de integración
packages/contracts/      Tipos compartidos entre web y API
database/
  migrations/            Esquema inicial y migraciones incrementales
  seeds/                 Contenido ficticio opcional para demostración
scripts/                 Preparación local, migraciones y retención analítica
assets/screenshots/      Capturas históricas incorporadas a este README
.github/workflows/       Integración continua
```

Las lecturas privadas no se almacenan en cachés públicas. Las consultas se paginan y utilizan conexiones acotadas. La agenda y las actividades complementarias cargan a demanda. La muestra de cursos de la portada utiliza la misma API y tarjetas que el catálogo, con un máximo de tres materias y estados diferenciados para carga, ausencia de datos y servicio no disponible.

## Servicios independientes

Cada dominio tiene un proceso. Pagos, matrículas y aula permanecen dentro del dominio académico para conservar la confirmación de pago y la habilitación del acceso en una transacción SQL.

| Proceso           | Puerto local | Responsabilidad                                                                                                                                                     | Entrada                          |
| ----------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| Gateway           | 4000 o 4100  | Entrada pública, enrutamiento, documentación agregada y autorización de analítica; sin pool SQL.                                                                    | `apps/api/src/main.ts`           |
| Identidad         | 4003         | Inicio/cierre de sesión, registro, perfil, cuentas y sesiones revocables.                                                                                           | `apps/api/src/identity-main.ts`  |
| Académico         | 4004         | Materias, matrículas, tareas, evaluaciones, progreso, agenda, pagos y revisión administrativa.                                                                      | `apps/api/src/academic-main.ts`  |
| Contenido público | 4001         | Consulta de materias publicadas, temarios y biblioteca pública. Las modificaciones siguen en la API académica.                                                      | `apps/api/src/content-main.ts`   |
| Analítica         | 4002         | Registro de visitas y cálculo del panel ejecutivo. La API principal comprueba la sesión, los permisos, el origen y las preferencias de privacidad antes de delegar. | `apps/api/src/analytics-main.ts` |

Los módulos de arranque están en `apps/api/src/services/`. Los clientes HTTP y la configuración de rutas de la API principal están en `apps/api/src/infrastructure/services/`. `common/runtime.module.ts` comparte configuración, registros y manejo de errores, sin arrancar otros procesos.

### Arranque y configuración

Después de instalar dependencias, `pnpm.cmd dev` prepara el entorno y arranca la web y los seis procesos de backend (gateway y cinco servicios de dominio) en la misma terminal. `Ctrl+C` detiene los procesos supervisados. El supervisor es `scripts/start-backends.mjs`; no crea servicios permanentes del sistema operativo. Si ya estaba ejecutándose, detenerlo y volver a iniciarlo para incorporar identidad y académico.

`setup:demo` continúa preparando solamente infraestructura y datos. Ambos comandos generan una clave aleatoria `INTERNAL_SERVICE_TOKEN` en `.env` cuando falta, sin imprimirla ni subirla a Git. Las instalaciones existentes también reciben esta clave al ejecutar el preparador. Las URLs omitidas usan los valores locales de la tabla siguiente.

| Variable                                          | Valor local / función                                                                                                    |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `CONTENT_SERVICE_URL`                             | `http://127.0.0.1:4001`; destino de las consultas públicas.                                                              |
| `ANALYTICS_SERVICE_URL`                           | `http://127.0.0.1:4002`; destino de la analítica.                                                                        |
| `IDENTITY_SERVICE_URL` / `IDENTITY_SERVICE_PORT`  | `http://127.0.0.1:4003` / `4003`; sesiones y cuentas.                                                                    |
| `ACADEMIC_SERVICE_URL` / `ACADEMIC_SERVICE_PORT`  | `http://127.0.0.1:4004` / `4004`; gestión académica, planes y compras.                                                   |
| `PAYMENTS_SERVICE_URL` / `PAYMENTS_SERVICE_PORT`  | `http://127.0.0.1:4005` / `4005`; órdenes, comprobantes y revisión de pagos. En Vercel la define el binding del gateway. |
| `CONTENT_SERVICE_PORT` / `ANALYTICS_SERVICE_PORT` | `4001` / `4002`; puertos de escucha de cada servicio.                                                                    |
| `INTERNAL_SERVICE_TOKEN`                          | Secreto compartido de al menos 32 caracteres, generado automáticamente para desarrollo local.                            |
| `SERVICE_BIND_HOST`                               | `127.0.0.1`; los cinco servicios internos escuchan solo en la máquina local por defecto.                                 |

Para ejecutar cada backend por separado, preparar primero el entorno y abrir una terminal por comando, desde la raíz:

```powershell
pnpm.cmd --dir apps/api dev:content
pnpm.cmd --dir apps/api dev:analytics
pnpm.cmd --dir apps/api dev:identity
pnpm.cmd --dir apps/api dev:academic
pnpm.cmd --dir apps/api dev:core
```

Cada comando ocupa su terminal. No combinarlos con `pnpm.cmd dev`, que ya inicia todos. Compilar con `pnpm.cmd --dir apps/api build`. En producción se pueden ejecutar por separado `start:content`, `start:analytics`, `start:identity`, `start:academic` y `start:prod`; `start:services` supervisa el conjunto. Para escalar o reiniciar cada dominio de forma independiente, usar las unidades systemd indicadas abajo o el supervisor del proveedor. Producción requiere `APP_URL` con HTTPS y las URLs internas configuradas.

### Decisiones de eficiencia y alcance

- **NestJS + TypeScript + HTTP:** se reutilizan DTO, contratos, validación y librerías existentes. No se añade un broker sin un trabajo asíncrono que lo necesite. Cada servicio tiene un punto de entrada y puede tener sus propias réplicas.
- **PostgreSQL + pg:** se conservan transacciones e índices existentes. Con `DATABASE_POOL_MAX=10`, cinco procesos con base pueden abrir hasta 50 conexiones por conjunto; las réplicas multiplican ese límite. El gateway usa cero conexiones SQL. Dimensionar con margen para migraciones y administración; aumentar conexiones no garantiza más rendimiento ([documentación PostgreSQL](https://www.postgresql.org/docs/current/runtime-config-connection.html)).
- **Redis + ioredis:** se reutilizan conexiones por proceso para límites distribuidos de solicitudes. Si Redis falla, el acceso falla de forma segura. No se almacenan permisos ni sesiones en una caché que retrase su revocación ([conexiones Redis](https://redis.io/docs/latest/develop/clients/pools-and-muxing/)).
- **Transporte:** timeout de ocho segundos, sin seguir redirecciones ni reintentar escrituras automáticamente; errores de negocio y cookies se conservan. El token interno del navegador se descarta y el gateway añade el suyo.
- **Swagger:** el gateway agrega las especificaciones reales de identidad y académico mediante `/internal/openapi`, protegido por clave interna. Conserva `/api/docs` y `/api/docs-json`; si esos servicios no están disponibles, el JSON responde 503. Solo la documentación se reutiliza durante 60 segundos, nunca datos de usuario.
- **Límites:** base y credenciales SQL compartidas, gestión de usuarios también utilizada por administración académica y compilación común. Separar bases requiere migrar relaciones, auditoría y transacciones; no se simula esa independencia. No se midió capacidad para una ciudad ni se promete disponibilidad total sin pruebas de carga e infraestructura.

Swagger interno de identidad: `http://127.0.0.1:4003/api/docs`; académico: `http://127.0.0.1:4004/api/docs`. Solo se habilitan en desarrollo. Las rutas privadas exigen **clave interna y cookie de sesión**, no una u otra. Para demostraciones de usuarios, iniciar sesión desde el Swagger del gateway autorizado por `SWAGGER_ORIGIN`; no copiar cookies HttpOnly ni publicar la clave interna. Los hostnames `localhost` y `127.0.0.1` no comparten cookies.

### Comunicación, seguridad y límites de esta etapa

- La web conserva `API_URL=http://localhost:4000` y las rutas `/api/v1/courses`, `/api/v1/library` y `/api/v1/analytics`. Swagger público permanece en `http://localhost:4000/api/docs`.
- Los servicios internos exigen la cabecera privada `x-internal-service-token`, incluso en su ruta de disponibilidad. Esa clave se mantiene en el servidor, se oculta en los registros y no se incluye en la web ni en los documentos OpenAPI. Para usar Swagger interno local, el operador debe introducirla manualmente. No hay rutas de login ni administración en los dos servicios nuevos.
- El cliente HTTP aplica un límite de ocho segundos, no sigue redirecciones ni reintenta escrituras automáticamente. Las conexiones remotas requieren HTTPS. Un servicio caído produce `503` en sus operaciones, sin ejecutar silenciosamente la lógica en la API principal.
- `GET /api/v1/health/ready` en el puerto 4000 incluye Redis y los cinco servicios internos (contenido, analítica, identidad, académico y pagos), que comprueban sus dependencias. Devuelve `503` si alguna dependencia no está lista. Esperar a que los seis procesos indiquen que arrancaron antes de usar el sistema.
- PostgreSQL y sus migraciones siguen siendo compartidos: las escrituras académicas pertenecen al núcleo, el contenido público realiza lecturas y analítica registra visitas y lee los indicadores. No se duplican cuentas ni se trasladan datos. Cada proceso utiliza un pool de hasta 10 conexiones; dimensionar PostgreSQL para el conjunto de procesos y réplicas.
- Los servicios se pueden ejecutar y desplegar por separado utilizando el mismo artefacto compilado. Esta entrega comparte código, esquema y credenciales de base de datos; el aislamiento de datos por servicio, usuarios SQL específicos, colas y despliegue distribuido quedan como trabajo posterior.
- Las pruebas unitarias de transporte y autenticación interna simulan HTTP sin abrir servidores. Las pruebas de catálogo importan `RuntimeModule`, `CatalogModule` y `LibraryModule` directamente y conservan el override de `DatabaseService` para su transacción aislada; no dependen de `GatewayModule`. La suite de salud simula los servicios internos. Estas comprobaciones no equivalen a una prueba distribuida completa.

## Instalación en otra computadora

### 1. Requisitos

- Git.
- Node.js **24.21.0**, conforme a `.node-version`.
- Docker Desktop iniciado, con motor de contenedores Linux listo. En Windows, habilitar su integración con WSL 2.
- Internet durante la descarga inicial del repositorio, dependencias e imágenes Docker.
- Puertos locales 3000, 4000, 4001, 4002, 4003, 4004, 5433 y 6379 disponibles.

Los ejemplos usan PowerShell. El sufijo `.cmd` evita el bloqueo de `pnpm.ps1` sin cambiar la política de ejecución. En Linux/macOS usar `pnpm` en lugar de `pnpm.cmd`.

Antes de instalar las dependencias, comprobar las herramientas en la terminal:

```powershell
git --version
node --version
docker compose version
```

`node --version` debe mostrar `v24.21.0`. El archivo `.node-version` documenta la versión, pero no la instala ni cambia automáticamente el Node del equipo. Si aparece Node 26 u otra versión, instalar o seleccionar Node 24.21.0 antes de continuar y abrir una terminal nueva. El proyecto admite Node `>=24.15.0 <25` y fija pnpm `10.34.5`.

```powershell
npm.cmd install --global pnpm@10.34.5
git clone --branch main https://github.com/KevinTapiaAli/E-SAPIENS.git
Set-Location E-SAPIENS
pnpm.cmd install --frozen-lockfile
```

Ejecutar los comandos uno por uno. Si alguno falla, corregirlo antes de continuar. La raíz correcta contiene `package.json` y `pnpm-workspace.yaml`. No clonar encima de otra copia. Si el repositorio es privado, el propietario debe conceder acceso al ingeniero en GitHub.

#### Clonar dentro de una carpeta que ya existe

Si ya se creó una carpeta **vacía**, entrar en ella y usar el punto final para colocar el proyecto directamente allí, sin crear otra carpeta `E-SAPIENS` dentro. Sustituir la ruta del ejemplo por la carpeta elegida; las comillas permiten rutas con espacios:

```powershell
Set-Location "C:\proyectos\E-SAPIENS"
git clone --branch main https://github.com/KevinTapiaAli/E-SAPIENS.git .
pnpm.cmd install --frozen-lockfile
```

Esta es una alternativa al comando de clonación anterior; utilizar solo una. Si la carpeta ya contiene un clon, seguir [Actualizar después de un cambio](#actualizar-después-de-un-cambio). Después de instalar dependencias, continuar con los pasos 2, 3 y 4 de esta sección.

Git descarga el código y el README, pero no las cuentas, la base de datos, `node_modules` ni los archivos `.env` de otra computadora. La instalación, la preparación y la creación de cuentas locales completan el primer arranque.

### 2. Preparar la demostración

Con Docker Desktop abierto:

```powershell
pnpm.cmd setup:demo
```

Este comando crea `.env` y `apps/web/.env.local` desde sus plantillas **solo si faltan**, inicia PostgreSQL/Redis, prepara el esquema, aplica migraciones y añade tres materias, dos fichas bibliográficas y lecturas de demostración. Termina sin iniciar la web. Los datos están identificados como ficticios y no sustituyen registros existentes.

La preparación normal `pnpm.cmd dev` no añade contenido de demostración automáticamente. Para que un clon nuevo muestre materias desde el comienzo, realizar `setup:demo` antes del recorrido académico.

### 3. Crear las cuentas de revisión

En la misma terminal:

```powershell
pnpm.cmd account:create administrador_general
pnpm.cmd account:create docente
pnpm.cmd account:create estudiante
```

Cada comando solicita correo, nombres, apellidos y una contraseña confirmada de **15 a 128 caracteres**, con entrada oculta. El docente también necesita especialidad. Elegir correos distintos y recordar las credenciales creadas. No existen contraseñas predeterminadas ni cuentas de acceso compartidas dentro del código.

Estas cuentas quedan aprobadas. La CLI no asigna automáticamente materias o matrículas. Si una cuenta ya existe, el comando la conserva y rechaza la duplicación. El registro público crea estudiantes pendientes de aprobación administrativa.

### 4. Iniciar

```powershell
pnpm.cmd dev
```

El comando prepara infraestructura y migraciones antes de iniciar Next.js y NestJS. **Mantener esta terminal abierta** y esperar a que Next.js indique que está listo y NestJS muestre `E-SAPIENS API running on http://localhost:4000/api/v1`. Que aparezca el formulario de acceso no significa que la API haya terminado de arrancar.

Esperar también los mensajes `content service ready` y `analytics service ready`. La disponibilidad conjunta se consulta en `/api/v1/health/ready` de la API principal.

| Servicio                            | Dirección                                 |
| ----------------------------------- | ----------------------------------------- |
| Web e inicio                        | http://localhost:3000                     |
| Acceso único de los tres perfiles   | http://localhost:3000/login               |
| Catálogo                            | http://localhost:3000/cursos              |
| Biblioteca                          | http://localhost:3000/biblioteca          |
| Swagger                             | http://localhost:4000/api/docs            |
| Disponibilidad de API, base y Redis | http://localhost:4000/api/v1/health/ready |

Para detener web y API, usar `Ctrl+C`. Para detener los contenedores conservando los datos:

```powershell
docker compose -f docker-compose.dev.yml stop
```

No eliminar los volúmenes de Docker para actualizar. En los siguientes arranques basta con abrir Docker Desktop y ejecutar `pnpm.cmd dev`.

#### Si hay otra copia en la misma computadora

No iniciar dos copias de web/API en los mismos puertos. Para conservar la base local de una instalación anterior, identificar primero su proyecto con `docker compose ls`. Si se llama `e-sapiens`, crear `.env` desde `.env.example` solo si todavía no existe y añadir esta línea al archivo:

```dotenv
COMPOSE_PROJECT_NAME=e-sapiens
```

Usar el nombre real del proyecto existente y mantener `DATABASE_URL` y `REDIS_URL` alineados con esos servicios. El preparador reutiliza ese proyecto Docker; ambas copias comparten sus cuentas y datos, y las migraciones o datos demo se aplican a esa misma base. No es una base independiente. Si se reutilizan cuentas existentes, no volver a crearlas.

## Usar Swagger y OpenAPI

### Swagger de los microservicios

Después de arrancar con `pnpm.cmd dev`, hay seis documentos separados. El principal agrega las operaciones de identidad y académico:

| API                                           | Swagger interactivo            | OpenAPI JSON                        |
| --------------------------------------------- | ------------------------------ | ----------------------------------- |
| Principal: sesiones y operaciones de usuarios | http://localhost:4000/api/docs | http://localhost:4000/api/docs-json |
| Contenido: catálogo y biblioteca              | http://127.0.0.1:4001/api/docs | http://127.0.0.1:4001/api/docs-json |
| Analítica: visitas e indicadores              | http://127.0.0.1:4002/api/docs | http://127.0.0.1:4002/api/docs-json |
| Identidad: cuentas y sesiones                 | http://127.0.0.1:4003/api/docs | http://127.0.0.1:4003/api/docs-json |
| Académico: gestión y aula                     | http://127.0.0.1:4004/api/docs | http://127.0.0.1:4004/api/docs-json |
| Pagos: órdenes, comprobantes y revisión       | http://127.0.0.1:4005/api/docs | http://127.0.0.1:4005/api/docs-json |

Los puertos corresponden a la configuración local predeterminada. Swagger de los cinco servicios internos está habilitado para desarrollo y deshabilitado cuando `NODE_ENV=production`. Consultar su documentación local no requiere una sesión de usuario; ejecutar sus endpoints requiere la clave interna y, en las rutas privadas de identidad y académico, también una sesión autorizada. Las escrituras conservan la comprobación de origen.

1. Abrir `.env` en la raíz y localizar `INTERNAL_SERVICE_TOKEN`. El preparador `pnpm.cmd dev` o `pnpm.cmd setup:demo` genera esta clave si falta.
2. Abrir Swagger de contenido o analítica y pulsar **Authorize**.
3. En `internal-service`, introducir únicamente el valor de esa variable, sin comillas ni prefijo `Bearer`. No utilizar la contraseña de una cuenta. Autorizar cada interfaz por separado; la clave no se conserva al recargar la página.
4. Abrir una operación, pulsar **Try it out**, completar los parámetros y pulsar **Execute**. Las respuestas `401` indican una clave ausente o incorrecta; `503`, dependencias no disponibles.

Los esquemas incluyen búsqueda y paginación del catálogo, fichas y temarios, disponibilidad, período del panel (`7`, `30` o `90` días) y campos de la visita. El ejemplo de visita utiliza `/cursos` y un hash ficticio de 64 caracteres hexadecimales; **ejecutar ese POST escribe datos reales**, por lo que debe usarse únicamente en una base de demostración. Los ejemplos de documentación no crean cuentas ni rellenan indicadores automáticamente. Para disponer del catálogo y biblioteca demo se mantiene `pnpm.cmd setup:demo`.

Código de los servicios: entradas `apps/api/src/content-main.ts` y `apps/api/src/analytics-main.ts`; módulos internos y Swagger en `apps/api/src/services/`; lógica de negocio en `apps/api/src/modules/catalog/`, `library/` y `analytics/`; comunicación desde la API principal en `apps/api/src/infrastructure/services/`.

### Swagger de la API principal

E-SAPIENS incluye documentación interactiva de su API REST, generada por NestJS. Después de iniciar el proyecto con `pnpm.cmd dev` y esperar a que la API esté lista:

| Recurso        | Dirección                           | Uso                                                                       |
| -------------- | ----------------------------------- | ------------------------------------------------------------------------- |
| Swagger UI     | http://localhost:4000/api/docs      | Consultar operaciones, parámetros, cuerpos y respuestas documentadas.     |
| OpenAPI JSON   | http://localhost:4000/api/docs-json | Importar la definición de la API en herramientas compatibles con OpenAPI. |
| Base de la API | http://localhost:4000/api/v1        | Prefijo de las rutas de negocio.                                          |

### Consultar un endpoint público

1. Abrir Swagger y desplegar un grupo, por ejemplo **Catálogo público**, **Biblioteca pública** o **Health**.
2. Seleccionar una operación `GET`, como `/api/v1/courses`, `/api/v1/library` o `/api/v1/health`.
3. Pulsar **Try it out**, completar los parámetros que correspondan y pulsar **Execute**.
4. Revisar la URL solicitada, el código HTTP y el cuerpo de la respuesta. Un catálogo vacío puede indicar que falta ejecutar `setup:demo` o publicar materias.

**Execute envía una petición real a la API local.** Leer la documentación no requiere ejecutar las operaciones. La web y la API deben mantenerse abiertas en la terminal mientras se usan sus servicios.

### Consultar operaciones con sesión

La API principal usa un **JWT de sesión revocable en cookie `HttpOnly`**, con ocho horas de vigencia. Ejecutar el login para autorizar Swagger. Los candados describen los requisitos y la respuesta de `identity/me` confirma la sesión. [Contrato JWT y política de origen](docs/ENTREGA_FINAL.md#seguridad-pruebas-y-ci)

Para la demostración local:

1. La plantilla `.env.example` incluye `SWAGGER_ORIGIN=http://localhost:4000`. En una instalación anterior, añadir esa línea al `.env` de la raíz y reiniciar los backends. Conservar `APP_URL=http://localhost:3000`.
2. Abrir http://localhost:4000/api/docs y desplegar **Identity → POST /api/v1/identity/login**.
3. Pulsar **Try it out**, sustituir el correo de ejemplo por una cuenta aprobada y escribir su contraseña real. **Execute** devuelve `200` y el navegador guarda la cookie; la contraseña no se devuelve en la respuesta.
4. Ejecutar **GET /api/v1/identity/me**: muestra identidad, roles y permisos. Ejecutar después una consulta del perfil, por ejemplo **GET /api/v1/identity/dashboard/{role}**, usando `administrador`, `docente` o `estudiante` según la cuenta.
5. Las operaciones académicas requieren IDs reales: obtenerlos de las consultas antes de escribir. Un ejemplo OpenAPI no crea automáticamente el usuario, curso o matrícula referido.
6. Al terminar, ejecutar **POST /api/v1/identity/logout**. Una nueva consulta a `identity/me` debe responder `401`.

También se puede iniciar sesión desde http://localhost:3000/login y abrir Swagger en el mismo navegador, usando `localhost` en ambas direcciones. Las cookies no se separan por puerto; cerrar sesión desde Swagger cierra esa sesión de la web. Usar una ventana privada por perfil o cerrar sesión antes de cambiar de cuenta.

`SWAGGER_ORIGIN` es un origen adicional **explícito, local y exclusivo de desarrollo**, sin ruta ni barra final y con el mismo protocolo de `APP_URL`. Sin configurarlo, las escrituras desde Swagger continúan rechazadas. En producción se ignora y solo se acepta `APP_URL`. Las solicitudes mantienen la comprobación de origen y `Sec-Fetch-Site`; no se permiten comodines ni se omiten permisos. La documentación principal es consultable sin sesión; las operaciones privadas requieren autenticación. No introducir credenciales en una documentación alojada en un origen ajeno.

Si Swagger no carga, confirmar que la API terminó de arrancar y que se está usando el puerto 4000. Si una lectura privada devuelve `401`, iniciar sesión de nuevo; si devuelve `403`, revisar el rol y los permisos exigidos por la operación.

## Mapa de la API REST

Base local de la API principal: `http://localhost:4000/api/v1`. Swagger es la referencia de parámetros y cuerpos; `packages/contracts/index.d.ts` comparte los tipos de transporte entre web y API.

| Grupo / rutas principales                                                   | Responsabilidad                                                           | Autenticación y acceso                                                                                                   |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `GET /health`, `GET /health/ready`                                          | Estado del proceso y dependencias.                                        | Público; readiness responde `503` si falta una dependencia.                                                              |
| `GET /courses`, `/courses/{slug}`                                           | Catálogo paginado y temario publicado.                                    | Público, delegado al servicio de contenido.                                                                              |
| `GET /library`, `/library/{id}`                                             | Bibliografía pública y secciones.                                         | Público, delegado al servicio de contenido.                                                                              |
| `POST /identity/login`, `/register`, `/logout`                              | Inicio, solicitud de cuenta y cierre de sesión.                           | Origen permitido; login/registro limitados mediante Redis.                                                               |
| `GET /identity/me`, `/dashboard/{role}`, `/pending`                         | Sesión, panel y solicitudes pendientes.                                   | Cookie y permisos según operación.                                                                                       |
| `/identity/accounts/{id}/review`, `/identity/avatar`                        | Revisión de cuentas y fotografía propia.                                  | Administración para revisar; sesión para foto; origen en escrituras.                                                     |
| `POST /identity/password`, `/identity/accounts/{id}/password-reset`         | Cambio de la contraseña propia y restablecimiento administrativo.         | Sesión y origen; restablecer exige `identity.manage` y jerarquía. Ver [Gestión de contraseñas](#gestión-de-contraseñas). |
| `/academic/management/*`, `/academic/assignments`                           | Usuarios, formación docente, materias, módulos, lecciones y asignaciones. | Administración y permisos específicos.                                                                                   |
| `/academic/management/library/*`                                            | Crear, editar, publicar y ocultar fichas de biblioteca.                   | `academic.edit`; origen en escrituras. Ver [Administración de la biblioteca](#administración-de-la-biblioteca).          |
| `/academic/offerings`, `/registration-requests`, `/enrollments/*`           | Oferta, inscripción, revisión, matrícula y autorizaciones.                | Rol y relación con estudiante/materia. Los prefijos abreviados pertenecen a `/academic`.                                 |
| `/academic/classroom/*`, `/academic/teaching/*`                             | Aula, contenido autorizado, materiales, tareas, entregas y calificación.  | Estudiante matriculado/autorizado o docente asignado.                                                                    |
| `/academic/progress/*`, `/academic/agenda`                                  | Seguimiento, informes y agenda personal.                                  | Datos del ámbito autorizado; agenda por usuario.                                                                         |
| `GET /analytics/dashboard`, `POST /analytics/visit`                         | Panel ejecutivo y medición de visitas.                                    | Panel administrativo; visitas con origen y preferencias de privacidad.                                                   |
| Servicios internos: `/courses`, `/library`, `/analytics/*`, `/health/ready` | Operaciones de contenido o analítica en sus respectivos puertos.          | Siempre `x-internal-service-token`, también en lecturas y health.                                                        |

Los errores siguen el formato `{ "error": { "code", "message", "details", "requestId" } }`. `400` indica datos inválidos; `401`, autenticación ausente o inválida; `403`, acceso/origen no permitido; `404`, recurso no encontrado; `409`, conflicto de estado; `429`, exceso de solicitudes; `503`, dependencia no disponible. Las respuestas privadas no se guardan en cachés públicas. No se aplica un fallback que eluda la autorización si falla un servicio.

## Recorrido para revisar el sistema

Usar ventanas privadas o cerrar la sesión antes de cambiar de usuario. No se elige un rol en el formulario: los permisos de la cuenta determinan el portal.

1. **Visitante:** abrir el inicio, consultar las tres materias de demostración, acceder a un temario y buscar fichas en la biblioteca. Si se omite el seed, el catálogo puede estar vacío; solo aparecen cursos publicados.
2. **Administrador:** entrar con la cuenta creada. En **Docentes y asignaciones**, registrar la revisión de formación del docente y guardar. Asignarle una materia, confirmar su idoneidad y escribir el motivo. La revisión de formación es un requisito de la asignación.
3. **Estudiante:** entrar y solicitar esa materia desde **Inscribirme**. La aprobación de la cuenta y la aprobación de la inscripción son procesos distintos.
4. **Docente:** abrir sus solicitudes y aprobar la inscripción. Luego abrir su materia para gestionar materiales y crear una tarea con plazo futuro.
5. **Administrador:** en **Matrículas y acceso**, abrir la matrícula del estudiante y autorizar los módulos correspondientes con fechas vigentes y motivo. Una matrícula activa no sustituye la autorización de los módulos. También puede registrar una matrícula directamente desde esta sección.
6. **Estudiante:** abrir la materia, consultar una lección autorizada, registrar su avance y revisar/entregar la tarea. Los módulos progresivos pueden requerir completar primero las lecciones anteriores.
7. **Docente:** revisar la entrega y registrar calificación/retroalimentación. Consultar el seguimiento de estudiantes.
8. **Cada perfil:** abrir el calendario lateral, desplazarse entre meses y crear un recordatorio futuro. Los avisos de la agenda no son correos ni notificaciones push.
9. **Administrador:** revisar el panel ejecutivo y los informes académicos. Los indicadores reflejan datos locales reales; no se generan visitas ni actividad artificiales para rellenar gráficos.

## Configuración

| Variable             | Valor local de referencia             | Uso                                                                      |
| -------------------- | ------------------------------------- | ------------------------------------------------------------------------ |
| `APP_ENV`            | `local`                               | Restringe las herramientas de preparación y demo.                        |
| `NODE_ENV`           | `development`                         | Modo de ejecución local.                                                 |
| `APP_URL`            | `http://localhost:3000`               | Origen permitido y configuración de cookies.                             |
| `API_URL`            | `http://localhost:4000`               | Dirección de NestJS utilizada por Next.js en el servidor.                |
| `API_PORT`           | `4000`                                | Puerto exclusivo de la API principal. Si se omite, usa `PORT` o `4000`.  |
| `SWAGGER_ORIGIN`     | `http://localhost:4000`               | Autoriza el cliente Swagger local; opcional e ignorado en producción.    |
| `SESSION_JWT_SECRET` | Generada por `pnpm.cmd dev`           | Clave de firma compartida por identidad y académico en el mismo entorno. |
| `DATABASE_URL`       | Plantilla `.env.example`, puerto 5433 | Conexión privada con PostgreSQL.                                         |
| `REDIS_URL`          | `redis://localhost:6379`              | Servicio de límites de acceso.                                           |

Las plantillas incluyen las credenciales **exclusivamente locales** de Docker. Los archivos `.env`, cookies, contraseñas y copias de la base no se versionan. `apps/web/.env.local`, si contiene `API_URL`, debe coincidir con el backend local. Mantener los puertos predeterminados durante la revisión; cambiar puertos exige alinear URLs, procesos y Compose. Abrir la web con el origen configurado, sin alternar `localhost` y `127.0.0.1`.

Si otro proyecto ocupa el puerto 4000, se puede usar, por ejemplo, `API_PORT=4100`, `API_URL=http://localhost:4100` y `SWAGGER_ORIGIN=http://localhost:4100` en `.env`; actualizar también `API_URL` en `apps/web/.env.local`. La web mantiene `APP_URL=http://localhost:3000`. No usar `PORT` para cambiar solo el backend en el arranque conjunto, porque Next.js también utiliza esa variable. En ese caso Swagger principal estará en `http://localhost:4100/api/docs`; los servicios internos conservan sus propios puertos. PostgreSQL y Redis de Compose escuchan únicamente en `127.0.0.1`.

La plantilla contiene la configuración utilizada por esta versión. El pago manual requiere `PAYMENT_INSTRUCTIONS`; dejarlo vacío deshabilita nuevas compras. Correo y almacenamiento externo siguen pendientes. Compartir un enlace de GitHub comparte código, no publica la web en Internet ni sincroniza la base de datos.

## Despliegue de la web y los servicios

La web y el backend son procesos distintos. Compilar o desplegar Next.js no inicia NestJS, PostgreSQL, Redis ni los servicios de contenido y analítica.

| Componente                 | Configuración necesaria                                                                                                                                                                                                      |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web en Vercel (`apps/web`) | `APP_URL` con el origen HTTPS exacto de la web y `API_URL` con la URL del backend accesible desde el servidor. Configurarlas en el entorno correspondiente y volver a desplegar. No usar `localhost` para un backend remoto. |
| API principal              | `NODE_ENV=production`, `APP_URL` igual al origen de la web, conexiones privadas `DATABASE_URL`/`REDIS_URL`, `INTERNAL_SERVICE_TOKEN`, `CONTENT_SERVICE_URL` y `ANALYTICS_SERVICE_URL`. Compilar y ejecutar `start:prod`.     |
| Contenido                  | Mismo artefacto compilado, `DATABASE_URL`, `INTERNAL_SERVICE_TOKEN`, puerto y host privados; ejecutar `start:content`.                                                                                                       |
| Analítica                  | Mismo artefacto compilado, `DATABASE_URL`, `REDIS_URL`, `INTERNAL_SERVICE_TOKEN`, puerto y host privados; ejecutar `start:analytics`.                                                                                        |

Los destinos internos remotos requieren HTTPS; el HTTP predeterminado solo sirve para la máquina local. `SERVICE_BIND_HOST=127.0.0.1` limita la escucha por defecto. Un despliegue en contenedores necesita configurar su red privada y host de escucha; la clave interna nunca se entrega al navegador. No publicar PostgreSQL/Redis ni los puertos internos directamente en Internet.

La falta de `API_URL` o `APP_URL` en Vercel produce un aviso que nombra las variables sin mostrar sus valores. Las rutas protegidas esperan una solicitud real mediante `await connection()` antes de leer la sesión; por ello pueden compilar sin consultar identidad. **Un build correcto no acredita que el backend esté conectado**: se necesitan las variables y los servicios reales para iniciar sesión y consultar datos. En producción las cookies son `Secure`, `HttpOnly`, host-only y `SameSite=Lax`; `SWAGGER_ORIGIN` no concede acceso adicional y Swagger interno permanece deshabilitado.

### Despliegue completo paso a paso: un servidor Linux y un dominio HTTPS

Esta guía describe **un despliegue nuevo**, no ejecutado por esta revisión. Utiliza un VPS dedicado con Node.js 24.21.0, pnpm 10.34.5, PostgreSQL 18, Redis 7.4, Nginx y Certbot con integración Nginx instalados. Se necesita un dominio propio y acceso administrativo al servidor. Sustituir `aula.example.com` por ese dominio. La web, Swagger y las rutas públicas de API compartirán el mismo origen HTTPS; los procesos internos permanecen locales.

1. **Preparar el servidor y DNS.** Crear un usuario de sistema `esapiens`, con directorio `/srv/esapiens` y permiso de lectura/escritura sobre su aplicación. Apuntar el registro DNS del dominio a la IP del VPS. Permitir desde Internet únicamente HTTPS/HTTP y el acceso SSH administrativo; no abrir 3000, 4100, 4001, 4002, 4003, 4004, PostgreSQL ni Redis. Configurar PostgreSQL y Redis para escuchar en loopback, con sus credenciales y copias de seguridad. No usar las contraseñas del Compose de desarrollo en producción.

2. **Subir una versión revisada.** Los cambios locales deben estar primero integrados en GitHub mediante el flujo de PR y Quality Gate. Como usuario `esapiens`, clonar en `/srv/esapiens/app` una rama o versión que ya contenga estos cambios, instalar el lockfile y conservar el commit desplegado:

   ```bash
   git clone --branch main https://github.com/KevinTapiaAli/E-SAPIENS.git /srv/esapiens/app
   cd /srv/esapiens/app
   pnpm install --frozen-lockfile
   git rev-parse HEAD
   ```

   Usar `main` solamente si los cambios ya se integraron allí. Esta documentación no publica ni integra cambios por sí misma. No copiar `node_modules`, `.next` ni `.tmp` desde Windows al servidor Linux.

3. **Configurar los secretos.** Crear `/srv/esapiens/app/.env`, propiedad de `esapiens`, con permisos `600`. Completar estos valores con credenciales nuevas; no subir el archivo a Git. No copiar el `.env.local` de tu computadora al servidor. Los marcadores entre `<...>` deben sustituirse, y las contraseñas dentro de URLs deben codificarse si contienen caracteres especiales.

   ```dotenv
   NODE_ENV=production
   APP_ENV=production
   APP_URL=https://aula.example.com
   API_URL=http://127.0.0.1:4100
   API_PORT=4100
   DATABASE_URL=postgresql://esapiens:<CLAVE_DB>@127.0.0.1:5432/esapiens
   REDIS_URL=redis://:<CLAVE_REDIS>@127.0.0.1:6379
   CONTENT_SERVICE_URL=http://127.0.0.1:4001
   ANALYTICS_SERVICE_URL=http://127.0.0.1:4002
   IDENTITY_SERVICE_URL=http://127.0.0.1:4003
   ACADEMIC_SERVICE_URL=http://127.0.0.1:4004
   CONTENT_SERVICE_PORT=4001
   ANALYTICS_SERVICE_PORT=4002
   IDENTITY_SERVICE_PORT=4003
   ACADEMIC_SERVICE_PORT=4004
   SERVICE_BIND_HOST=127.0.0.1
   INTERNAL_SERVICE_TOKEN=<SECRETO_ALEATORIO_DE_AL_MENOS_32_CARACTERES>
   SESSION_JWT_SECRET=<32_BYTES_ALEATORIOS_EN_HEXADECIMAL>
   ```

   Generar claves distintas para la comunicación interna y para JWT con un gestor de secretos o `openssl rand -hex 32` para cada una. En producción Swagger usa el origen de `APP_URL`. `API_PORT` configura solo el puerto de NestJS.

4. **Preparar la base.** Crear el usuario SQL `esapiens` con contraseña y una base vacía `esapiens` de su propiedad. Desde la raíz del proyecto, importar el esquema inicial **una sola vez** con `psql -h 127.0.0.1 -U esapiens -d esapiens -v ON_ERROR_STOP=1 -f database/migrations/0001_initial_schema.sql`; la herramienta solicita la contraseña. Luego ejecutar `pnpm db:migrate`. En una base existente, hacer una copia de seguridad y aplicar únicamente las migraciones pendientes. `db:init`, `setup:demo` y las semillas están restringidos a entornos locales/de prueba: no desactivar esa protección para publicar.

5. **Crear la primera cuenta y compilar.** En una terminal interactiva, ejecutar `pnpm account:create administrador_general`; la contraseña se solicita con entrada oculta. Crear las demás cuentas necesarias con el flujo autorizado. Ejecutar `pnpm build`. Esto compila Next.js y los seis puntos de entrada NestJS; no los inicia. Una instalación nueva no contiene las cuentas ni los datos de tu computadora.

6. **Mantener los backends activos con systemd.** Como administrador del servidor, guardar esta unidad en `/etc/systemd/system/esapiens@.service`. El ejemplo supone Node en `/usr/bin/node`; sustituir esa ruta por la instalación real de Node 24 si es distinta.

   ```ini
   [Unit]
   Description=E-SAPIENS backend %i
   After=network.target

   [Service]
   User=esapiens
   WorkingDirectory=/srv/esapiens/app/apps/api
   EnvironmentFile=/srv/esapiens/app/.env
   ExecStart=/usr/bin/node dist/%i.js
   Restart=on-failure
   RestartSec=5
   UMask=0077

   [Install]
   WantedBy=multi-user.target
   ```

   Activar las seis instancias: `sudo systemctl daemon-reload` y `sudo systemctl enable --now esapiens@content-main esapiens@analytics-main esapiens@identity-main esapiens@academic-main esapiens@payments-main esapiens@main`. Los nombres corresponden a los seis archivos compilados. No ejecutar simultáneamente `start:services`, porque duplicaría esos procesos.

7. **Mantener la web activa.** Crear `/etc/systemd/system/esapiens-web.service` con la misma estructura, cambiando `Description` a `E-SAPIENS web`, `WorkingDirectory` a `/srv/esapiens/app/apps/web` y `ExecStart` a `/usr/bin/node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3000`. Conservar `User`, `EnvironmentFile`, reinicio y sección `Install`. Ejecutar `sudo systemctl daemon-reload` y `sudo systemctl enable --now esapiens-web`.

8. **Publicar por el mismo dominio.** En el servidor dedicado, crear y habilitar este sitio Nginx. Los `proxy_pass` no llevan una ruta final: deben conservar `/api/v1/...` y `/api/docs...`. No reemplazar la cabecera `Origin` ni agregar excepciones CORS para hacer funcionar Swagger.

   ```nginx
   server {
       listen 80;
       server_name aula.example.com;
       client_max_body_size 1m;
       proxy_http_version 1.1;
       proxy_set_header Host $host;
       proxy_set_header X-Forwarded-Proto $scheme;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_buffering off;

       location ^~ /api/v1/ {
           proxy_pass http://127.0.0.1:4100;
       }
       location ^~ /api/docs {
           proxy_pass http://127.0.0.1:4100;
       }
       location / {
           proxy_pass http://127.0.0.1:3000;
       }
   }
   ```

   Comprobar la configuración con `sudo nginx -t` y recargar Nginx. Emitir el certificado con `sudo certbot --nginx -d aula.example.com --redirect`, usando el dominio real y su DNS ya propagado. Certbot configura HTTPS y la redirección desde HTTP; mantener habilitada su renovación automática. No iniciar sesión hasta tener HTTPS válido. El proxy inverso y la conservación de rutas siguen las guías oficiales de [Next.js self-hosting](https://nextjs.org/docs/app/guides/self-hosting) y [Nginx proxy_pass](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_pass).

9. **Entrar a Swagger con seguridad.** Abrir `https://aula.example.com/api/docs`. Ejecutar el login con una cuenta aprobada y comprobar `identity/me`, igual que en local. Ahora el origen coincide con `APP_URL` y la cookie es `Secure` y `HttpOnly`. También se comparte la sesión iniciada desde `https://aula.example.com/login`. La documentación principal es pública; las operaciones privadas exigen sesión y permisos. Las interfaces Swagger de contenido/analítica no se publican en producción y sus endpoints siguen exigiendo la clave interna. No habilitar sus interfaces de desarrollo en Internet para la exposición.

10. **Comprobar y mantener el despliegue.** Al publicarlo, revisar `https://aula.example.com/api/v1/health/ready`, el catálogo, un login y una operación autorizada por perfil. Revisar `systemctl status` y los registros de las unidades si algo falla; nunca divulgar cookies ni claves. Programar respaldos de PostgreSQL, renovación TLS y `analytics:prune` según la política de retención. En actualizaciones: guardar backup, descargar el commit revisado, instalar dependencias, aplicar migraciones, compilar y reiniciar las cuatro unidades. Estos pasos de comprobación se indican para el operador; no se ejecutaron durante la edición de esta guía.

### Si publicas únicamente el frontend en Vercel

Importar el repositorio y seleccionar `apps/web` como directorio raíz, con acceso al workspace compartido, Node 24 y las variables de servidor `APP_URL=https://tu-dominio-web` y `API_URL=https://tu-api`. Configurarlas en el entorno correspondiente y desplegar la versión revisada; no usar prefijos `NEXT_PUBLIC_` para secretos. La configuración de proyectos por directorio está descrita en la [guía oficial de monorepos de Vercel](https://vercel.com/docs/monorepos).

El backend, PostgreSQL, Redis y los cinco servicios internos deben desplegarse por separado: importar solamente `apps/web` no los publica. Para la API principal, `APP_URL` debe coincidir con la web de Vercel. Si Swagger se abre desde otro dominio, su login y escrituras serán rechazados por la protección de origen; las cookies host-only tampoco se comparten entre dominios. Para ofrecer Swagger interactivo autenticado en esa variante se necesita configurar un proxy del mismo origen para `/api/docs...` y `/api/v1/...`, que conserve las cabeceras y cookies. **Esta variante de frontend aislado requiere su propio proxy. El despliegue conjunto de `vercel.json` sí incluye el gateway y los cinco servicios internos; consultar Infraestructura de producción.** No resolverlo desactivando verificaciones ni cambiando `APP_URL` al dominio de Swagger. La receta completa del servidor anterior evita esa diferencia de origen.

## Comandos disponibles

Todos se ejecutan desde la raíz con `pnpm.cmd <comando>`.

| Comando                              | Propósito                                                                                                      |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `dev` / `dev:local`                  | Preparar infraestructura y migraciones e iniciar web/API.                                                      |
| `dev:apps`                           | Iniciar solo web/API cuando la infraestructura ya está preparada.                                              |
| `setup:demo`                         | Preparar una instalación local con materias, biblioteca y lecturas ficticias.                                  |
| `demo:seed`                          | Preparar las 20 cuentas y cinco materias completas en la base demo aislada; guardar credenciales fuera de Git. |
| `demo:start`                         | Ejecutar la web y los seis backend compilados con el supervisor local.                                         |
| `infra:up`                           | Iniciar PostgreSQL y Redis y esperar su disponibilidad.                                                        |
| `db:prepare`                         | Crear el esquema si falta y aplicar migraciones pendientes.                                                    |
| `db:migrate`                         | Aplicar solo migraciones incrementales y verificar sus checksums.                                              |
| `db:check`                           | Consultar información del esquema local.                                                                       |
| `db:init`                            | Instalar el esquema inicial únicamente en una base sin esquema `lms`.                                          |
| `db:seed:demo` / `db:seed:classroom` | Cargar catálogo ficticio / completar sus lecturas vacías.                                                      |
| `db:seed:deployed-demo`              | Cargar la demo ficticia `[DEMO]` en producción. Ver [PRODUCCION_ASISTENCIA.md](docs/PRODUCCION_ASISTENCIA.md). |
| `account:create <perfil>`            | Crear una cuenta aprobada mediante terminal interactiva.                                                       |
| `analytics:prune`                    | Limpiar medición y atribución antigua en lotes acotados.                                                       |
| `format:check`, `lint`, `typecheck`  | Comprobar formato, reglas y tipos.                                                                             |
| `test`, `test:e2e`                   | Ejecutar pruebas automáticas.                                                                                  |
| `build`                              | Compilar las aplicaciones. No inicia los servidores.                                                           |

## Actualizar después de un cambio

### En la computadora que recibe los cambios

Detener web/API con `Ctrl+C`. Desde la raíz, comprobar `git status`; guardar cualquier trabajo propio antes de actualizar. Con el árbol limpio:

```powershell
git switch develop
git pull --ff-only origin develop
pnpm.cmd install --frozen-lockfile
pnpm.cmd dev
```

`dev` aplica las migraciones pendientes y conserva los datos. No repetir `db:init`, borrar volúmenes ni reemplazar `.env`. Si es un clon nuevo para la demostración, seguir primero la instalación completa y crear sus cuentas locales.

### Al desarrollar una modificación

```powershell
git switch develop
git pull --ff-only origin develop
git switch -c feat/nombre-del-cambio
```

Modificar el dominio correspondiente, mantener contratos y autorización en la API y crear una migración nueva si cambia el esquema. Conservar las migraciones ya aplicadas. Actualizar este README si cambian requisitos o funcionamiento.

Guardar los archivos pertinentes en un commit y subir la rama:

```powershell
git add <archivos-del-cambio>
git commit -m "feat: describir el cambio"
git push -u origin feat/nombre-del-cambio
```

Abrir un pull request hacia `main` con descripción del comportamiento, migraciones y validación. GitHub exige `Quality Gate` para integrar; no forzar la subida ni desactivar la protección. Cuando el PR esté integrado, las demás computadoras reciben el cambio con el procedimiento anterior. El historial de Git permite recuperar versiones anteriores sin conservar reportes duplicados en el árbol del proyecto.

### Ejemplo: subir una mejora del README a GitHub

Desde una copia sin cambios pendientes, preparar una rama antes de editar:

```powershell
git switch develop
git pull --ff-only origin develop
git switch -c docs/mejorar-readme
```

Añadir la documentación, guardar `README.md` y subir únicamente ese archivo:

```powershell
git diff -- README.md
git add README.md
git commit -m "docs: ampliar instalacion y uso de Swagger"
git push -u origin docs/mejorar-readme
```

En GitHub, abrir **Compare & pull request**, seleccionar `develop` como rama de destino e integrar cuando se cumplan las comprobaciones y revisiones requeridas. El README de `develop` mostrará entonces los cambios. El README de la portada del repositorio corresponde a su rama predeterminada; si esa rama es `main`, la actualización llegará allí cuando se integre `develop` en `main` mediante el flujo del proyecto.

Un `push` actualiza el código y la documentación en GitHub. Para recibirlo en otra computadora se necesita `git pull --ff-only origin develop` y los pasos de actualización anteriores. Publicar la aplicación en una dirección de Internet requiere además un despliegue; subir el README no inicia ni publica la web local.

## Base de datos y seguridad

- El esquema inicial y las migraciones incrementales son la fuente de verdad. Se registran checksums y se utilizan bloqueos para evitar aplicar migraciones simultáneamente.
- El seed es opcional, acotado a local/test y repetible. No borra cursos ni modifica contraseñas existentes. PostgreSQL persiste en el volumen de Compose.
- La API usa consultas parametrizadas, transacciones y validación de DTO. Los cambios sensibles conservan responsable y motivo cuando corresponde.
- La autorización combina rol, permiso, estado de la cuenta y relación con el recurso: asignación docente, matrícula, vigencia y módulos autorizados. Ocultar enlaces no concede ni revoca acceso.
- Las contraseñas nuevas usan Argon2id; los hashes bcrypt existentes se actualizan al iniciar sesión correctamente. No se guardan contraseñas en texto plano.
- Las sesiones JWT tienen ocho horas de vigencia y se pueden revocar. PostgreSQL guarda el digest y cada solicitud vuelve a comprobar cuenta, roles y permisos. Las cookies son `HttpOnly`, `SameSite=Lax` y `Secure` con HTTPS.
- Se comprueban el origen de las operaciones, el tamaño y formato del cuerpo, y los límites de autenticación en Redis. Si Redis falla, no se omite esa protección.
- Los registros ocultan cookies y credenciales. La referencia `X-Request-Id` ayuda a investigar incidentes de acceso sin compartir una contraseña.
- No publicar vulnerabilidades, claves, contraseñas ni datos personales en issues públicas. Comunicar incidentes privadamente al responsable del repositorio.

Para producción se necesita HTTPS, secretos propios, base y Redis privados, backups con restauración comprobada, supervisión y un despliegue separado del entorno de demostración. No exponer los contenedores de desarrollo como infraestructura pública. Las características de producción pendientes se enumeran al final.

## Gestión de contraseñas

Cada persona cambia su contraseña desde **Mi cuenta → Seguridad**. Si la olvida, la administración la restablece: el servidor genera una contraseña temporal, la muestra una sola vez y obliga a cambiarla al entrar. No hay recuperación por correo electrónico.

### Migración 0015

`database/migrations/0015_gestion_contrasenas.sql` se aplica con `pnpm db:migrate`, como las anteriores (checksum en `lms.schema_migrations`, una sola transacción). No modifica migraciones existentes ni borra datos.

| Cambio                                                                | Uso                                                                                                                     |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `lms.usuarios.debe_cambiar_contrasena boolean NOT NULL DEFAULT false` | `true` después de un restablecimiento; se expone como `mustChangePassword` en la sesión.                                |
| `lms.usuarios.contrasena_actualizada_en timestamptz`                  | Último cambio o restablecimiento. `NULL` en las cuentas que no cambiaron su contraseña desde la migración.              |
| `lms.restablecimientos_contrasena`                                    | Quién restableció a quién, el motivo (3–300 caracteres) y la fecha. Append-only y auditada; nunca guarda la contraseña. |

La auditoría genérica (`lms.auditar`) solo guarda los nombres de los campos modificados y ya omitía `password_hash` y `token_hash`, por lo que no requirió cambios.

### Endpoints

| Endpoint                                             | Acceso                                                                                    | Respuestas                                                                                                                                                                                                                                                         |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `POST /api/v1/identity/password`                     | Sesión válida y origen de la aplicación. Body: `currentPassword`, `newPassword` (15–128). | `204`: cambiada; se revocan las demás sesiones y se conserva la actual. `400`: `VALIDATION_ERROR`, `PASSWORD_UNCHANGED` o `CURRENT_PASSWORD_INVALID`. `409`: `PASSWORD_CHANGED`. `429`: `AUTH_RATE_LIMITED` con `Retry-After` (10 intentos cada 900 s por cuenta). |
| `POST /api/v1/identity/accounts/{id}/password-reset` | `identity.manage`, origen y la jerarquía del cambio de estado. Body: `reason` (3–300).    | `200`: `{ "temporaryPassword" }` una sola vez, con `Cache-Control: no-store`. `403`: `INSUFFICIENT_PERMISSION`, `ACCOUNT_PROTECTED` u `OWN_PASSWORD_RESET_FORBIDDEN`. `404`: `ACCOUNT_NOT_FOUND`. `409`: `ACCOUNT_NOT_APPROVED`.                                   |
| `GET /api/v1/identity/me`                            | Sesión válida.                                                                            | Incluye `mustChangePassword`.                                                                                                                                                                                                                                      |

Mientras `mustChangePassword` sea `true`, cualquier ruta protegida responde `403 PASSWORD_CHANGE_REQUIRED`, salvo `GET /identity/me`, `POST /identity/password` y `POST /identity/logout`. La regla vive en `IdentityService.authenticate()` (`apps/api/src/modules/identity/identity.service.ts`), por donde pasa toda ruta que valida la sesión en los servicios de identidad, académico y pagos; el gateway la aplica también en `RemoteIdentityService` para analítica y el Centro de Datos. En la web, `portalSession()` redirige a `/cambiar-contrasena`. Las rutas públicas (catálogo, biblioteca, login y registro) no usan la sesión y siguen disponibles. Los errores se devuelven en `application/problem+json`.

### Cómo restablecer la contraseña de un usuario

1. Confirmar la identidad de la persona por un medio institucional (en persona o por un canal oficial). No restablecer una cuenta por un pedido sin verificar.
2. Entrar con una cuenta de administración que tenga `identity.manage`: director académico para estudiantes y docentes; administrador general también para directores académicos. Nadie puede restablecer al administrador general ni su propia cuenta; en ese caso, usar **Mi cuenta → Seguridad**.
3. Abrir **Portal de administración → Usuarios**, buscar a la persona y pulsar **Restablecer contraseña** en la columna **Acciones**. El botón solo aparece si la jerarquía lo permite y la cuenta está aprobada.
4. Escribir el motivo (3 a 300 caracteres) y pulsar **Confirmar restablecimiento**.
5. Copiar la contraseña temporal con **Copiar contraseña** y entregarla por un canal seguro (en persona o por un mensaje privado institucional). No se volverá a mostrar: al cerrar el diálogo se borra de la pantalla. Si se pierde, repetir el restablecimiento.
6. Indicar a la persona que inicie sesión con la contraseña temporal: la web la llevará a **Cambia tu contraseña para continuar** y no podrá usar el portal hasta elegir una nueva. Todas sus sesiones anteriores ya quedaron cerradas.

Por API, con una sesión de administración: `POST /api/v1/identity/accounts/{id}/password-reset` con `{ "reason": "..." }` y la cabecera `Origin` de la aplicación. No pegar la contraseña temporal en tickets, chats públicos ni registros. Para consultar quién restableció una cuenta: `SELECT responsable_id, motivo, creado_en FROM lms.restablecimientos_contrasena WHERE usuario_id = '<id>' ORDER BY creado_en DESC;`.

## Administración de la biblioteca

El director académico y el administrador general (permiso `academic.edit`) crean, editan, publican y ocultan fichas desde **Portal de administración → Biblioteca** (`/portal/administrador/gestion-biblioteca`). No requiere migraciones: usa `lms.biblioteca_items`, `lms.autores`, `lms.biblioteca_autores`, `lms.biblioteca_secciones` y `lms.modulo_biblioteca` con sus restricciones actuales. No se suben archivos; la ficha describe la obra.

### Endpoints

Módulo `library-management` del servicio académico (`apps/api/src/modules/library-management/`), publicado por el gateway en `/api/v1/academic/management/library`. Todas las rutas exigen sesión y `academic.edit` (docente y estudiante reciben `403 INSUFFICIENT_PERMISSION`) y responden con `Cache-Control: no-store`. Las escrituras exigen además el origen de la aplicación y comparten el límite académico de 30 operaciones por minuto (`429` con `Retry-After`).

| Endpoint                      | Uso                                                                                                                                             | Respuestas                                                                        |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `GET /`                       | Lista paginada, también con las ocultas. `q` busca en título y descripción; `state`: `todas`, `publicadas` u `ocultas`; `cursor`; `limit` 1–24. | `200` `{ items, nextCursor }`.                                                    |
| `GET /modules`                | Materias con sus módulos para elegir la bibliografía.                                                                                           | `200`.                                                                            |
| `GET /{id}`                   | Ficha completa: datos, autores, capítulos y módulos con su cita.                                                                                | `200`; `404 LIBRARY_ITEM_NOT_FOUND`.                                              |
| `POST /`                      | Crea la ficha.                                                                                                                                  | `201` `{ message, itemId }`; `400 VALIDATION_ERROR`; `404 MODULE_NOT_FOUND`.      |
| `PATCH /{id}`                 | Recibe la ficha completa y reemplaza autores, capítulos y módulos en una transacción (`SELECT … FOR UPDATE`).                                   | `200`; `400 VALIDATION_ERROR`; `404 LIBRARY_ITEM_NOT_FOUND` o `MODULE_NOT_FOUND`. |
| `POST /{id}/publish`, `/hide` | Cambia `publicado`. Body opcional `{ "reason" }` (5–500), que solo queda en el registro del servicio. Ocultar nunca borra filas.                | `200` `{ message, published }`; `404 LIBRARY_ITEM_NOT_FOUND`.                     |

Cuerpo de `POST` y `PATCH`: `title` (3–200), `type` (`libro`, `articulo`, `guia`, `video`), `description` (10–2000), `publisher` (≤200, opcional), `year` (1000–3000, opcional), `isbn` (ISBN-10/13 con guiones, opcional), `authors` (0–10 nombres de 2–200 caracteres, en orden; se reutiliza el autor existente aunque cambien mayúsculas o espacios), `chapters` (0–100: `title` 1–200, `pageStart` ≥1 y `pageEnd` ≥ `pageStart`, opcionales), `modules` (0–20 sin repetir: `moduleId`, `citation` 3–500, `required`) y `published`. Cada escritura fija `app.actor_id` y registra en `lms.auditoria` (`tabla = 'biblioteca_items'`) los campos y relaciones modificados. `GET /library` sigue mostrando solo fichas con `publicado` y `ficha_publica`; las guardadas por estudiantes (`lms.biblioteca_guardados`) no se tocan y reaparecen al volver a publicar.

### Cómo agregar una obra a la biblioteca

1. Entrar con una cuenta de director académico o administrador general y abrir **Biblioteca** en el menú, junto a **Materias y temarios**.
2. Pulsar **Nueva ficha** y completar los datos de la obra: título, tipo, descripción y, si se conocen, editorial, año e ISBN.
3. Agregar los autores en el orden de la obra y los capítulos del índice; los botones ↑ y ↓ cambian el orden.
4. En **Usar como bibliografía**, elegir la materia y el módulo, escribir la cita y marcar **Lectura obligatoria** si corresponde.
5. Marcar **Publicar en la biblioteca** para que aparezca de inmediato en `/biblioteca`, o dejarla sin marcar para revisarla antes. Pulsar **Crear ficha**.
6. Para retirarla, pulsar **Ocultar** en la lista o en la ficha y confirmar. La ficha deja de verse en la biblioteca pública y en **Mi biblioteca**, pero no se borra: **Publicar** la devuelve.

**Alternativa de emergencia (solo si el portal no está disponible).** Ejecutar en una transacción con una cuenta de base de datos autorizada, sin copiar credenciales al repositorio, y luego revisar la ficha en el portal. Las relaciones (autores, capítulos y módulos) se agregan mejor desde el portal al editarla.

```sql
BEGIN;
SELECT set_config('app.actor_id', '<uuid de la cuenta responsable>', true);
INSERT INTO lms.biblioteca_items (titulo, tipo, descripcion, editorial, anio, isbn, publicado)
VALUES ('<título>', 'libro', '<descripción de 10 a 2000 caracteres>', NULL, NULL, NULL, false)
RETURNING id;
COMMIT;
-- Ocultar sin borrar: UPDATE lms.biblioteca_items SET publicado = false, updated_at = now() WHERE id = '<id>';
```

## Cómo explicar la relación entre estudiantes, docentes y pagos

### Modelo académico que funciona en la aplicación

> Una persona se almacena una sola vez en `usuarios`. Sus roles determinan si actúa como estudiante, docente o administrador. Un estudiante se relaciona con una materia mediante `inscripciones`; un docente, mediante `curso_docentes`. Por eso no existe una única relación directa estudiante-docente: se encuentran a través de la materia. Estar inscrito no basta para leer todas las lecciones; también se necesita acceso vigente al módulo.

```mermaid
erDiagram
    usuarios ||--o{ usuario_roles : tiene
    roles ||--o{ usuario_roles : asigna
    usuarios ||--o{ curso_docentes : imparte
    cursos ||--o{ curso_docentes : recibe_docentes
    usuarios ||--o{ inscripciones : estudiante
    cursos ||--o{ inscripciones : recibe_estudiantes
    cursos ||--o{ modulos : organiza
    modulos ||--o{ lecciones : contiene
    inscripciones ||--o{ accesos_modulo : habilita
    modulos ||--o{ accesos_modulo : autoriza
    inscripciones ||--o{ progreso_lecciones : registra
    lecciones ||--o{ progreso_lecciones : mide
    cursos ||--o{ tareas : propone
    tareas ||--o{ entregas_tarea : recibe
    inscripciones ||--o{ entregas_tarea : realiza
```

`||` representa uno y `o{` cero o muchos. Es un resumen del modelo, no el diagrama de todas las tablas. Las relaciones muchos-a-muchos se resuelven con tablas intermedias: `usuario_roles`, `curso_docentes` e `inscripciones`. Una **PK** identifica una fila; una **FK** obliga a referenciar una fila existente. Las FK compuestas de curso/módulo/inscripción impiden mezclar recursos de materias distintas. Los índices únicos evitan duplicar una matrícula estudiante-materia. Las transacciones guardan una operación completa o revierten sus cambios.

**Ejemplo para exponer:** Administración revisa al docente y le asigna Ciencias Naturales. El estudiante solicita inscripción; el docente autorizado la revisa. Administración concede acceso a los módulos con fechas y motivo. El estudiante lee una lección y entrega una tarea; el docente asignado revisa y califica. Se registran la matrícula, los accesos, el progreso y las entregas; los permisos se vuelven a comprobar en cada acción.

### Cómo se relacionan los pagos: revisión manual y acceso

```mermaid
erDiagram
    usuarios ||--o{ ordenes : compra
    ordenes ||--o{ orden_detalles : incluye
    planes_acceso ||--o{ orden_detalles : referencia
    orden_detalles ||--o{ orden_detalle_modulos : fija_modulos
    ordenes ||--o{ pagos : registra_intentos
    proveedores_pago ||--o{ pagos : procesa
    pagos ||--o{ comprobantes_pago : respalda
    orden_detalle_modulos o|--o| accesos_modulo : origen_de_compra
```

La orden pertenece a un usuario; sus detalles guardan precio y duración, y sus módulos comprados quedan identificados. Un pago referencia la orden y un proveedor. **El estudiante se relaciona con el pago a través de `usuarios → ordenes → pagos`**, no mediante una columna de pago en la tabla de docentes. El docente se relaciona con el estudiante por la materia, no por un cobro al docente; no hay liquidación de honorarios implementada.

El esquema incluye `validar_pago_confirmado()` y `activar_compra()`: comprueban importe, moneda, vigencia y responsable; la confirmación registra la inscripción y los accesos dentro de la misma transacción. El módulo `commerce` conecta estas reglas con las pantallas de planes, órdenes, referencias y revisión administrativa. **Registrar una referencia no confirma el ingreso bancario**: el administrador debe cotejarlo fuera del sistema. No existe todavía una pasarela automática, verificación bancaria por API ni webhooks. Las autorizaciones académicas de cortesía siguen siendo un flujo separado y no simulan pagos.

| Qué mostrar en el código              | Referencia                                                                                                                                                                                                                      |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Usuarios y roles                      | [0001_initial_schema.sql](database/migrations/0001_initial_schema.sql#L46), líneas 46 y 62.                                                                                                                                     |
| Docente-materia                       | Mismo archivo, línea 158: `curso_docentes`.                                                                                                                                                                                     |
| Materias, módulos y lecciones         | Mismo archivo, líneas 192 y 202: `modulos` y `lecciones`, con FK a la materia.                                                                                                                                                  |
| Estudiante-materia y acceso           | Mismo archivo, líneas 456 y 466: `inscripciones` y `accesos_modulo`.                                                                                                                                                            |
| Entregas y calificación               | Mismo archivo, línea 599: `entregas_tarea`; ampliaciones docentes en `0006_teaching_workspace.sql`.                                                                                                                             |
| Órdenes y pagos                       | Mismo archivo, líneas 370 y 420: `ordenes` y `pagos`.                                                                                                                                                                           |
| Reglas SQL de pago/compra             | Mismo archivo, líneas 993 y 1008: validación y activación.                                                                                                                                                                      |
| Solicitudes y autorizaciones actuales | [0004_enrollment_classroom.sql](database/migrations/0004_enrollment_classroom.sql#L12), líneas 12 y 27.                                                                                                                         |
| Conexión y transacciones desde NestJS | El pool `pg` gestiona las transacciones. TypeORM lee el catálogo público. [Conexiones](apps/api/src/infrastructure/database/database.service.ts#L6) · [Entidades de catálogo](apps/api/src/modules/catalog/catalog.entities.ts) |

**Cómo mostrarlo sin modificar datos:** abrir estos archivos SQL y el diagrama del README. Si utilizas pgAdmin en tu propia demostración, conectar con tu PostgreSQL local, expandir el esquema `lms` y mostrar las claves de `inscripciones`, `curso_docentes` y `accesos_modulo`. No es necesario ejecutar pagos, editar tablas o mostrar credenciales. El esquema inicial y todas las migraciones posteriores, no solo el primer archivo, determinan el modelo vigente.

## Indicadores ejecutivos

El administrador puede consultar visitantes únicos estimados, materias consultadas, conversiones a solicitudes de cuenta e inscripción, estudiantes activos semanalmente e inactivos, solicitudes pendientes y prioridades académicas.

- Tráfico: períodos de 7, 30 o 90 **días UTC completos**. Las visitas de hoy aparecen en el siguiente período cerrado; no se reconstruye tráfico anterior a la activación.
- Visitantes: aproximación por identificador propio del navegador. Cambiar de dispositivo o borrar cookies puede contar otra visita; no equivale a personas identificadas.
- Conversión: visitantes de la cohorte con solicitud atribuida respecto de los visitantes elegibles del período. No todas las cuentas existentes proceden del catálogo medido.
- Actividad semanal: acciones académicas registradas; iniciar sesión por sí solo no equivale a estudiar. La inactividad se basa en ausencia de actividad académica durante al menos 14 días considerando la matrícula.
- La medición respeta exclusión voluntaria y señales DNT/GPC. No envía estos eventos a un proveedor externo.
- `analytics:prune` elimina datos de medición y atribución anteriores a 190 días en lotes de hasta 10 000 por tabla. En un despliegue debe programarse y atender posibles lotes acumulados; no existe un cron automático dentro de la aplicación.

## Centro de Datos administrativo

El [informe de entrega y validación](docs/centro-datos-validacion.md) detalla los archivos, las comprobaciones realizadas y sus límites.

El menú administrativo incorpora **Centro de Datos**, en `/portal/administrador/datos`. Conserva el Panel ejecutivo y el Análisis académico existentes. Usa los contratos compartidos, la consulta de progreso académico y la definición de actividad del panel; amplía el servicio de analítica de la arquitectura actual, sin otra base de datos ni nuevos procesos.

### Vistas disponibles

- **Resumen general:** cuentas registradas y aprobadas, estudiantes y docentes aprobados, estados de cursos, matrículas activas, solicitudes pendientes, avance, inactividad, entregas pendientes y prioridades administrativas.
- **Estudiantes:** una fila por matrícula, estudiantes únicos, distribución y avance por materia, cobertura, solicitudes por estado, entregas y calificaciones. El expediente utiliza la ruta de seguimiento existente y comprueba nuevamente la autorización.
- **Cursos:** estados, estudiantes únicos, matrículas, avance, lecciones publicadas y completadas, tareas, entregas y docentes habilitados. Incluye comparación por barras y tabla ordenable.
- **Docentes:** cuentas aprobadas, materias asignadas con enlaces, pendientes en esas materias, calificaciones efectuadas, retroalimentaciones y sesiones iniciadas registradas. No se deducen horas, productividad ni desempeño.
- **Actividad web:** visitantes únicos estimados, consultas de cursos, solicitudes atribuidas, conversiones con sus denominadores y evolución diaria. Se reutilizan `web_visits_daily`, `web_analytics_config` y las atribuciones opcionales existentes.
- **Reportes y exportaciones:** consultas de estudiantes, cursos, docentes, solicitudes y tráfico diario, con CSV protegido para Excel.

Las preferencias visuales, el tema claro/oscuro y la navegación móvil son los del portal. Los gráficos incluyen leyendas y valores textuales; la serie temporal ofrece una tabla accesible. Los estados de carga, error de filtros, ausencia de registros, sesión no autorizada y servicio no disponible están diferenciados.

### Acceso y comunicación

La API principal exige una sesión de cuenta aprobada, rol `administrador` o `administrador_general` y **ambos** permisos `dashboard.admin` y `academic.read`, tanto para consultar como para exportar. El servicio interno exige `InternalServiceGuard`; su token no se entrega al navegador. Las respuestas privadas y el proxy CSV utilizan `Cache-Control: private, no-store`.

| Endpoint público, prefijo `/api/v1`     | Función                                                        |
| --------------------------------------- | -------------------------------------------------------------- |
| `GET /analytics/data-center`            | Indicadores, recomendaciones, columnas y página de resultados. |
| `GET /analytics/data-center/export.csv` | Descarga CSV con los mismos filtros y orden.                   |

La API principal delega en `GET /api/v1/analytics/data-center` y `GET /api/v1/analytics/data-center/export` del servicio interno de analítica. Este último devuelve un sobre privado con el CSV y sus límites; solo el archivo llega al navegador mediante `/api/analytics/data-center/export`. Swagger documenta los DTO, las respuestas y los requisitos de acceso en los procesos correspondientes. Un servicio caído produce `503`, sin ejecutar consultas alternativas en el núcleo.

### Filtros y límites

| Parámetro            | Valores / alcance                                                                                                            |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `days`               | `7`, `30` o `90`; por defecto `30`. Ventanas de días UTC completos, fin exclusivo, y comparación anterior de igual duración. |
| `courseId`           | UUID de materia; omitido incluye todas.                                                                                      |
| `state`              | `todos`, `activa`, `suspendida`, `abandonada`, `cancelada`; estado de matrícula ya registrado.                               |
| `stage`              | `todos`, `sin_iniciar`, `en_curso`, `completado`, `sin_contenido`, `sin_actividad`, `sin_cobertura`.                         |
| `courseState`        | `todos`, `publicado`, `borrador`, `revision`, `archivado`.                                                                   |
| `requestState`       | `todos`, `pendiente`, `aprobada`, `rechazada`.                                                                               |
| `indicator`          | `students`, `courses`, `teachers`, `requests`, `traffic`.                                                                    |
| `page` / `pageSize`  | Página `1..10000`; tamaño `1..100` (predeterminados: `1`, `20`).                                                             |
| `sort` / `direction` | `name`, `progress`, `students`, `pending`, `activity`; `asc` o `desc`, con desempate por ID.                                 |

Los parámetros desconocidos, repetidos o inválidos se rechazan. Los filtros se aplican antes de agregar y paginar; el total se conserva incluso cuando una página queda vacía. La interfaz restablece la página al aplicar filtros. Los estados de matrícula, avance y curso delimitan las consultas académicas; las solicitudes intersectan ese ámbito cuando se selecciona un estado o nivel académico. El tráfico utiliza período y materia: no se atribuye un estado académico a un navegador. Los totales de cuentas aprobadas permanecen institucionales.

El período afecta actividad, entregas, calificaciones, solicitudes listadas y tráfico. Cuentas, contenidos, matrículas y pendientes representan el **estado actual**; no se reconstruyen estados históricos. Los gráficos de materias identifican si representan la página actual o las primeras diez materias del ámbito completo. El selector incluye hasta 500 materias e informa cuando alcanza ese límite. La consulta API admite cualquier UUID válido autorizado.

La exportación incluye las primeras **5000 filas de todas las páginas**, respetando filtros y orden. Las cabeceras `X-Export-Rows`, `X-Export-Total` y `X-Export-Truncated` informan su alcance; la interfaz avisa si hay truncamiento. CSV UTF-8 con BOM, comillas escapadas y neutralización de `=`, `+`, `-`, `@` incluso después de espacios o controles. No incluye contraseñas, hashes, correos, sesiones, textos de entregas ni identificadores de visitantes. Las fechas se exportan como ISO UTC; los registros de la interfaz usan la zona horaria de la cuenta y los días de tráfico se identifican expresamente como UTC.

### Definiciones y recomendaciones

| Indicador                 | Definición                                                                                                                                                                                                                                                      |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cuentas activas/aprobadas | Estado administrativo `aprobado`, con el rol correspondiente. No significa actividad reciente; la participación registrada se informa por separado.                                                                                                             |
| Estudiantes únicos        | Personas distintas entre las matrículas filtradas. No sumar este dato entre materias para obtener el total institucional.                                                                                                                                       |
| Avance                    | Lecciones completadas / lecciones publicadas de módulos publicados. Se reutiliza el porcentaje entero por matrícula del seguimiento. Sin lecciones: `null`.                                                                                                     |
| Promedio                  | Media de porcentajes por matrícula activa con contenido; `progressDenominator` informa cuántas participan. Si el denominador es cero: `null`. El promedio por curso abarca las matrículas de su filtro.                                                         |
| Cobertura vigente         | Existe al menos un acceso a módulo publicado, no revocado, con `desde <= ahora < hasta`. No garantiza acceso a todo el curso ni sustituye los requisitos del aula. Se informa por matrícula activa.                                                             |
| Inactividad               | Estudiantes únicos aprobados con matrícula activa y al menos 14 días desde la última actividad o la matrícula: inicio/finalización de lecciones, entregas o asistencia confirmada a una clase iniciada. La tabla también identifica la situación por matrícula. |
| Entregas y pendientes     | Último intento por tarea y matrícula. Pendientes: sin nota, incluyendo períodos anteriores. Entregas/calificadas del período: fechas de entrega/calificación respectivamente.                                                                                   |
| Docente habilitado        | Cuenta aprobada con rol docente y asignación a la materia, igual que en el Panel ejecutivo. Los pendientes de una materia con varios docentes pueden aparecer en varias filas: no sumarlas.                                                                     |
| Conversiones              | Visitantes estimados con una solicitud real posterior a su primera visita del período. Cuenta: visitantes convertidos / visitantes estimados. Inscripción: visitantes convertidos / visitantes que consultaron cursos. Sin denominador: sin datos.              |

**Análisis y recomendaciones** aplica reglas determinísticas: valores positivos de pendientes, inactividad, cursos publicados sin docente o falta de cobertura generan sugerencias de revisión. Cada recomendación muestra su indicador y valor. Una reducción de participación compara estudiantes con actividad en ventanas de igual duración y muestra el cambio porcentual; no atribuye causas. Nunca cambia estados de abandono, califica docentes ni presenta correlaciones como causas.

La medición web empieza en `web_analytics_config.enabled_at`, respeta las preferencias existentes y no reconstruye períodos anteriores. Los días previos aparecen sin medición, nunca como una serie reconstruida; el día de habilitación puede ser parcial. La comparación de tráfico se advierte como incompleta si falta todo el período previo. Visitantes estimados no son personas identificadas, las solicitudes no son matrículas y los visitantes únicos diarios no se suman para deducir los del período.

No se añade una migración: las tablas, relaciones e índices existentes permiten las lecturas implementadas. No se editan migraciones aplicadas ni se escriben datos desde los informes. Para grandes volúmenes, revisar `EXPLAIN (ANALYZE, BUFFERS)` en un entorno apropiado antes de justificar nuevos índices; el timeout de PostgreSQL y el límite interno HTTP permanecen vigentes.

### Comprobación

Usar Node.js de `.node-version` y las dependencias del lockfile. Ejecutar desde la raíz:

```powershell
pnpm.cmd format:check
pnpm.cmd lint
pnpm.cmd typecheck
pnpm.cmd test
pnpm.cmd test:e2e
pnpm.cmd build
```

Pruebas nuevas: `data-center.spec.ts` cubre porcentajes, recomendaciones, límite y neutralización CSV; `data-center.e2e-spec.ts` verifica HTTP, permisos reales, DTO, filtros, respuestas vacías y fallos controlados; `data-center.postgres.e2e-spec.ts` ejecuta las consultas reales con datos temporales dentro de una transacción y hace `ROLLBACK`. Esta última exige `APP_ENV=local/test`, PostgreSQL local y base `esapiens` o `esapiens_test`. Ninguna prueba requiere borrar o reinicializar la base; la suite completa también necesita Redis disponible. La revisión visual requiere un navegador conectado y una sesión administrativa autorizada.

**Texto para el informe académico:** Se implementó un Centro de Datos administrativo integrado con la arquitectura de E-SAPIENS. Reúne indicadores académicos y de tráfico, consultas filtradas y paginadas, gráficos accesibles, recomendaciones basadas en reglas explícitas y exportaciones CSV seguras. Reutiliza la autorización, el seguimiento académico y la analítica existentes para apoyar decisiones institucionales con datos registrados, sin alterar los registros originales.

## Capturas de ejecución

Capturas históricas existentes del catálogo público, correspondientes al 03/10/2026. Ilustran una ejecución anterior; algunos textos y elementos han evolucionado y **no acreditan una nueva ejecución de la versión actual**. No se incluyen imágenes simuladas ni capturas con credenciales.

### Inicio público

![Inicio público de E-SAPIENS](assets/screenshots/inicio.png)

### Materia de demostración y temario

![Curso de ciencias naturales y temario](assets/screenshots/curso-temario.png)

## Problemas frecuentes

| Situación                                     | Solución                                                                                                                                                                                                                  |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ERR_PNPM_NO_IMPORTER_MANIFEST_FOUND`         | Entrar en la carpeta con `package.json`. Si se está en una carpeta exterior, ejecutar `Set-Location .\E-SAPIENS`.                                                                                                         |
| `db:migrate` no se reconoce                   | Usar `pnpm.cmd db:migrate`; es un script del proyecto, no un comando de PowerShell.                                                                                                                                       |
| `pnpm.ps1` bloqueado                          | Usar `pnpm.cmd`.                                                                                                                                                                                                          |
| Docker no responde                            | Abrir Docker Desktop, esperar al motor Linux y volver a ejecutar el comando fallido.                                                                                                                                      |
| Servicio de acceso no disponible              | Esperar a que la API termine de iniciar. Usar `pnpm.cmd dev` desde la raíz, no solo el frontend. Revisar el error de la terminal y las URLs. La referencia mostrada permite correlacionar el incidente con los registros. |
| `IDENTITY_GATEWAY_UNAVAILABLE`                | La comunicación del proxy con la API falló. Revisar proceso de API, dirección y puerto; no cambiar contraseñas para resolver un fallo de transporte.                                                                      |
| `IDENTITY_UNAVAILABLE` en la API              | Redis no pudo aplicar el límite de acceso. Resolver disponibilidad/configuración de Redis sin desactivar la protección.                                                                                                   |
| Origen no permitido                           | Abrir exactamente `APP_URL`; no alternar host, protocolo o puerto.                                                                                                                                                        |
| La portada o el catálogo no muestran materias | En una instalación de demostración ejecutar `setup:demo`; en datos propios publicar la materia desde Administración. Un error de servicio requiere revisar la API, no volver a cargar datos.                              |
| Docente sin cursos                            | Registrar su revisión de formación y asignarle una materia desde Administración.                                                                                                                                          |
| Estudiante sin acceso a una lección           | Revisar aprobación, matrícula activa, autorizaciones de módulos, fechas y requisitos progresivos.                                                                                                                         |
| Cuenta ya existente                           | Usar las credenciales de esa instalación; la CLI no sobrescribe cuentas. GitHub no transporta cuentas entre equipos.                                                                                                      |
| Puerto ocupado                                | Detener la instancia anterior desde su terminal. No iniciar varias copias en los mismos puertos.                                                                                                                          |
| Git no puede actualizar con `--ff-only`       | Hay cambios o ramas divergentes: conservar el trabajo y resolver la integración; no usar `reset --hard` ni push forzado.                                                                                                  |

## Calidad y alcance

La automatización de GitHub Actions instala dependencias con el lockfile, prepara PostgreSQL/Redis y ejecuta formato, lint, comprobación de tipos, pruebas y build. El resultado de cada ejecución está en la pestaña **Actions** y en el pull request correspondiente. Pasar CI no sustituye el recorrido funcional del revisor ni pruebas de carga.

La revisión de la ampliación del **11 de noviembre de 2026** pasó formato de archivos modificados, lint, tipos y compilación de web/API. Se verificaron **32 pruebas unitarias seleccionadas** de flujos LMS, seguridad de origen/sesión y OpenAPI, además de **una prueba de integración con PostgreSQL local**: orden, pago pendiente, revisión, acceso, examen, calificación e idempotencia. La integración usa una transacción aislada y revierte sus registros al terminar; no realiza transferencias bancarias. Las rutas protegidas compilaron como dinámicas. No se iniciaron servidores ni Docker, ni se ejecutaron pruebas de carga o un recorrido en navegador. Las capturas anteriores no acreditan esta actualización.

El alcance implementado es la plataforma web descrita, ampliada con pagos de revisión manual, evaluaciones de selección única y biblioteca personal. Recuperación/verificación por correo, cobros automáticos, reembolsos desde el portal, certificados, evaluaciones de texto libre o selección múltiple, distribución privada de video, mensajería externa y aplicación móvil requieren desarrollo adicional. Tener tablas reservadas para esos dominios no significa que estén operativos. Las migraciones históricas se conservan completas para no romper instalaciones existentes.

## Evolución LMS: pagos, evaluaciones e identidad

Esta ampliación conserva la arquitectura y la autenticación existentes. No incorpora proveedores ficticios ni convierte una referencia de pago en dinero confirmado.

| Área                | Implementación                                                                                                           | Dónde mostrarla                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| Administración      | Publicar planes de acceso, buscar materias y revisar pagos con motivo y responsable                                      | Portal administrador → **Pagos y planes**                                       |
| Marketplace         | Planes con precio y duración; órdenes idempotentes; referencia bancaria y seguimiento de revisión                        | Portal estudiante → **Planes y mis compras**                                    |
| Evaluaciones        | Selección única, hasta 30 preguntas, tiempo e intentos limitados, calificación en PostgreSQL y resultados por estudiante | Mis cursos → materia → **Evaluaciones**                                         |
| Biblioteca personal | Guardar y retirar referencias sin cambiar permisos de los archivos                                                       | Biblioteca pública → ficha → **Guardar referencia**; portal → **Mi biblioteca** |
| Identidad visual    | Azul `#1E6BD6`, verde `#2EB87D`, naranja `#F28C28`, gris `#4A4A4A`, blanco y azul profundo `#0F2A4A`                     | Encabezados, botones, progreso, acentos y pie de página                         |
| Tipografía          | Montserrat en títulos/navegación y Inter en lectura, con archivos y licencias locales                                    | `apps/web/src/shared/fonts/`; el build no descarga fuentes                      |
| Operación           | Pool PostgreSQL configurable, paginación, índices y límite de 30 escrituras por cuenta/minuto en los nuevos flujos       | `DATABASE_POOL_MAX`, Redis y `pnpm deploy:check`                                |

Los tonos de texto y del modo oscuro se adaptan para mantener contraste. Se conserva la marca gráfica existente: falta recibir el archivo del logotipo oficial para aplicar sus variantes; no se presenta el ícono actual como ese archivo aprobado. El lema utilizado es **Aprende. Explora. Crece.**

### Activar esta ampliación

1. Conservar una copia de seguridad y las variables propias de la instalación. Usar Node 24 y `pnpm install --frozen-lockfile`; no trasladar `node_modules` entre equipos.
2. Aplicar `pnpm db:migrate` a la base ya inicializada. Las migraciones **0009** y **0010** agregan el permiso `commerce.manage`, proveedor manual, trazabilidad de revisión, índices y referencias guardadas. No modifican las migraciones anteriores ni borran datos.
3. Configurar en el backend `PAYMENT_INSTRUCTIONS` con banco, beneficiario, cuenta y procedimiento oficial para obtener/pagar el QR. Es texto visible al estudiante: **no colocar claves, tokens, contraseñas ni datos de tarjetas**. Sin esta configuración no se crean órdenes. La aplicación no genera un QR bancario ni comprueba su autenticidad.
4. Configurar `DATABASE_POOL_MAX=10` como punto de partida por proceso y ejecutar `pnpm deploy:check`. Para producción: `pnpm deploy:check --production`, con variables reales y `NODE_ENV=production`. La revisión informa nombres de variables y errores sin imprimir sus valores; no conecta con servicios ni inicia procesos.
5. Seguir la sección **Despliegue de la web y los servicios** para compilar, publicar con HTTPS y reiniciar los procesos con la nueva configuración. Las migraciones no se ejecutan durante el build de Next.js.

### Demostración de pagos manuales

1. Administración publica una materia y sus módulos; en **Pagos y planes** crea nombre, precio, moneda y días de acceso. El plan incluye los módulos publicados en ese momento.
2. Un estudiante aprobado elige el plan. La API toma el precio desde PostgreSQL y conserva precio/cobertura en la orden; no acepta un importe enviado por el navegador.
3. El estudiante realiza una transferencia o paga el QR institucional fuera de la aplicación y registra la referencia real. La orden vence a las 24 horas; el registro queda **pendiente**, sin habilitar contenido.
4. Un administrador distinto del comprador coteja referencia, importe y moneda con el banco y confirma o rechaza con un motivo. La decisión se guarda y las referencias no pueden reutilizarse.
5. La confirmación y los accesos se registran en una única transacción. Repetir la decisión no duplica accesos. Una matrícula suspendida no se reactiva automáticamente.

**Límites actuales:** se captura la referencia, no un archivo de comprobante; el QR/instrucciones los proporciona la institución. Un pago cuya orden ya venció no se confirma: administración debe regularizarlo con el estudiante o gestionar la devolución por el banco. No hay pantalla de reembolso, conciliación automática ni blockchain. Para ensayar sin movimientos reales, usar una instalación de prueba aislada y cuentas de prueba; nunca marcar una transferencia inexistente como verificada en producción.

### Demostración de evaluaciones

1. Un docente asignado abre **Mis cursos → materia → Evaluaciones** y publica preguntas de 2 a 6 opciones por pregunta desde la pantalla, una respuesta correcta, nota mínima, duración e intentos.
2. Un estudiante con matrícula activa y acceso vigente al módulo comienza el intento. La API entrega enunciados y opciones; **nunca la clave correcta**.
3. El reloj y los límites se comprueban en el servidor. Un intento vigente se puede recuperar; las respuestas sin enviar no se guardan al recargar. Un intento vencido consume una oportunidad.
4. Al entregar, PostgreSQL calcula la nota. Las preguntas omitidas valen cero; el cliente no puede proporcionar una calificación.
5. El estudiante consulta su mejor nota. El docente asignado y administración pueden abrir **Ver resultados del grupo** para consultar intentos y notas individuales. Un estudiante no puede consultar las notas ajenas.

El contenido publicado se conserva sin edición en esta primera versión para proteger los intentos existentes. Solo se habilitan evaluaciones de módulo compatibles con selección única. El porcentaje de lecciones y el promedio de tareas mantienen su significado; la nota del examen se muestra por separado.

### Código y Swagger de las nuevas funciones

| Código                                                                                                 | Responsabilidad                                                                                   |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| `apps/api/src/modules/academic/commerce.controller.ts`, `commerce.service.ts`, `commerce.dto.ts`       | Rutas, autorización y transacciones de planes, órdenes y pagos                                    |
| `apps/api/src/modules/academic/evaluation.controller.ts`, `evaluation.service.ts`, `evaluation.dto.ts` | Publicación, intentos, entrega y resultados                                                       |
| `apps/api/src/modules/academic/saved-library.controller.ts`                                            | Referencias personales, siempre filtradas por el usuario autenticado                              |
| `apps/api/src/modules/academic/academic-write-limiter.ts`                                              | Límite de escrituras compartido entre réplicas mediante Redis; falla cerrado si Redis no responde |
| `apps/web/src/features/lms/`                                                                           | Formularios y validación de respuestas de la API                                                  |
| `apps/web/src/app/portal/[role]/pagos/`, `biblioteca/`, `cursos/[courseId]/evaluaciones/`              | Pantallas protegidas                                                                              |
| `database/migrations/0009_marketplace.sql`, `0010_library_saved.sql`                                   | Evolución incremental de la base                                                                  |
| `scripts/check-deployment.mjs`                                                                         | Revisión estática de configuración, sin mostrar secretos                                          |

Estas funciones pertenecen a la API principal: **no se agregaron microservicios por cada pantalla**. Contenido y analítica conservan sus procesos independientes, token interno y base compartida.

En Swagger aparecen **Marketplace y pagos manuales**, **Evaluaciones** y **Biblioteca personal**. Primero iniciar sesión con `POST /api/v1/identity/login` y comprobar `GET /api/v1/identity/me`. El navegador conserva el JWT en la cookie HttpOnly. Los cuerpos DTO incluyen campos obligatorios y ejemplos. Seleccionar el UUID de un recurso de la instalación. Cada operación vuelve a comprobar permisos y propiedad.

### Capacidad y condiciones de producción

La población de una ciudad no equivale a usuarios simultáneos. Esta versión agrega límites y consultas acotadas, pero **no tiene una capacidad de concurrencia certificada** ni garantiza ausencia de caídas.

- Dimensionar PostgreSQL sumando `DATABASE_POOL_MAX × procesos × réplicas`, dejando conexiones libres para administración, migraciones y otros clientes. Con cinco servicios con SQL y pool 10, un conjunto puede usar hasta 50 conexiones; el gateway no abre conexiones SQL.
- Mantener PostgreSQL y Redis privados; usar HTTPS para servicios remotos, proxy de entrada y secretos fuera de Git.
- Los listados nuevos usan cursores y tamaños máximos. El límite Redis se comparte entre réplicas; aumentar réplicas no lo reinicia.
- Antes de abrir el servicio a gran escala, comprobar restauración de backups, monitoreo, límites del proveedor y carga representativa en un entorno separado. Los archivos personales existentes también requieren almacenamiento compartido si se distribuyen las réplicas.
- La guía de despliegue sigue siendo necesaria: Vercel para la web no publica por sí solo PostgreSQL, Redis ni los procesos NestJS.

La prueba SQL local pasó con las migraciones nuevas presentes; en cada entorno de destino deben aplicarse mediante el procedimiento documentado y revisarse los recorridos funcionales. La configuración estática local pasó, con pagos deshabilitados hasta completar `PAYMENT_INSTRUCTIONS`. No se realizaron cobros reales ni despliegues. La capacidad para una ciudad completa sigue pendiente de dimensionamiento y pruebas de carga.

## Infraestructura de producción

En Vercel, configurar `NODE_OPTIONS=--experimental-require-module`: NestJS 12 publica paquetes ESM y el backend compilado usa CommonJS. Esta variable permite cargarlos en el runtime de Node 24. La base de producción contiene las **74 tablas originales** y **10 tablas adicionales** de las migraciones (84 en total); no se eliminan tablas para reducir el conteo.

`vercel.json`, en la raíz del repositorio, configura Vercel Services (beta): web Next.js, gateway y cinco servicios NestJS (identidad, gestión académica, contenido, analítica y pagos). Los servicios se compilan por separado y se publican juntos. Cada carpeta `apps/service-*` contiene únicamente su entrada de despliegue; la lógica permanece en `apps/api/src`. Los enlaces privados proporcionan `API_URL` y las cinco variables `*_SERVICE_URL`; no deben sustituirse por direcciones locales.

PostgreSQL Neon y Redis Upstash están vinculados al entorno **Production** de `e-sapiens-web`, con planes gratuitos. Se instaló el esquema inicial y se aplicaron las migraciones `0002` a `0010`. `DATABASE_URL` y `REDIS_URL` proceden de las integraciones; `INTERNAL_SERVICE_TOKEN` es secreto y `DATABASE_POOL_MAX=2` limita las conexiones por proceso. No se incluyen credenciales en Git.

Solo el gateway publica `/api/v1/*`, `/api/docs` y `/api/docs-json`. Los otros servicios requieren la clave interna y no tienen rutas públicas. Swagger usa el inicio de sesión real y su cookie HttpOnly; no se debe pegar la clave interna en el navegador. La primera cuenta administrativa se crea mediante `account:create` con las variables del entorno de destino; después permite administrar cuentas y publicar contenido autorizado. Los pagos permanecen deshabilitados hasta configurar `PAYMENT_INSTRUCTIONS` institucionales.

### Datos de demostración en producción

Producción contiene **cuentas ficticias `[DEMO]`** (correos `@esapiens.test`) con sus materias, matrículas, clases y actividades, cargadas con `pnpm db:seed:deployed-demo` (`scripts/demo-local.mjs --deployed`). No se cargan datos personales reales. La carga:

- exige en la terminal `DATABASE_URL` (URL **directa** de Neon, sin `-pooler`), `DEMO_DATABASE_HOST` y `DEMO_DATABASE_NAME` idénticos al host y la base de esa URL, `DEMO_CONFIRM=ADD_FICTIONAL_DATA` y `APP_URL` con `https://`; si alguno no coincide, se detiene antes de conectar;
- trabaja en una transacción, añade solo lo que falta y no sobrescribe cuentas: si una cuenta `[DEMO]` ya existe, su clave debe coincidir con `CREDENCIALES_DEMO_DESPLEGADA.txt` en la raíz del repositorio, o se aborta sin cambios;
- guarda las claves en `CREDENCIALES_DEMO_DESPLEGADA.txt` (excluido de Git) y puede repetirse sin duplicar datos.

Los comandos exactos para PowerShell y Git Bash, el respaldo previo en Neon, la migración `0014` y la vuelta atrás están en [docs/PRODUCCION_ASISTENCIA.md](docs/PRODUCCION_ASISTENCIA.md).

Para desplegar esta configuración, la raíz del proyecto Vercel debe ser la raíz del monorepo. Primero construir con `vercel deploy --prod --skip-domain`, comprobar la disponibilidad de API, autenticación y biblioteca y luego promover el despliegue. Crear un despliegue no confirma su funcionamiento. Los planes gratuitos tienen límites; no se ha validado capacidad para una ciudad completa.

## Dos espacios de trabajo

Al ingresar a `/portal/{perfil}`, cada usuario elige entre dos opciones:

| Espacio                            | Funciones                                                                                                           |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Gestión académica** (`/gestion`) | Registro de materias, inscripciones, historial, pagos y herramientas administrativas según los permisos del perfil. |
| **Aula virtual** (`/aula`)         | Materias para estudiar o impartir, contenidos, materiales, tareas, evaluaciones, progreso y biblioteca personal.    |

Los menús y accesos móviles muestran únicamente las opciones del espacio actual. Las dos opciones permanecen visibles para cambiar sin cerrar sesión. **Materias inscritas** es una consulta académica; **Mis aulas** permite trabajar en las actividades. **Mi agenda** pertenece al Aula virtual; el calendario lateral también puede abrirse desde Gestión académica. En la agenda completa se omite el calendario lateral para evitar duplicación. El panel ejecutivo de administración se encuentra en Gestión académica.

La separación conserva la sesión, los permisos y los enlaces existentes. Los accesos directos a tareas o pagos seleccionan automáticamente el espacio correspondiente. Mi cuenta es una opción común. La configuración se encuentra en `apps/web/src/features/portal/spaces.ts` y las pantallas de entrada en `space-home.tsx`.

## Estabilización final e integración

La rama `feat/final-stabilization-ux` parte de `origin/main` (`d0cb345`), conserva los PR #10, #12 y #14 y adapta la implementación de `feat/admin-data-center` (PR #11) a los cinco procesos vigentes. El gateway conserva identidad remota y no abre conexiones SQL; las consultas del Centro de Datos se ejecutan en analítica. El cambio de rutas del PR #13 ya forma parte de `main`; no se aplica de nuevo. Los PR #11 y #13 permanecen abiertos para revisión.

Usuarios y docentes permiten combinar búsqueda literal y estado de cuenta; usuarios también permite filtrar el perfil. La paginación conserva esos filtros. El Aula virtual muestra avance de lecciones y diferencia matrículas de solicitudes pendientes. El registro administrativo de materias lleva a la gestión de temarios. Las evaluaciones muestran duración, intentos restantes del estudiante, estado del último intento, plazo vigente y fechas de entrega por estudiante. La API sigue imponiendo acceso, vencimiento y cálculo de notas; las respuestas correctas no forman parte de esas consultas.

Para rutas locales, usar los puertos 3000 (web), 4000 (gateway), 4001 (contenido), 4002 (analítica), 4003 (identidad), 4004 (académico) y 4005 (pagos), salvo configuración explícita. En producción, la web usa `API_URL` del servidor y el gateway usa los cinco enlaces privados `*_SERVICE_URL`; el navegador no recibe la clave ni las URLs internas. `/api/v1/health/ready` comprueba Redis y los cinco servicios, que verifican PostgreSQL.

Antes de desplegar: ejecutar las comprobaciones de calidad y `pnpm deploy:check -- --production` con las variables del entorno de destino, sin copiarlas al repositorio. Revisar el preview y promover solo tras comprobar login, catálogo, biblioteca y disponibilidad. Para recuperar una versión, volver al despliegue anterior desde Vercel, conservar la base y sus migraciones, y comprobar disponibilidad antes de promoverlo. No borrar tablas, reinicializar PostgreSQL ni eliminar volúmenes. Esta integración no incluye migraciones nuevas.

Los resultados actuales y las limitaciones se registran en [la validación de estabilización](docs/estabilizacion-final.md). Las capturas y los resultados fechados de secciones anteriores son evidencia histórica y no acreditan este cambio ni su despliegue.
