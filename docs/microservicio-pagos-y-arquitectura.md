# Documentación Técnica: Microservicio de Pagos (`service-payments`) y Alineación Arquitectónica

## 1. Propósito del Cambio

Se implementó el microservicio independiente **`service-payments`** (puerto `4005`) para gestionar el flujo real de pagos y transferencias bancarias/QR requeridos para la inscripción a cursos en **E-SAPIENS**, alineando el proyecto con las observaciones técnicas de arquitectura, validación, seguridad, documentación y pruebas.

---

## 2. Respuestas Técnicas a las Observaciones de Retroalimentación

### A. Arquitectura de Microservicios

- **Patrón utilizado:** Monorepo modular en **NestJS** con arquitectura orientada a dominios detrás de un **API Gateway** (`DomainProxyController` + `ServiceClient`).
- **Servicios activos:**
  - `service-content` (Puerto `4001`): Catálogo público y biblioteca.
  - `service-analytics` (Puerto `4002`): Analítica ejecutiva y centro de datos.
  - `service-identity` (Puerto `4003`): Autenticación, sesiones, roles y permisos.
  - `service-academic` (Puerto `4004`): Cursos, aulas, evaluaciones y matrículas.
  - `service-payments` (Puerto `4005`): Órdenes de pago, carga/descarga de comprobantes de transferencia y validación administrativa.
  - `gateway` (`main`, Puerto `4000`): Punto de entrada único `/api/v1/*` y agregador de documentación OpenAPI.

### B. Base de Datos: PostgreSQL con SQL Nativo (Sin ORM)

- **Decisión técnica:** El proyecto **no utiliza TypeORM ni Prisma**. Toda la persistencia se ejecuta sobre **PostgreSQL** mediante consultas SQL parametrizadas a través de `DatabaseService` (`pg`) y migraciones versionadas en `database/migrations/`.
- **Justificación en pagos reales:** El uso de SQL puro permite controlar explícitamente transacciones financieras atómicas (`BEGIN` / `COMMIT` / `ROLLBACK`), asegurando que la aprobación de una transferencia y la activación de la matrícula en `enrollments` ocurran como una única unidad indivisible, además de aplicar restricciones `UNIQUE` sobre `bank_reference` para evitar comprobantes duplicados.

### C. DTOs y Validación Estricta

Se definieron DTOs tipados con `class-validator` y `@nestjs/swagger` en `apps/api/src/modules/payments/payments.dto.ts`:

- `CreatePaymentOrderDto`: Valida `courseId` (UUID), `amount` (numérico $\ge 0$) y `paymentMethod` (`BANK_TRANSFER`, `QR`, `GATEWAY`).
- `SubmitTransferReceiptDto`: Valida `bankReference` (única), `receiptFilename`, `receiptMimeType` y `receiptBase64`.
- `ReviewTransferDto`: Valida la decisión administrativa (`APPROVED` | `REJECTED`) y el motivo en caso de rechazo.

### D. Flujo Completo de Subida y Descarga de Comprobantes

1. **Generación de orden (`POST /api/v1/payments/orders`):** Crea la orden en estado `PENDING` vinculada al estudiante y al curso.
2. **Subida de comprobante (`POST /api/v1/payments/:id/receipt`):** Recibe el comprobante bancario o captura QR codificado en Base64, lo convierte a `Buffer` (`BYTEA` en PostgreSQL) y cambia el estado a `UNDER_REVIEW`.
3. **Descarga de comprobante (`GET /api/v1/payments/:id/receipt/download`):** Devuelve el archivo binario original con sus cabeceras `Content-Type` y `Content-Disposition` para auditoría administrativa o respaldo del estudiante.
4. **Aprobación y matrícula automática (`PATCH /api/v1/payments/:id/review`):** Al aprobarse (`APPROVED`), ejecuta una transacción SQL que actualiza el pago y habilita la matrícula (`ACTIVE`) en `enrollments`.

### E. Módulo de Seguridad (Gateway + Cookies HttpOnly + JWT + Token Interno)

