# E-SAPIENS · Evidencias de pruebas para la defensa

- **Commit probado:** `93e2bdbb7cd79bd6ca1c4df0df756734c4a12502` (`main`, merge del PR #36).
- **Fecha:** 2026-12-04, entre las 12:39 y las 12:56 (hora local).
- **Producción:** `https://e-sapiens-web.vercel.app`, solo lecturas. Las únicas peticiones no GET fueron 4 logins y 4 logouts de las cuentas [DEMO] y 1 POST con JSON inválido, que la API rechaza antes de procesarlo. Ningún endpoint superó las 30 peticiones (el que más recibió fue `/api/v1/courses`, con 22). No hubo pruebas de carga ni de rate limiting en producción.
- **Demo local:** Docker Compose (`docker-compose.demo.yml`) en un proyecto aparte, `esapiens-evidencias`, con volúmenes nuevos e imágenes construidas desde el commit probado. Ahí se hicieron las pruebas destructivas: carga, servicios detenidos, borrado y restauración de la base. Se eliminó al terminar.
- **Credenciales:** no aparecen en este informe ni en las salidas. Las pruebas usaron archivos temporales que se borraron al terminar.
- Las salidas crudas de cada prueba y sus scripts forman parte del paquete local de evidencias del equipo y no se versionan; este documento los cita por nombre de archivo. Las capturas están en [`docs/evidencias/`](evidencias).

---

## 1. Seguridad en producción

Salidas: `01-prod-seguridad-sin-sesion.txt` · `01-prod-seguridad-con-sesion.txt` · `01-prod-seguridad-bola.txt`

| Petición                                                                                         | Esperado                               | Obtenido                                                                                                                                                                                                                                                           | Evidencia                              |
| ------------------------------------------------------------------------------------------------ | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------- |
| `GET /api/v1/identity/me` sin sesión                                                             | 401                                    | **401** `application/problem+json`, `code: UNAUTHORIZED`                                                                                                                                                                                                           | 01-prod-seguridad-sin-sesion.txt (S1)  |
| `GET /api/v1/academic/my-attendance` sin sesión                                                  | 401                                    | **401** `UNAUTHORIZED`                                                                                                                                                                                                                                             | 01-prod-seguridad-sin-sesion.txt (S1b) |
| Estudiante [DEMO] → `GET /api/v1/academic/dashboard?days=30` (administración)                    | 403                                    | **403** `INSUFFICIENT_PERMISSION`                                                                                                                                                                                                                                  | 01-prod-seguridad-con-sesion.txt       |
| Estudiante [DEMO] → `GET /api/v1/identity/pending` (administración)                              | 403                                    | **403** `INSUFFICIENT_PERMISSION`                                                                                                                                                                                                                                  | 01-prod-seguridad-con-sesion.txt       |
| Estudiante [DEMO] → aula de una materia sin matrícula (BOLA)                                     | 403/404                                | **No ejecutable en producción:** la cuenta demo está matriculada en las 5 materias publicadas. Control: aula propia → **200**.                                                                                                                                     | 01-prod-seguridad-bola.txt             |
| Docente [DEMO] → `GET …/teaching/{materia que NO dicta}/attendance/sessions?role=docente` (BOLA) | 403/404                                | **404** `TEACHING_COURSE_NOT_FOUND`. Control: materia que sí dicta → **200**.                                                                                                                                                                                      | 01-prod-seguridad-bola.txt             |
| Docente [DEMO] → `GET /api/v1/academic/my-attendance` (función de estudiante)                    | 403                                    | **403** `INSUFFICIENT_PERMISSION`                                                                                                                                                                                                                                  | 01-prod-seguridad-con-sesion.txt       |
| `POST /api/v1/identity/login` con JSON inválido                                                  | 400 problem+json sin detalles internos | **400** `application/problem+json`, `code: INVALID_JSON`, `detail: "La solicitud contiene un JSON inválido."`, sin traza ni mensaje del parser                                                                                                                     | 01-prod-seguridad-sin-sesion.txt (S5)  |
| Cookie de sesión tras `logout`                                                                   | 401                                    | **401** `UNAUTHORIZED` (sesión revocada)                                                                                                                                                                                                                           | 01-prod-seguridad-con-sesion.txt       |
| Cabeceras de `GET /` (web)                                                                       | HSTS, CSP, `X-Content-Type-Options`    | `Strict-Transport-Security: max-age=31536000` · `Content-Security-Policy: base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'` · `X-Content-Type-Options: nosniff` · `X-Frame-Options: DENY` · `Referrer-Policy` · `Permissions-Policy` | 01-prod-seguridad-sin-sesion.txt (S6)  |
| Cabeceras de `GET /api/v1/health` (API)                                                          | HSTS, CSP, `X-Content-Type-Options`    | HSTS con `includeSubDomains`, CSP completa de Helmet (`default-src 'self'; script-src 'self'; …`), `nosniff`, `X-Frame-Options: SAMEORIGIN`                                                                                                                        | 01-prod-seguridad-sin-sesion.txt (S6b) |
| `GET http://e-sapiens-web.vercel.app/` (HTTP plano)                                              | Redirección a HTTPS                    | **308** → `https://e-sapiens-web.vercel.app/`                                                                                                                                                                                                                      | 01-prod-seguridad-sin-sesion.txt (S6c) |

**Observaciones registradas tal cual:**

- La CSP de las **páginas web** no incluye `default-src` ni `script-src`; solo limita `base-uri`, `object-src`, `frame-ancestors` y `form-action`. La CSP de la **API** sí es completa.
  - **Corregido** en el PR `fix/hallazgos-produccion`: las páginas envían una CSP estricta con nonce por petición. Ver [Corrección de hallazgos](#corrección-de-hallazgos-pr-fixhallazgos-produccion).
- La BOLA del estudiante se comprobó en la demo local (sección 3a): `404 ENROLLMENT_NOT_FOUND` y `403` sobre la matrícula de otro estudiante.
- La primera consulta del catálogo para obtener IDs usó `limit=50` y recibió `400 VALIDATION_ERROR`, porque el máximo permitido es 24. Se repitió con `limit=24`. Fue un error del script de prueba, no del sistema, pero muestra que el límite se valida.

## 2. Rendimiento en producción

20 GET secuenciales por endpoint, medidos **de extremo a extremo desde el equipo de pruebas**: incluyen internet, TLS y Vercel. La primera petición se reporta aparte por el posible arranque en frío. Con n = 19, el p95 coincide con el máximo. Salida: `02-prod-latencia.json`.

| Endpoint               | 1.ª petición (frío) | Promedio (19) |   p50 |   p95 | Máximo | Estados  |
| ---------------------- | ------------------: | ------------: | ----: | ----: | -----: | -------- |
| `/api/v1/health/ready` |      **4.114,8 ms** |      479,6 ms | 442,3 | 965,2 |  965,2 | 20 × 200 |
| `/api/v1/courses`      |            392,1 ms |      357,7 ms | 315,7 | 643,7 |  643,7 | 20 × 200 |
| `/api/v1/library`      |            316,2 ms |      353,9 ms | 321,6 | 467,6 |  467,6 | 20 × 200 |

- **Frente a la meta de 200 ms: no se cumple medido desde el cliente.** Ninguna ruta llega a p95 < 200 ms ni a p50 < 200 ms. La meta RNF-01 está definida para el gateway en servidor; estas cifras suman la red pública y el proxy de Vercel, y en la documentación figuraban como "latencia cloud sin medir".
- El arranque en frío de `health/ready` (4,1 s) refleja que ese endpoint despierta los cinco servicios serverless.

## 3. Demo Docker local

Arranque: los 6 procesos NestJS (gateway, identidad, académico, contenido, analítica y pagos), la web, PostgreSQL y Redis quedaron en `healthy` a la vez. La semilla creó 20 cuentas, 5 materias y 39 matrículas. Salida: `03-docker-arranque.txt`.

### 3a. Prueba distribuida, siempre a través del gateway `127.0.0.1:14100`

Salidas: `05-local-distribuida.txt` · `05b-local-bola-matricula.txt`

| Paso                                                                      | Servicio que responde             | Resultado                                                          |
| ------------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------ |
| `GET /health/ready`                                                       | gateway → los 5 servicios y Redis | **200** `status: ok`, todas las dependencias `up`                  |
| Login de estudiante y `/identity/me`                                      | identidad                         | **200**                                                            |
| Catálogo y biblioteca                                                     | contenido                         | **200**                                                            |
| Aula propia y asistencia propia                                           | académico                         | **200**                                                            |
| Panel ejecutivo y Centro de Datos (administración general)                | analítica                         | **200**                                                            |
| Pagos pendientes de revisión                                              | pagos                             | **200**                                                            |
| **BOLA:** estudiante → aula de una materia sin matrícula                  | académico                         | **404** `ENROLLMENT_NOT_FOUND`                                     |
| **BOLA:** estudiante → progreso de la matrícula de otro estudiante        | académico                         | **403** `INSUFFICIENT_PERMISSION`                                  |
| **BOLA:** docente → asistencia de una materia que no dicta                | académico                         | **404** `TEACHING_COURSE_NOT_FOUND` (control con la suya: **200**) |
| **BOLA:** docente → progreso de una matrícula de una materia que no dicta | académico                         | **404** `PROGRESS_NOT_FOUND` (control con su materia: **200**)     |
| Estudiante → panel de administración                                      | académico                         | **403** `INSUFFICIENT_PERMISSION`                                  |

Nota: dos peticiones de progreso con `role=estudiante` devolvieron `400 VALIDATION_ERROR`, porque esa ruta solo acepta `administrador` o `docente`. Se repitieron con el rol válido; son las filas 05b.

### 3b. Carga: 50 usuarios concurrentes durante 60 s

Script propio sin dependencias: `carga-local.mjs`. Rota catálogo, biblioteca y `health/ready`. El cliente y Docker corren en el mismo equipo (loopback) con datos ficticios. Salida: `07-local-carga-50u-60s.json`.

| Ruta               | Peticiones |     Errores |         p50 |         p95 |         p99 |   Máximo |
| ------------------ | ---------: | ----------: | ----------: | ----------: | ----------: | -------: |
| `/courses?limit=8` |     31.703 |           0 |     38,2 ms |     56,2 ms |     79,3 ms | 202,7 ms |
| `/library?limit=8` |     31.701 |           0 |     26,1 ms |     36,8 ms |     50,4 ms | 170,0 ms |
| `/health/ready`    |     31.706 |           0 |     26,3 ms |     37,2 ms |     53,8 ms | 166,2 ms |
| **Total**          | **95.110** | **0 (0 %)** | **29,1 ms** | **48,9 ms** | **64,7 ms** | 202,7 ms |

- **1.584,7 peticiones por segundo** durante 60,02 s.
- **Frente a la meta:** p95 < 200 ms en todas las rutas (el peor es 56,2 ms) y errores < 1 % (0 %): **cumple**. Solo un caso aislado, el máximo absoluto de 202,7 ms, superó los 200 ms.

### 3c. Rate limiting: 15 logins fallidos seguidos

Salida: `06-local-ratelimit.txt`.

| Intentos | Respuesta                                              |
| -------- | ------------------------------------------------------ |
| 1 a 10   | **401** `INVALID_CREDENTIALS`                          |
| 11 a 15  | **429** `AUTH_RATE_LIMITED` con **`Retry-After: 900`** |

### 3d. Disponibilidad controlada

Salidas: `08a-disponibilidad-linea-base.txt` · `08b-disponibilidad-contenido.txt` · `08c-disponibilidad-analitica.txt`

| Función                                  | Línea base      | Contenido detenido                                                                                                                                | Analítica detenida                                  |
| ---------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Readiness `/health/ready`                | 200 `ok`        | **503** `DEPENDENCY_UNAVAILABLE`, `content: down`                                                                                                 | **503** `DEPENDENCY_UNAVAILABLE`, `analytics: down` |
| Login                                    | 200             | **200**                                                                                                                                           | **200**                                             |
| Aula                                     | 200             | **200**                                                                                                                                           | **200**                                             |
| Asistencia                               | 200             | **200**                                                                                                                                           | **200**                                             |
| Catálogo y biblioteca (API)              | 200             | **503** `CONTENT_SERVICE_UNAVAILABLE` ("El servicio content no está disponible.")                                                                 | **200**                                             |
| Panel de analítica                       | 200             | **200**                                                                                                                                           | **503** `ANALYTICS_SERVICE_UNAVAILABLE`             |
| Página web `/cursos`                     | catálogo normal | HTTP 200 con el aviso **"No pudimos cargar los cursos. El catálogo no está disponible en este momento. Inténtalo nuevamente en unos instantes."** | catálogo normal                                     |
| Recuperación tras `docker compose start` | —               | readiness **200 en 2.119 ms**; todo vuelve a 200                                                                                                  | readiness **200 en 2.103 ms**; todo vuelve a 200    |

![Catálogo web con el servicio de contenido detenido: aviso "No pudimos cargar los cursos"](evidencias/local-catalogo-content-detenido-1440.png)

Capturas: [catálogo con contenido detenido](evidencias/local-catalogo-content-detenido-1440.png) · [catálogo en línea base](evidencias/local-catalogo-linea-base-1440.png). Con analítica detenida, la captura del catálogo es idéntica byte a byte a la de línea base, por eso no se incluye aparte.

**Observaciones registradas tal cual:**

- Con un servicio caído, el cuerpo del `503` del readiness **omite `payments`** en `dependencies`, aunque pagos estuviera activo. Con todo levantado, `payments: up` sí aparece.
  - **Corregido** en el PR `fix/hallazgos-produccion`: el `503` lista siempre las seis dependencias. Ver [Corrección de hallazgos](#corrección-de-hallazgos-pr-fixhallazgos-produccion).
- Al iniciar contenido, Compose volvió a ejecutar `db-prepare`, que es idempotente y aplica las migraciones pendientes. El tiempo de recuperación lo incluye.
- El primer intento de esta prueba no detuvo el servicio por un error de ruta del script. Ese resultado quedó guardado como **línea base** (08a).

### 3e. Respaldo y restauración

Salida: `09-respaldo-restauracion.txt`.

| Tabla                      | Antes | Después |
| -------------------------- | ----: | ------: |
| usuarios                   |    20 |      20 |
| inscripciones (matrículas) |    39 |      39 |
| asistencias                |   230 |     230 |
| cursos                     |     5 |       5 |
| entregas_tarea             |    48 |      48 |
| auditoria                  |   504 |     504 |
| schema_migrations          |    13 |      13 |

| Paso                                      |      Tiempo |
| ----------------------------------------- | ----------: |
| `pg_dump -Fc` (472.970 bytes)             |      354 ms |
| `DROP DATABASE … WITH (FORCE)`            |      371 ms |
| `createdb` + `pg_restore --exit-on-error` |    1.591 ms |
| **Total**                                 | **≈ 2,3 s** |

- **Coinciden todas las tablas contadas.** Después de restaurar, readiness, login, aula, asistencia, catálogo, biblioteca y analítica respondieron 200 (`09b-tras-restaurar.json`).
- **Observación:** con la base borrada, readiness respondió `503`, pero el catálogo respondió **`500 INTERNAL_SERVER_ERROR`** (mensaje genérico, sin detalles internos) en lugar de `503`.
  - **Corregido** en el PR `fix/hallazgos-produccion`: con la base inaccesible o inexistente, el catálogo responde `503 DATABASE_UNAVAILABLE` con `Retry-After: 30`. Ver [Corrección de hallazgos](#corrección-de-hallazgos-pr-fixhallazgos-produccion).

## 4. Pruebas automatizadas (fuente oficial de cifras)

Ejecutadas sobre el commit probado, con PostgreSQL 18 y Redis 7.4 temporales y aislados (igual que el CI), tras `db:init` y `db:migrate`. Salida: `04-pruebas-automatizadas.txt`.

| Conjunto                      | Suites | Pruebas | Resultado              |
| ----------------------------- | -----: | ------: | ---------------------- |
| API unitarias (`*.spec.ts`)   |     29 |     365 | 365 pasan              |
| API E2E (`*.e2e-spec.ts`)     |      7 |     102 | 102 pasan              |
| **API total** (`test:cov:ci`) | **36** | **467** | **467 pasan** (36,7 s) |
| Web (`node --test`)           |      — |  **74** | 74 pasan               |

| Cobertura de la API |                       Valor | Umbral del CI |
| ------------------- | --------------------------: | ------------: |
| Líneas              | **86,01 %** (2.835 / 3.296) |          71 % |
| Sentencias          | **86,19 %** (3.097 / 3.593) |          70 % |
| Ramas               | **75,89 %** (1.788 / 2.356) |          70 % |
| Funciones           |     **85,48 %** (471 / 551) |          70 % |

La cifra de E2E sale de restar al total las unitarias, que se ejecutaron aparte con `pnpm --dir apps/api test`.

## 5. Responsive

### Capturas existentes en el escritorio

Lista completa con la resolución de cada archivo: `10-responsive-capturas.md`. Son capturas de página completa: el ancho es el viewport y la altura, la de la página.

| Carpeta                                       | Imágenes | 390 px | 768 px | 1440 px | Tema oscuro |
| --------------------------------------------- | -------: | -----: | -----: | ------: | ----------: |
| capturas-pulido-ux/antes                      |       60 |     20 |     20 |      20 |          30 |
| capturas-pulido-ux/asistencia                 |       16 |      8 |      — |       8 |           8 |
| capturas-pulido-ux/despues                    |       32 |     16 |      — |      16 |          16 |
| capturas-pulido-final/antes                   |       28 |     14 |      — |      14 |          14 |
| capturas-pulido-final/despues                 |       28 |     14 |      — |      14 |          14 |
| capturas-evaluacion/inicial                   |        4 |      2 |      — |       2 |           2 |
| capturas-evaluacion/opciones-y-validacion     |        4 |      2 |      — |       2 |           2 |
| capturas-evaluacion/quitar-respuesta-correcta |        2 |      1 |      — |       1 |           0 |
| **Total**                                     |  **174** |     77 |     20 |      77 |          86 |

### Capturas nuevas de producción (inicio)

Tomadas con emulación real de viewport mediante el protocolo DevTools (`captura-cdp.mjs`). Salida: `10b-responsive-produccion.json`.

| Ancho   | Captura                                                                 | `innerWidth` | `scrollWidth` | Desbordamiento horizontal |
| ------- | ----------------------------------------------------------------------- | -----------: | ------------: | ------------------------- |
| 390 px  | [produccion-inicio-390px.png](evidencias/produccion-inicio-390px.png)   |          390 |           390 | No                        |
| 768 px  | [produccion-inicio-768px.png](evidencias/produccion-inicio-768px.png)   |          768 |           753 | No                        |
| 1440 px | [produccion-inicio-1440px.png](evidencias/produccion-inicio-1440px.png) |         1440 |          1425 | No                        |

Nota de método: el primer intento usó `msedge --headless --window-size=390`, pero Edge impone un ancho mínimo de 504 px. La captura salía recortada y parecía desbordada. Se descartó y se repitió con emulación de dispositivo.

---

## Corrección de hallazgos (PR fix/hallazgos-produccion)

Esta sección corrige las tres observaciones anteriores, que se conservan arriba como historial. Las pruebas se hicieron solo en local, sin conexión a producción ni a Neon.

- **Rama y commits probados:** `fix/hallazgos-produccion`, sobre `main` en `dc84d10` (merge del PR #39). Los escenarios Docker se ejecutaron sobre `8bb549c`.
- **Fecha:** 2026-12-08.
- **Demo local:** `docker-compose.demo.yml` en el proyecto `esapiens-hallazgos`, con volúmenes, imágenes y claves nuevas y temporales. Las credenciales de demostración no aparecen en este informe ni en las salidas.
- **Salidas** en [`docs/evidencias/`](evidencias): `hallazgos-a-readiness-contenido-detenido.txt`, `hallazgos-b-catalogo-postgres-detenido.txt`, `hallazgos-c-recuperacion.txt`, `hallazgos-csp-navegador.json` y `hallazgos-csp-rutas-build.txt`.

### Qué se corrigió

| Hallazgo                                  | Causa raíz                                                                                                                                                                                            | Corrección                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| El `503` del readiness omitía `payments`  | `makeProblem` copiaba las dependencias a partir de una lista propia de cinco nombres, sin `payments`.                                                                                                 | La lista `READINESS_DEPENDENCIES` es compartida por el controlador y el filtro, y el controlador la verifica con `satisfies`. El `503` lista siempre `content`, `analytics`, `identity`, `academic`, `payments` y `redis` con su estado real.                                                                                                                                                                                                                                                                                                           |
| Base de datos no disponible → `500`       | El filtro global convertía en `500` toda excepción que no fuera `HttpException`, incluidos los errores de conexión de `pg` y TypeORM. Además, el cliente entre servicios descartaba el `Retry-After`. | El filtro global, compartido por el gateway y los cinco servicios, clasifica como base no disponible los códigos de Node `ECONNREFUSED`, `ECONNRESET`, `ETIMEDOUT`, `ENOTFOUND` y `EAI_AGAIN`, los SQLSTATE `08000`, `08001`, `08003`, `08004`, `08006`, `57P01`, `57P02`, `57P03`, `53300` y `3D000`, y los tiempos de espera del pool. Responde `503 DATABASE_UNAVAILABLE` (problem+json, mensaje genérico) con `Retry-After: 30`. El gateway propaga el estado y la cabecera. Los demás errores de consulta y los `409`/`400` existentes no cambian. |
| La CSP de la web no limitaba `script-src` | La política de `next.config.ts` era estática y no podía autorizar los scripts en línea de Next.js ni el script de tema sin `'unsafe-inline'`.                                                         | `src/proxy.ts` genera un nonce por petición, según la guía oficial de Next.js 16.3.5. Next.js lo aplica a sus scripts, y el layout lo añade al script de tema.                                                                                                                                                                                                                                                                                                                                                                                          |

### Política CSP final de las páginas (aplicada, no Report-Only)

```text
default-src 'self'; script-src 'self' 'nonce-<valor>' 'strict-dynamic'; style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self';
form-action 'self'; frame-ancestors 'none'[; upgrade-insecure-requests solo en producción con HTTPS]
```

- No se declaran orígenes externos porque la web no los usa. La API se consume por `/api`, las imágenes llegan por `/api` o `/_next/image`, las fuentes son locales, y `blob:`/`data:` solo se usan en descargas y en la vista previa de la foto. El enlace a Nager.Date es una navegación, no un recurso.
- Las rutas `/api` conservan la política base anterior.
- Pasan de estáticas a dinámicas `/`, `/_not-found`, `/mi-cuenta` y `/registro`, como exige el nonce. El resto ya era dinámico (`hallazgos-csp-rutas-build.txt`).

### Verificación en navegador real

Se hizo con `pnpm --filter web build` y `next start` en `127.0.0.1:13000`, contra el gateway de la demo, en Edge headless controlado por CDP (`hallazgos-csp-navegador.json`). Se recorrieron 59 pantallas: inicio, catálogo, detalle de curso, biblioteca y su detalle, login, registro, 404, y los portales de estudiante, docente y administrador con sus secciones.

| Comprobación                                 | Resultado                                                                |
| -------------------------------------------- | ------------------------------------------------------------------------ |
| Violaciones CSP                              | **0** (control negativo: una imagen externa sí se registró en `img-src`) |
| Errores de hidratación o de consola          | **0**                                                                    |
| Tema oscuro aplicado antes de crear `<body>` | **59 / 59**, sin parpadeo                                                |
| Cabecera `Content-Security-Policy` con nonce | **59 / 59**, con 59 nonces distintos                                     |

### Escenarios Docker

| Escenario                  | Resultado                                                                                                                                                       | Salida                                         |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| a) Contenido detenido      | Readiness **503** `DEPENDENCY_UNAVAILABLE` con las seis dependencias: `content: down` y **`payments: up`**. Vuelve a 200 en 678 ms tras iniciar contenido.      | `hallazgos-a-readiness-contenido-detenido.txt` |
| b) PostgreSQL detenido     | `/api/v1/courses` y `/api/v1/library` → **503** `DATABASE_UNAVAILABLE` con `Retry-After: 30`. La web `/cursos` muestra el aviso "No pudimos cargar los cursos". | `hallazgos-b-catalogo-postgres-detenido.txt`   |
| c) Todo levantado de nuevo | Catálogo y readiness vuelven a 200 en menos de 100 ms. La API y la web (`/`, `/cursos`, `/biblioteca`, `/login`, `/registro`) responden 200.                    | `hallazgos-c-recuperacion.txt`                 |

### Pruebas automatizadas

| Conjunto            | Antes (`main`, `dc84d10`) | Después |
| ------------------- | ------------------------: | ------: |
| API unitarias       |                       383 |     429 |
| API E2E             |                       106 |     109 |
| **API total**       |                   **489** | **538** |
| Web (`node --test`) |                        87 |      92 |

| Cobertura de la API (`test:cov:ci`) |   Antes | Después | Umbral |
| ----------------------------------- | ------: | ------: | -----: |
| Líneas                              | 86,63 % | 86,97 % |   71 % |
| Sentencias                          | 86,82 % | 87,13 % |   70 % |
| Ramas                               | 76,29 % | 76,69 % |   70 % |
| Funciones                           | 86,47 % | 87,25 % |   70 % |

## Limpieza

Al terminar se eliminaron los contenedores, la red y los volúmenes de la demo temporal, los contenedores de prueba y los archivos temporales de credenciales y claves (`11-limpieza.txt`). El repositorio no se modificó durante las pruebas.

## Resumen

| Prueba                                             | Resultado                  | Dato clave                                                                                                                       |
| -------------------------------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Producción · 401 sin sesión                        | Cumple                     | `/identity/me` y `/my-attendance` → 401 problem+json                                                                             |
| Producción · 403 estudiante en administración      | Cumple                     | 2 endpoints de administración → 403 `INSUFFICIENT_PERMISSION`                                                                    |
| Producción · BOLA estudiante                       | No ejecutada en producción | La cuenta demo tiene las 5 materias. Comprobada en local: 404 y 403                                                              |
| Producción · BOLA docente (asistencia ajena)       | Cumple                     | 404 `TEACHING_COURSE_NOT_FOUND`; la materia propia → 200                                                                         |
| Producción · JSON inválido                         | Cumple                     | 400 `INVALID_JSON` sin detalles internos                                                                                         |
| Producción · Cabeceras y HTTPS                     | Cumple, con observación    | HSTS, CSP, `nosniff`, 308 a HTTPS; la CSP de la web no limita `script-src`                                                       |
| Producción · Logout revoca la sesión               | Cumple                     | La cookie anterior → 401                                                                                                         |
| Producción · Latencia < 200 ms (extremo a extremo) | No cumple                  | p95 entre 468 y 965 ms; frío de `health/ready` 4,1 s                                                                             |
| Local · Prueba distribuida por el gateway          | Cumple                     | 5 servicios responden 200 por el gateway; readiness `ok`                                                                         |
| Local · BOLA (4 casos)                             | Cumple                     | 404 `ENROLLMENT_NOT_FOUND`, 403, 404 `TEACHING_COURSE_NOT_FOUND`, 404 `PROGRESS_NOT_FOUND`                                       |
| Local · Carga 50 usuarios × 60 s                   | Cumple                     | 1.584,7 peticiones/s; p95 48,9 ms; p99 64,7 ms; 0 errores                                                                        |
| Local · Rate limiting                              | Cumple                     | Intento 11 → 429 con `Retry-After: 900`                                                                                          |
| Local · Contenido detenido                         | Cumple, con observación    | Readiness 503 `content: down`; login, aula y asistencia → 200; aviso claro en la web; recupera en 2,1 s; el 503 omite `payments` |
| Local · Analítica detenida                         | Cumple                     | Readiness 503 `analytics: down`; el resto → 200; recupera en 2,1 s                                                               |
| Local · Respaldo y restauración                    | Cumple, con observación    | 7 tablas coinciden; restauración en 1,6 s; con la base borrada el catálogo da 500, no 503                                        |
| Pruebas automatizadas                              | Cumple                     | API 467 (365 unitarias + 102 E2E) y web 74, todas pasan                                                                          |
| Cobertura de la API                                | Cumple                     | Líneas 86,01 %, sentencias 86,19 %, ramas 75,89 %, funciones 85,48 %                                                             |
| Responsive (producción)                            | Cumple                     | Sin desbordamiento a 390, 768 y 1440 px; 174 capturas previas inventariadas                                                      |

Las tres observaciones de este resumen (CSP de la web, `payments` en el `503` del readiness y `500` con la base borrada) quedaron corregidas en el PR `fix/hallazgos-produccion`. Ver [Corrección de hallazgos](#corrección-de-hallazgos-pr-fixhallazgos-produccion).
