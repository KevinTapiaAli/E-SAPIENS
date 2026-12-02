# E-SAPIENS — Guía de demostración para la presentación final

Esta guía describe los recorridos de la demo con cuentas ficticias. La arquitectura, el arranque reproducible y los resultados de validación están en la [entrega final](docs/ENTREGA_FINAL.md). Los [resultados de la fase 4](FASE_4_ASISTENTE_CIERRE.md) conservan el historial de esa fase.

## Preparar la sesión

1. Abrir Docker Desktop y el proyecto en VS Code. Conservar el volumen y la base existentes. La instalación utiliza el proyecto `esapiens_demo_local`, PostgreSQL `127.0.0.1:55433/esapiens_demo_local` y Redis `127.0.0.1:56379`.
2. Consultar `CREDENCIALES_DEMO_LOCAL.txt` localmente. Contiene 20 cuentas ficticias: un administrador general, un administrador, tres docentes y quince estudiantes. No proyectar contraseñas ni añadir el archivo a Git. Usar una cuenta por perfil y cerrar sesión al cambiar, o utilizar perfiles de navegador separados.
3. Si ya están activos frontend y backend de esta copia, conservarlos. Para arrancarlos desde la raíz con sus compilaciones existentes:

   ```powershell
   .\scripts\dev-demo.ps1
   ```

4. El script selecciona Node 24.21.0 desde `%LOCALAPPDATA%\E-Sapiens\node-v24.21.0-win-x64`, si está instalado, y ejecuta `pnpm.cmd demo:start`. El proyecto requiere Node `>=24.15.0 <25` y pnpm 10.34.5. Si cambió código, seleccionar Node 24 en la terminal y ejecutar `pnpm.cmd build` antes de arrancar. Para trabajo con recarga, utilizar `pnpm.cmd dev`.
5. Comprobar la disponibilidad en http://localhost:4100/api/v1/health/ready antes de iniciar el recorrido. El gateway usa 4100; **no detener la aplicación ajena del puerto 4000**. Un formulario de login visible no demuestra por sí solo que los servicios estén listos.