- **Aislamiento de red:** `PaymentsServiceModule` aplica globalmente `InternalServiceGuard` (`APP_GUARD`), rechazando cualquier petición que no provenga del Gateway con la cabecera `x-internal-service-token` válida.
- **Autenticación de usuario:** El Gateway gestiona las sesiones mediante cookies `HttpOnly` firmadas (`IdentitySecurityService`) y reenvía la cabecera `authorization` hacia los microservicios, donde `PaymentsController` valida tanto la identidad reenviada por el Gateway como tokens `Bearer <JWT>`.

### F. Swagger Centralizado

- Se actualizó `apps/api/src/common/http/swagger.ts` (`mergeApiDocuments` y `setupApiSwagger`) para que el Gateway agregue automáticamente la especificación OpenAPI de `payments` junto con `identity` y `academic` desde `internal/openapi`.
- Toda la API unificada se consulta desde una sola URL en el Gateway: **`/api/docs`** (y el esquema combinado en **`/api/docs-json`**).

### G. Pruebas Unitarias (Jest)

Se añadieron pruebas unitarias automatizadas ejecutables con `pnpm test`:

- `apps/api/src/modules/payments/payments.service.spec.ts`: Verifica creación de órdenes, rechazo de referencias bancarias duplicadas (`ConflictException`), transacciones `BEGIN/COMMIT` al aprobar y `ROLLBACK` ante fallos.
- `apps/api/src/modules/payments/payments.controller.spec.ts`: Verifica el bloqueo de peticiones sin credenciales (`UnauthorizedException`) y la extracción de identidad desde tokens JWT.

---

## 3. Listado de Archivos Creados y Modificados

### Archivos Nuevos

- `database/migrations/0011_payments_transfers.sql` — Esquema de tabla `payment_transfers` e índices.
- `apps/api/src/modules/payments/payments.dto.ts` — Contratos de entrada y validación.
- `apps/api/src/modules/payments/payments.service.ts` — Lógica transaccional y manejo de comprobantes binarios.
- `apps/api/src/modules/payments/payments.controller.ts` — Endpoints REST y documentación OpenAPI.
- `apps/api/src/modules/payments/payments.module.ts` — Módulo NestJS de pagos.
- `apps/api/src/modules/payments/payments.service.spec.ts` — Pruebas unitarias del servicio.
- `apps/api/src/modules/payments/payments.controller.spec.ts` — Pruebas unitarias del controlador.
- `apps/api/src/services/payments.module.ts` — Módulo raíz del microservicio con `InternalServiceGuard`.
- `apps/api/src/payments-main.ts` — Punto de entrada del servidor HTTP en puerto `4005`.
- `apps/service-payments/package.json` y `apps/service-payments/index.cjs` — Paquete del workspace para despliegue.

### Archivos Modificados

- `apps/api/src/infrastructure/services/service-client.ts` — Registro del puerto `payments: 4005` en `servicePorts`.
- `apps/api/src/infrastructure/services/domain-proxy.controller.ts` — Enrutamiento de `/api/v1/payments/*` y reenvío de cabecera `authorization`.
- `apps/api/src/infrastructure/services/remote-services.ts` — Cliente tipado `RemotePaymentsService`.
- `apps/api/src/common/http/swagger.ts` — Inclusión de `payments` en el documento OpenAPI centralizado del Gateway.
- `scripts/start-backends.mjs` — Inclusión de `payments-main` en el arranque conjunto de microservicios.

---

## 4. Guía Rápida para el Equipo (Cómo probarlo)

1. **Ejecutar migraciones:** Asegurar que `database/migrations/0011_payments_transfers.sql` se aplique en PostgreSQL (`pnpm db:migrate`).
2. **Configurar entorno:** Verificar en `.env` que `INTERNAL_SERVICE_TOKEN` tenga al menos 32 caracteres y opcionalmente definir `PAYMENTS_SERVICE_URL=http://127.0.0.1:4005`.
3. **Levantar servicios:** Ejecutar `node scripts/start-backends.mjs` para iniciar los 5 microservicios y el Gateway.
4. **Probar en Swagger:** Abrir `http://localhost:4000/api/docs` y revisar la sección **Payments & Transfers**.
5. **Correr pruebas unitarias:** Ejecutar `pnpm --filter @e-sapiens/api test` para validar las suites `payments.service.spec.ts` y `payments.controller.spec.ts`.
