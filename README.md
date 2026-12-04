# E-SAPIENS

LMS para estudiantes, docentes, dirección académica y administración general. Incluye materias, tareas, evaluaciones, calificaciones, inscripciones, calendario y reportes con permisos por perfil.

**Web:** https://e-sapiens-web.vercel.app · **Acceso:** https://e-sapiens-web.vercel.app/login · **Swagger:** https://e-sapiens-web.vercel.app/api/docs · [Video demo (5-10 min)](https://drive.google.com/file/d/1aYFc-boiCR80VcOu_0DvrFgph5wojF2P/view?usp=drive_link)

## Arquitectura

- **Frontend:** Next.js, React y TypeScript.
- **Backend:** NestJS; un gateway y cinco servicios de dominio: identidad, académico, contenido, analítica y pagos.
- **Datos:** PostgreSQL en Neon y Redis. Migraciones versionadas; el gateway no consulta SQL directamente.
- **Despliegue:** Vercel Services y GitHub Actions. Sesión JWT en cookie HttpOnly, revocación en base de datos y permisos por recurso.

## Alcance de esta entrega

**Implementado y operativo**

- Catálogo y biblioteca públicos, sin cuenta.
- Identidad con cuatro perfiles con cuenta (estudiante, docente, director académico y administrador general), además del visitante sin cuenta.
- Aula virtual: lecciones, tareas y evaluaciones de opción múltiple calificadas en el servidor.
- Asistencia con cuatro estados: presente, tarde, ausente y justificado.
- Planes y órdenes de pago con verificación manual de comprobantes.
- Centro de Datos con exportación.
- Agenda exportable en `.ics`, con feriados.
- Asistente de ayuda por perfil.

**Fuera del alcance de esta entrega** (previsto en el modelo de datos o como próximo paso)

- Cobro real en línea: los pagos reales están deshabilitados hasta tener instrucciones bancarias oficiales.
- Certificados.
- Notificaciones por correo o mensajería.
- Videoconferencia propia: las clases enlazan a Meet o Zoom.
- Subida de archivos de materiales: se usan enlaces.
- Base de datos separada por servicio.
- Monitoreo con alertas.

## Instalación en otra computadora

**Requisito obligatorio: Node.js 24, versión >=24.15.0 y <25; referencia del proyecto: 24.21.0. Node 22 no es compatible.** Usar **pnpm 10.34.5**, PostgreSQL y Redis; Docker Compose permite preparar las dependencias locales.

```sh
node --version
pnpm --version
git clone https://github.com/KevinTapiaAli/E-SAPIENS.git
cd E-SAPIENS
pnpm install --frozen-lockfile
pnpm setup:demo
pnpm dev
```

`setup:demo` prepara el entorno ficticio local; requiere Docker disponible. No usarlo sobre Neon ni sobre datos empresariales. Para configuración manual, variables de entorno y migraciones consulta el [manual técnico](MANUAL_TECNICO.md#instalación-en-otra-computadora). No publicar archivos `.env` ni credenciales de demostración.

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
- [Manual técnico completo](MANUAL_TECNICO.md): instalación, API y operación.
- [Servicio de pagos](docs/microservicio-pagos-y-arquitectura.md).
- [Evidencias de pruebas](docs/EVIDENCIAS_PRUEBAS.md): seguridad y rendimiento en producción, carga, disponibilidad, respaldo, pruebas automatizadas y responsive sobre `93e2bdb`.

Los pagos reales permanecen deshabilitados hasta recibir instrucciones bancarias oficiales. Los datos ficticios sirven para demostraciones; no certifican aptitud para operación empresarial con datos reales.

Los aportes se integran mediante ramas y PR revisadas. Se conserva la autoría y el historial original, aunque algunos commits tengan títulos genéricos; la descripción de cada PR explica el cambio y su validación.
