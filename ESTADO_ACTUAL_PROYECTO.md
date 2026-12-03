# E-SAPIENS: estado actual

Revisión: **3 de diciembre de 2026**, America/La_Paz. Rama publicada: **main**. Integración del equipo: [PR #26](https://github.com/KevinTapiaAli/E-SAPIENS/pull/26), commit `d1401e1` (incluye #19, #20, #24 y #25). Este informe sustituye el estado local del 23 de noviembre; las fases anteriores son evidencia historica.

## Entorno publicado

| Componente    | Estado                                                           |
| ------------- | ---------------------------------------------------------------- |
| Web y acceso  | https://e-sapiens-web.vercel.app/login                           |
| Swagger       | https://e-sapiens-web.vercel.app/api/docs                        |
| Código        | main, GitHub; controles CI antes de integrar                     |
| Ejecución     | Node.js 24.21.0; pnpm 10.34.5                                    |
| Backend       | Gateway + identidad, académico, contenido, analítica y pagos     |
| Persistencia  | PostgreSQL en Neon; Redis para controles de acceso               |
| Base de datos | Migraciones hasta 0013; incluye comprobantes y acceso individual |

## Funciones por perfil

- **Estudiante:** materias, entregas, evaluaciones, notas, progreso, cárdex, solicitudes y calendario.
- **Docente:** gestión de materias asignadas, materiales, tareas, evaluaciones, acceso individual, seguimiento e informes Excel.
- **Dirección académica:** personas, asignaciones, inscripciones, solicitudes y seguimiento; sin administración financiera.
- **Administración general:** supervisión y administración de directores, ademas de los permisos financieros.

Navegación, búsqueda y ayuda respetan el perfil. El calendario se abre con el puntero en escritorio y con un toque en móvil; permite navegar a las actividades.

## Verificación del despliegue integrado

En la integración #26 se aprobaron CI, tipos, lint y pruebas con PostgreSQL. Sobre Vercel se comprobaron login y permisos de los cuatro perfiles, informes y exportación Excel docente, progreso del estudiante, Swagger, calendario y navegacion móvil. Las migraciones conservaron identificadores y contraseñas de las cuentas existentes.

Esta revision incorpora pruebas adicionales del servicio de pagos; su resultado se registra en CI y en la PR correspondiente. Un resultado de CI no sustituye la comprobación del dominio publicado.

## Límites vigentes

- **Pagos reales deshabilitados:** falta `PAYMENT_INSTRUCTIONS` oficial. No se han procesado transferencias bancarias reales. Las pruebas financieras usan datos ficticios y transacciones revertidas en PostgreSQL de prueba.
- Las cuentas de demostración conservan sus credenciales; no se incluyen en el repositorio. La migración a JWT exige volver a ingresar si la sesión anterior era opaca.
- Los documentos FASE_1 a FASE_4 describen etapas históricas; no son el estado de producción actual.
- El proyecto Vercel vacío `esapiens-team-integration-20261202` se conserva por indicación del propietario. La aplicación usa `e-sapiens-web`.
- No se reescribe el historial de los colaboradores. Solo se eliminan ramas cuya punta ya este contenida en main y que no tengan PR abiertas; main, develop y ramas no integradas se conservan.

Consultar [README](README.md) para el resumen y [MANUAL_TECNICO](MANUAL_TECNICO.md) para detalles de operación.
