# Producción: migración 0014 y asistencias de demo

Guía paso a paso para aplicar `database/migrations/0014_estado_asistencia.sql` en la base Neon de producción y cargar las asistencias de la demo ficticia `[DEMO]`. Está pensada para hacerlo por primera vez desde Windows, con **PowerShell** o **Git Bash**. Siga los pasos en orden y no avance si una comprobación no da el resultado esperado.

**Qué cambia la migración 0014.** Agrega a `lms.asistencias` las columnas `estado` (`presente`, `tarde`, `ausente` o `justificado`, con valor por defecto `presente`) y `justificacion` (texto, obligatorio solo para `justificado`). Los registros existentes quedan como `presente`, por lo que la versión que hoy atiende producción sigue funcionando con la base ya migrada. Por eso se migra **antes** de fusionar.

**Cómo funciona el migrador.** `pnpm db:migrate` aplica **todas** las migraciones pendientes, por orden de nombre, en **una sola transacción**: si una falla, no queda nada aplicado. También rechaza una migración ya aplicada cuyo archivo cambió (checksum).

## Antes de empezar

- Git, Node 24 y pnpm 10 instalados; el repositorio clonado. En PowerShell se usa `pnpm.cmd` (evita el bloqueo de scripts `.ps1`); en Git Bash, `pnpm`.
- Acceso a la consola de Neon (<https://console.neon.tech>) del proyecto de producción y a GitHub y Vercel.
- El archivo privado `CREDENCIALES_DEMO_DESPLEGADA.txt` con las claves de las cuentas `[DEMO]` que ya existen en producción (paso f). Nunca se sube a Git: `.gitignore` lo excluye.
- No pegue la URL de la base, contraseñas ni el archivo de credenciales en chats, issues, commits ni capturas.

### URL directa (no pooled) de Neon

Neon entrega dos URL para la misma base:

| Tipo                        | Host de ejemplo                                   | Uso                                    |
| --------------------------- | ------------------------------------------------- | -------------------------------------- |
| Pooled (con PgBouncer)      | `ep-nombre-123456-pooler.us-east-2.aws.neon.tech` | La aplicación en Vercel.               |
| **Directa** (sin `-pooler`) | `ep-nombre-123456.us-east-2.aws.neon.tech`        | **Migraciones y cargas de esta guía.** |

Para obtener la directa: en Neon, abra el proyecto → **Connect** (o **Connection details**) → elija la rama de producción, la base y el rol → **desactive "Connection pooling"** → copie la cadena. Tiene la forma:

```text
postgresql://USUARIO:CLAVE@ep-nombre-123456.us-east-2.aws.neon.tech/neondb?sslmode=require
```

Si Neon está vinculado por la integración de Vercel, la misma cadena suele estar en Vercel → proyecto `e-sapiens-web` → **Settings → Environment Variables** → `DATABASE_URL_UNPOOLED` (entorno Production). Confirme que el host **no** contiene `-pooler` y que termina en `?sslmode=require`. Anote aparte el **host** (lo que va entre `@` y `/`) y el **nombre de la base** (lo que va entre `/` y `?`, normalmente `neondb`); se usan en el paso f.

## a) Respaldo en Neon

1. Anote la **hora actual en UTC** (por ejemplo, `2026-12-04 12:00 UTC`). Sirve para restaurar a ese instante si fuera necesario.
2. En la consola de Neon, abra el proyecto → **Branches** → **New branch** (o **Create branch**).
3. **Parent branch:** la rama de producción (la que usa Vercel, normalmente `main` o `production`). **Include data up to:** _Current point in time_ (o _Head_). **Name:** `respaldo-antes-0014-AAAAMMDD`. No hace falta crearle un compute.
4. Pulse **Create** y compruebe que la rama aparece en la lista con fecha de hoy.
5. Si su consola ofrece **Backup & Restore → Create snapshot** (restore point), cree también uno con el mismo nombre. Es opcional: la rama del punto 3 ya es una copia completa.

La rama de respaldo no afecta a producción ni a Vercel; solo ocupa uno de los cupos de ramas del plan.

## b) Comprobación previa de SOLO LECTURA

**Opción 1, sin instalar nada (recomendada):** en Neon → **SQL Editor**, elija la rama de **producción** y la base, y ejecute:

```sql
SELECT name, applied_at FROM lms.schema_migrations ORDER BY name;

SELECT column_name FROM information_schema.columns
WHERE table_schema = 'lms' AND table_name = 'asistencias'
  AND column_name IN ('estado', 'justificacion');
```

Son consultas `SELECT`: no modifican datos. Además, despiertan el compute de Neon, lo que evita un tiempo de espera en el paso c.

**Opción 2, desde la terminal** (abra la terminal en la carpeta del repositorio, con `pnpm install` ya hecho). Primero defina `DATABASE_URL` con la URL **directa**:

PowerShell (comillas simples, para que `$` u otros signos de la clave no se interpreten):

```powershell
$env:DATABASE_URL = 'postgresql://USUARIO:CLAVE@ep-nombre-123456.us-east-2.aws.neon.tech/neondb?sslmode=require'
```

Git Bash:

```bash
export DATABASE_URL='postgresql://USUARIO:CLAVE@ep-nombre-123456.us-east-2.aws.neon.tech/neondb?sslmode=require'
```

Luego, el mismo comando en ambas terminales. Abre una transacción `READ ONLY`, lista las migraciones y las columnas, y la descarta:

```text
node -e 'const {Client}=require(`./apps/api/node_modules/pg`);const c=new Client({connectionString:process.env.DATABASE_URL});(async function(){await c.connect();await c.query(`BEGIN READ ONLY`);const m=await c.query(`SELECT name,applied_at FROM lms.schema_migrations ORDER BY name`);console.table(m.rows);const k=await c.query(`SELECT column_name FROM information_schema.columns WHERE table_schema=$1 AND table_name=$2 AND column_name=ANY($3)`,[`lms`,`asistencias`,[`estado`,`justificacion`]]);console.log(`Columnas nuevas presentes:`,k.rows.map(function(r){return r.column_name}));await c.query(`ROLLBACK`);await c.end()})()'
```

**Resultado esperado para continuar:**

- La lista termina en `0013_solicitudes_y_acceso_individual.sql` y **no** contiene `0014_estado_asistencia.sql`.
- La consulta de columnas no devuelve filas (`Columnas nuevas presentes: []`).

**Deténgase** si:

- falta alguna migración anterior a `0014` (por ejemplo `0011`, `0012` o `0013`): el migrador también la aplicaría. Revise primero qué hace cada una con el responsable del proyecto;
- `0014` ya aparece o las columnas ya existen: la migración ya está aplicada; salte al paso d para verificarla;
- aparece una migración que no existe en `database/migrations/`: la base tiene un historial distinto; no migre y consulte al responsable.

## c) Aplicar la migración desde `feat/asistencia`, antes de fusionar

En la carpeta del repositorio:

PowerShell:

```powershell
git switch feat/asistencia
git pull --ff-only
pnpm.cmd install --frozen-lockfile
$env:DATABASE_URL = 'postgresql://USUARIO:CLAVE@ep-nombre-123456.us-east-2.aws.neon.tech/neondb?sslmode=require'
pnpm.cmd db:migrate
```

Git Bash:

```bash
git switch feat/asistencia
git pull --ff-only
pnpm install --frozen-lockfile
export DATABASE_URL='postgresql://USUARIO:CLAVE@ep-nombre-123456.us-east-2.aws.neon.tech/neondb?sslmode=require'
pnpm db:migrate
```

`DATABASE_URL` definida en la terminal tiene prioridad sobre la del archivo `.env` local. **Salida esperada:**

```text
Aplicada: 0014_estado_asistencia.sql
Migraciones incrementales verificadas. Datos existentes conservados.
```

Si aparece `Connection terminated due to connection timeout`, el compute de Neon estaba suspendido: repita el comando una vez (o ejecute antes la consulta del paso b). Cualquier otro error deja la base **sin cambios** (la transacción se revierte); no repita el comando sin entender la causa y vea el plan de vuelta atrás.

## d) Verificar la migración y la producción actual

1. Repita la comprobación del paso b. Ahora debe aparecer `0014_estado_asistencia.sql` con la hora de hoy y las columnas `estado` y `justificacion`. Para ver su definición en el SQL Editor:

   ```sql
   SELECT column_name, data_type, is_nullable, column_default
   FROM information_schema.columns
   WHERE table_schema = 'lms' AND table_name = 'asistencias'
     AND column_name IN ('estado', 'justificacion');
   ```

   Esperado: `estado` `text`, `NO`, `'presente'::text`; `justificacion` `text`, `YES`, sin valor por defecto.

2. Disponibilidad de la web actual (todavía sin el merge). Abra en el navegador <https://e-sapiens-web.vercel.app/api/v1/health/ready> o use:

   ```powershell
   Invoke-RestMethod https://e-sapiens-web.vercel.app/api/v1/health/ready
   ```

   ```bash
   curl -s https://e-sapiens-web.vercel.app/api/v1/health/ready
   ```

   Esperado: respuesta `200` con estado `ok` en todos los servicios.

3. En <https://e-sapiens-web.vercel.app/login>, inicie sesión con una cuenta `[DEMO]` de estudiante y abra **Notas y progreso** y el **Cárdex** (Informes). Deben cargar como antes. Cierre sesión.

## e) Fusionar el PR y esperar el deploy de Vercel

1. En GitHub, abra el PR de `feat/asistencia` hacia `main`, espere a que el Quality Gate quede en verde y fusiónelo.
2. En Vercel → proyecto `e-sapiens-web` → **Deployments**, espere a que el despliegue de producción del commit fusionado quede en **Ready**. Anote cuál era el despliegue de producción anterior (por si hay que volver atrás).
3. Repita el health check del paso d.2.

## f) Cargar las asistencias de demo con `db:seed:deployed-demo`

La carga trabaja en una transacción, crea solo datos ficticios `[DEMO]` (cuentas `@esapiens.test`, materias, clases finalizadas y sus asistencias) y no sobrescribe nada que ya exista. Antes de escribir comprueba que el host y la base de `DATABASE_URL` coinciden con los que usted confirma.

**Archivo de credenciales.** `CREDENCIALES_DEMO_DESPLEGADA.txt` debe estar en la **raíz del repositorio** (junto a `package.json`), con las claves actuales de las cuentas `[DEMO]`. Si las cuentas ya existen en producción y el archivo falta o sus claves no coinciden, el script se detiene con `Existe una cuenta demo sin credencial local coincidente; se conserva sin sobrescribir.` y **no cambia nada**. Si el archivo no existe y tampoco las cuentas, el script las crea y escribe el archivo con claves nuevas.

PowerShell:

```powershell
$env:DATABASE_URL = 'postgresql://USUARIO:CLAVE@ep-nombre-123456.us-east-2.aws.neon.tech/neondb?sslmode=require'
$env:DEMO_DATABASE_HOST = 'ep-nombre-123456.us-east-2.aws.neon.tech'
$env:DEMO_DATABASE_NAME = 'neondb'
$env:DEMO_CONFIRM = 'ADD_FICTIONAL_DATA'
$env:APP_URL = 'https://e-sapiens-web.vercel.app'
pnpm.cmd db:seed:deployed-demo
```

Git Bash:

```bash
export DATABASE_URL='postgresql://USUARIO:CLAVE@ep-nombre-123456.us-east-2.aws.neon.tech/neondb?sslmode=require'
export DEMO_DATABASE_HOST='ep-nombre-123456.us-east-2.aws.neon.tech'
export DEMO_DATABASE_NAME='neondb'
export DEMO_CONFIRM='ADD_FICTIONAL_DATA'
export APP_URL='https://e-sapiens-web.vercel.app'
pnpm db:seed:deployed-demo
```

- `DEMO_DATABASE_HOST` y `DEMO_DATABASE_NAME` deben ser **exactamente** el host y la base de `DATABASE_URL`.
- `APP_URL` debe empezar por `https://`; se usa para el enlace de inicio de sesión del archivo de credenciales.

**Salida esperada:** `Demo lista. Credenciales guardadas en CREDENCIALES_DEMO_DESPLEGADA.txt (excluido de Git).` seguida de un resumen con cuentas, materias, matrículas, lecciones, entregas y evaluaciones. Puede ejecutarse otra vez: no duplica datos.

Al terminar, borre las variables de la terminal:

```powershell
Remove-Item Env:DATABASE_URL, Env:DEMO_DATABASE_HOST, Env:DEMO_DATABASE_NAME, Env:DEMO_CONFIRM, Env:APP_URL
```

```bash
unset DATABASE_URL DEMO_DATABASE_HOST DEMO_DATABASE_NAME DEMO_CONFIRM APP_URL
```

## g) Verificación final en producción

Con las cuentas de `CREDENCIALES_DEMO_DESPLEGADA.txt`, en <https://e-sapiens-web.vercel.app/login>:

1. **Docente `[DEMO]`:** menú **Asistencia** → elija una materia → en una clase finalizada o en curso pulse **Registrar** (o **Editar**) → marque _Asistió_, _Llegó tarde_, _No asistió_ o _Justificado_ (con motivo) → **Guardar asistencia**. Debe aparecer la confirmación y el porcentaje de la sesión.
2. **Estudiante `[DEMO]` de esa materia:** menú **Mi asistencia** → debe ver su porcentaje por materia y el detalle de cada clase, con el cambio del paso anterior. Si baja del 80 %, aparece la alerta naranja.
3. En la misma cuenta de estudiante, **Notas y progreso** y el **Cárdex** deben mostrar el mismo porcentaje: (presente + tarde) / (finalizadas − justificadas), o "Sin clases aún" si no hay clases computables.
4. Repita el health check del paso d.2.

## h) Plan de vuelta atrás

| Si falla…                                      | Qué hacer                                                                                                                                                                                                                                                                                                                                                       |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a) Respaldo                                    | No continúe sin respaldo. Reintente la creación de la rama; si el plan no admite más ramas, elimine una rama antigua que no sea de producción o use el snapshot.                                                                                                                                                                                                |
| b) Comprobación                                | No hubo cambios. Corrija la URL (directa, `sslmode=require`) o use el SQL Editor. Si el historial no es el esperado, deténgase.                                                                                                                                                                                                                                 |
| c) Migración con error                         | La transacción se revirtió: la base sigue como antes. Confírmelo con el paso b (no debe figurar `0014`). Guarde el mensaje de error y no fusione el PR.                                                                                                                                                                                                         |
| d) La web actual falla tras migrar             | Restaure la base: Neon → **Branches** → rama de producción → **Restore** (Backup & Restore) → _point in time_ con la hora anotada en el paso a. Neon guarda el estado reemplazado como una rama `_old_…`. Si esa hora ya salió de la ventana de historia del plan, use la rama `respaldo-antes-0014-…` y pida ayuda para apuntar producción a ella. No fusione. |
| e) El deploy falla o la web nueva tiene fallos | En Vercel → **Deployments**, abra el despliegue de producción anterior → **Promote to Production** (Instant Rollback). Después, en GitHub, abra el PR fusionado → **Revert** y fusione el PR de reversión para que `main` vuelva al estado anterior. **No restaure la base:** la versión anterior funciona con las columnas nuevas.                             |
| f) La carga de demo falla                      | La transacción se revirtió y no quedó nada a medias. Si el mensaje es de credenciales, coloque el archivo correcto en la raíz y repita. Si la carga terminó pero los datos no son los esperados, restaure a la hora anotada justo antes del paso f (o a la del paso a, perdiendo también la migración).                                                         |
| g) La verificación final falla                 | Si es solo de datos de demo, vea la fila f. Si es de la aplicación, siga la fila e.                                                                                                                                                                                                                                                                             |

Restaurar la base a un instante anterior **descarta todas las escrituras posteriores** de usuarios reales. Úselo solo si la aplicación no puede funcionar de otro modo.
