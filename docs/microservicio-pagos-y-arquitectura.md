# Pagos y transferencias

El servicio `payments` usa NestJS y PostgreSQL, y se publica mediante el gateway en `/api/v1/payments`. En local escucha en el puerto 4005; Vercel utiliza un enlace interno entre servicios.

## Seguridad y estado

Los pagos permanecen deshabilitados mientras no exista `PAYMENT_INSTRUCTIONS` con instrucciones oficiales. No se deben inventar datos bancarios.

La identidad se valida con la cookie HttpOnly de sesion JWT y su registro vigente en `lms.sesiones`. Cada solicitud interna requiere `x-internal-service-token`. Las escrituras validan el origen. Solo el administrador general con `commerce.manage` revisa pagos o descarga comprobantes ajenos; el propietario puede descargar los suyos. Nadie aprueba su propia orden.

## Endpoints

| Metodo | Ruta relativa              | Operacion                                                                          |
| ------ | -------------------------- | ---------------------------------------------------------------------------------- |
| POST   | `/orders`                  | Crear orden con `planId` y UUID `operationId`; precio determinado por el servidor. |
| POST   | `/orders/:orderId/receipt` | Registrar referencia bancaria y comprobante.                                       |
| GET    | `/:id/receipt/download`    | Descargar comprobante autorizado.                                                  |
| PATCH  | `/:id/review`              | Confirmar o rechazar, con `decision` y `reason`.                                   |
| GET    | `/my-transfers`            | Consultar transferencias propias.                                                  |
| GET    | `/pending-reviews`         | Consultar pendientes como administrador general.                                   |

Las operaciones reutilizan `lms.ordenes`, `lms.orden_detalles`, `lms.pagos` y sus restricciones. Se ejecutan con un cliente transaccional, bloqueo de filas e idempotencia. La migracion `0011_payments_transfers.sql` incorpora los campos de comprobantes sin reemplazar los datos existentes.

Los comprobantes admiten PDF, PNG o JPEG de hasta **1 MB**, con validacion de Base64 y firma de formato. Solo las rutas de ordenes permiten JSON ampliado (1500 KB); el resto mantiene su limite habitual.

## Verificacion

Aplicar `pnpm db:migrate`, configurar las claves internas y `SESSION_JWT_SECRET`, y ejecutar `pnpm --filter esapiens-api test --runInBand`. Swagger agrega este servicio en `/api/docs-json` y `/api/docs`. Las pruebas de despliegue deben comprobar sesion, permisos, rutas y bloqueo de pagos sin instrucciones.