Para reiniciar la demo existente, ejecutar `pnpm.cmd demo:start`. En una instalación nueva, preparar la infraestructura y ejecutar la semilla con la base aislada `esapiens_demo_local`. [Pasos y comprobación de destino](docs/ENTREGA_FINAL.md#arranque-en-host)

Para el arranque completamente contenerizado, seguir la [guía Docker Desktop](docs/ENTREGA_FINAL.md#demo-completa-con-docker-desktop). La web usa `127.0.0.1:13000` y Swagger usa `127.0.0.1:14100`. Cada arranque conserva su propia base y origen de sesión.

## Ensayo de las incidencias 9B

Usar una copia ficticia migrada con `pnpm.cmd db:prepare` y verificar su base antes de crear registros. Ejecutar `pnpm.cmd build` y `pnpm.cmd demo:start` con el destino aislado configurado en privado. [Correcciones de la Orden 9B](docs/ENTREGA_FINAL.md#correcciones-de-la-orden-9b)

1. Con EST, abrir [Oferta e inscripciones](http://localhost:3000/portal/estudiante/oferta#solicitudes) y enviar una solicitud en una materia publicada sin matrícula. Mostrar la confirmación y recargar. Con DOC asignado, abrir [Solicitudes](http://localhost:3000/portal/docente/inscripciones) y rechazar con un motivo ficticio. Volver a EST, consultar el motivo y reenviar. Aprobar desde la fila que volvió a la cola docente.
2. Desde el [catálogo](http://localhost:3000/cursos), abrir una materia con planes ficticios y comparar su precio con [Planes y mis compras](http://localhost:3000/portal/estudiante/pagos#planes) de EST. En la copia aislada con pagos habilitados, crear una orden de prueba y comprobar su importe histórico tras actualizar el plan.
3. Con DOC, abrir [Mis aulas](http://localhost:3000/portal/docente/cursos), elegir una materia y seleccionar **Gestionar acceso** desde el material, la tarea o el seguimiento. Elegir una matrícula con autorización vigente al módulo y compartir un recurso en borrador. Con EST, abrir el recurso. En una tarea vencida, consultar el estado del plazo de entrega.
4. Abrir Ayuda y escribir `como actualizo el modulo del estudiante`. Elegir la opción de acceso que ofrece el perfil. Repetir el recorrido a 360 px y comprobar el campo de consulta, Enviar, Calendario y el menú.

## Recorrido sugerido

### 1. Sitio público y acceso

Abrir [inicio](http://localhost:3000), [catálogo](http://localhost:3000/cursos) y [biblioteca](http://localhost:3000/biblioteca). Buscar una materia de contabilidad y abrir su temario. Iniciar sesión desde [login](http://localhost:3000/login) con una cuenta ficticia aprobada. El rol y los permisos de la cuenta determinan los accesos.

### 2. Administración y barra lateral

En [administración](http://localhost:3000/portal/administrador), abrir **Resumen** y **Pendientes**. Elegir Contabilidad Básica I y abrir una semana o un estado de matrículas para consultar el conjunto exacto. En [Dirección](http://localhost:3000/portal/administrador/direccion), el administrador general puede dar de alta a un director académico. Las solicitudes de inscripción pendientes llevan a su bandeja, donde administración consulta y el docente asignado decide.

Contraer y expandir la barra de escritorio. Abrir dos grupos de forma independiente y navegar a otra sección para mostrar que la preferencia permanece. La sección activa conserva su indicador; en modo compacto los iconos mantienen nombres accesibles. En móvil se utiliza el menú superpuesto. Cambiar entre Gestión académica y Aula virtual sin cerrar sesión.

| Sección administrativa                                                          | Qué mostrar                                                                                       |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| [Usuarios](http://localhost:3000/portal/administrador/usuarios)                 | Buscar, filtrar estudiantes y descargar su Excel; el archivo respeta los filtros.                 |
| [Docentes y asignaciones](http://localhost:3000/portal/administrador/docentes)  | Perfiles, especialidades, asignaciones y descarga de docentes en Excel.                           |
| [Materias y temarios](http://localhost:3000/portal/administrador/cursos)        | Las cinco materias de contabilidad, módulos y contenidos.                                         |
| [Inscripciones](http://localhost:3000/portal/administrador/inscripciones)       | Solicitudes académicas y sus estados.                                                             |
| [Matrículas y acceso](http://localhost:3000/portal/administrador/matriculas)    | Relaciones estudiante–materia y permisos de acceso a módulos.                                     |
| [Solicitudes de cuenta](http://localhost:3000/portal/administrador/solicitudes) | Revisión de cuentas pendientes, si el usuario tiene `identity.review`.                            |
| [Pagos y planes](http://localhost:3000/portal/administrador/pagos)              | Referencias y revisión manual, si el usuario tiene `commerce.manage`. No existe cobro automático. |

No ejecutar aprobaciones o cambios de estado durante la muestra si solo se pretende consultar. La aprobación de cuenta, inscripción, matrícula y acceso al módulo son controles distintos.

### 3. Centro de Datos y archivos

Abrir [Centro de Datos](http://localhost:3000/portal/administrador/datos) y seleccionar **Materias**. Aplicar materias publicadas, cambiar el orden por Nombre y descargar el CSV con esos filtros. En móvil, desplegar una ficha. El período se aplica a actividad, tráfico e informe de solicitudes. Los indicadores de pendientes operativos representan el estado vigente.

Abrir un Excel descargado para comprobar encabezados, filtros y columnas. Administración puede exportar docentes y estudiantes; docencia exporta únicamente estudiantes de sus materias autorizadas. Los archivos contienen la información permitida por el perfil, sin habilitar acceso a otras personas mediante la descarga.

### 4. Docente

Entrar en [portal docente](http://localhost:3000/portal/docente) con DOC. En **Entregas por revisar**, aplicar materia y fechas, comparar los estados con la tabla y exportar el Excel. Abrir una fila desde seguimiento y continuar por **Mis aulas**.

Recorrer Materiales, Tareas, Entregas y Evaluaciones. Abrir una entrega con calificación y otra pendiente; diferenciar comentarios de nota. Consultar **Mis estudiantes** y el avance. Usar **Exportar estudiantes a Excel** desde el listado docente para mostrar el alcance de sus materias.

Los formularios de tareas y evaluaciones indican errores junto al campo, muestran el guardado y bloquean envíos simultáneos. Solo publicar o calificar si se desea conservar ese cambio real en la demo. Ante un fallo se conserva el texto cuando el flujo lo permite; no se modificaron las reglas de notas ni intentos.

### 5. Estudiante

Entrar en [portal estudiante](http://localhost:3000/portal/estudiante) con EST. Abrir **Continuar estudiando**. Comparar el avance de una materia con **Mi progreso**, consultar una nota en **Mi cárdex** y mostrar Ayuda en ancho móvil. Las calificaciones recientes incluyen la escala y la fecha.

En Gestión académica, mostrar **Inscribirme**, las solicitudes y **Planes y mis compras**. Las solicitudes no activan por sí solas una matrícula. Un módulo puede requerir autorización vigente o completar lecciones anteriores; respetar esas condiciones durante el recorrido.

### 6. Agenda y descarga iCalendar

Cada perfil dispone de `/portal/{perfil}/agenda`, con `administrador`, `docente` o `estudiante`. En escritorio, pasar el puntero por **Calendario** o enfocarlo y pulsar Espacio. En móvil, tocar **Calendario**. Las actividades con destino abren su ficha directamente. **Ver agenda completa** lleva a las siguientes opciones.

- Mes, semana y próximos 30 días, navegación a hoy y selección de mes/año.
- Día seleccionado, tipos y colores, filtros, cantidades y pendientes.
- Detalle del evento y enlace a su actividad autorizada.
- Recordatorios personales y descarga del período/filtro en `.ics`.

Para la demo conservada, mostrar tareas y recordatorios. El filtro de clases queda vacío porque la semilla carece de clases programadas. En las evaluaciones, la agenda presenta la fecha de registro y, cuando existe un intento propio en curso, su vencimiento real.

Los feriados informativos nacionales de Bolivia proceden de [Nager.Date v4](https://github.com/nager/Nager.Date/blob/main/doc/examples/rest-api.md): `https://nagerholidays.com/api/v4/Holidays/BO/{year}`. Se consultan desde el servidor, con validación, timeout de 2,5 segundos y caché por año. Los nombres se conservan tal como los entrega el proveedor; no se garantiza cobertura completa ni se añaden feriados inventados. Si falla la consulta, permanecen los eventos internos. No se reprograman clases ni entregas automáticamente.

Descargar el `.ics` del período actual. Usa horas UTC para eventos con hora, fechas de día completo y UID estables; incluye únicamente eventos autorizados. No ofrece sincronización bidireccional ni conexión OAuth con Google. Los detalles técnicos y las validaciones históricas están en [FASE_3_CALENDARIO.md](FASE_3_CALENDARIO.md).

### 7. Asistente E-SAPIENS

Dentro de un portal autenticado, abrir el botón flotante **Ayuda**. El diálogo **Asistente E-SAPIENS** comienza cerrado y se carga cuando se necesita. Elegir una sugerencia, escribir una pregunta con pequeñas diferencias de escritura y abrir el enlace de ayuda permitido para el perfil.

Cambiar entre matrículas, Centro de Datos y una materia docente para revisar las sugerencias de contexto disponibles. Probar una consulta no reconocida y reiniciar la conversación. La ayuda usa una base local de preguntas frecuentes verificadas: no es inteligencia generativa, no envía conversaciones a servicios externos, no consulta notas privadas ni ejecuta aprobaciones, entregas o calificaciones. Los permisos del servidor siguen vigentes al abrir cualquier enlace.

## Direcciones de servicios

| Servicio              | Dirección                                         |
| --------------------- | ------------------------------------------------- |
| Frontend              | http://localhost:3000                             |
| Login                 | http://localhost:3000/login                       |
| Swagger principal     | http://localhost:4100/api/docs                    |
| OpenAPI principal     | http://localhost:4100/api/docs-json               |
| Salud conjunta        | http://localhost:4100/api/v1/health/ready         |
| Contenido             | http://127.0.0.1:4001/api/docs                    |
| Analítica             | http://127.0.0.1:4002/api/docs                    |
| Identidad             | http://127.0.0.1:4003/api/docs                    |
| Académico             | http://127.0.0.1:4004/api/docs                    |
| Agenda administrativa | http://localhost:3000/portal/administrador/agenda |
| Agenda docente        | http://localhost:3000/portal/docente/agenda       |
| Agenda estudiante     | http://localhost:3000/portal/estudiante/agenda    |

El gateway y los cuatro servicios HTTP internos son los cinco procesos backend existentes. No se añadieron servicios para el asistente. Swagger documenta operaciones reales: sus escrituras pueden modificar datos. No mostrar claves internas, cookies ni contraseñas en la presentación.

## Cierre y límites

Las mejoras de rendimiento se midieron en la fase 1 sobre la base local y con una muestra pequeña. Se redujeron consultas y algunas medianas, pero la mediana HTML del Centro de Datos no mejoró en aquella serie. No se extrapolan esos resultados a carga concurrente o producción. Consultar [FASE_1_ESTABILIZACION.md](FASE_1_ESTABILIZACION.md).

Las pruebas históricas de las fases 2 y 3 incluyen tipos, compilación, autorización, PostgreSQL y comprobaciones HTTP; sus resultados no sustituyen una ejecución nueva. La validación de integración final y cualquier pendiente real están en el informe de fase 4. Si no hay navegador conectado, las comprobaciones controladas de componentes y las peticiones HTTP no certifican foco real, consola de hidratación ni la presentación a 360, 768 y 1440 px; revisar esos tamaños manualmente antes de proyectar.

Mantener abierta la terminal supervisada durante la muestra. Al terminar, `Ctrl+C` detiene la web y los backend; los datos de Docker permanecen. Las cuentas ficticias y sus contraseñas son exclusivas de la base local y deben reemplazarse o desactivarse después de la demostración. No publicar la configuración privada ni los archivos de `.tmp/`.
