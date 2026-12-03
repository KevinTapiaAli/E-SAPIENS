# E-SAPIENS

LMS para estudiantes, docentes, dirección académica y administración general. Incluye materias, tareas, evaluaciones, calificaciones, inscripciones, calendario y reportes con permisos por perfil.

**Web:** https://e-sapiens-web.vercel.app ? **Acceso:** https://e-sapiens-web.vercel.app/login ? **Swagger:** https://e-sapiens-web.vercel.app/api/docs

## Arquitectura

- **Frontend:** Next.js, React y TypeScript.
- **Backend:** NestJS; un gateway y cinco servicios de dominio: identidad, académico, contenido, analítica y pagos.
- **Datos:** PostgreSQL en Neon y Redis. Migraciones versionadas; el gateway no consulta SQL directamente.
- **Despliegue:** Vercel Services y GitHub Actions. Sesion JWT en cookie HttpOnly, revocación en base de datos y permisos por recurso.

## Instalación en otra computadora

**Requisito obligatorio: Node.js 24, versión >=24.15.0 y <25; referencia del proyecto: 24.21.0. Node 22 no es compatible.** Usar **pnpm 10.34.5**, PostgreSQL y Redis; Docker Compose permite preparar las dependencias locales.

```sh
node --versión
pnpm --versión
git clone https://github.com/KevinTapiaAli/E-SAPIENS.git
cd E-SAPIENS
pnpm install --frozen-lockfile
pnpm setup:demo
pnpm dev
```

`setup:demo` prepara el entorno ficticio local; requiere Docker disponible. No usarlo sobre Neon ni sobre datos empresariales. Para configuración manual, variables de entorno y migraciones consulta el [manual técnico](MANUAL_TECNICO.md#instalaci?n-en-otra-computadora). No publicar archivos `.env` ni credenciales de demostración.

## Verificación

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm --dir apps/api test:cov:ci
pnpm build
```

Las pruebas de integración requieren PostgreSQL y Redis **locales/de prueba** con el esquema preparado; CI los crea de forma aislada. No ejecutar pruebas financieras sobre la base desplegada.

## Estado y demostración

- [Estado vigente y límites](ESTADO_ACTUAL_PROYECTO.md).
- [Recorrido de demostración](GUIA_DEMOSTRACION_FINAL.md).
- [Manual técnico completo](MANUAL_TECNICO.md): instalacion, API y operación.
- [Servicio de pagos](docs/microservicio-pagos-y-arquitectura.md).

Los pagos reales permanecen deshabilitados hasta recibir instrucciones bancarias oficiales. Los datos ficticios sirven para demostraciones; no certifican aptitud para operación empresarial con datos reales.

Los aportes se integran mediante ramas y PR revisadas. Se conserva la autoría y el historial original, aunque algunos commits tengan títulos genéricos; la descripción de cada PR explica el cambio y su validación.
