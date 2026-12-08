# language: es
Característica: RF-02 · Gestión de contraseñas
  Como usuario aprobado de la institución,
  quiero cambiar mi contraseña y, si la olvido, recibir de la administración una temporal,
  para recuperar el acceso sin compartir mi contraseña y cerrando las sesiones que no controlo.

  Antecedentes:
    Dado que las contraseñas deben tener entre 15 y 128 caracteres
    Y que toda escritura exige el origen de la aplicación y una sesión válida

  Escenario: Un usuario cambia su propia contraseña
    Dada una cuenta aprobada con dos sesiones abiertas
    Cuando envía POST /api/v1/identity/password con su contraseña actual y una nueva distinta
    Entonces el servidor responde 204
    Y la nueva contraseña queda guardada con Argon2id
    Y la otra sesión queda revocada
    Pero la sesión desde la que hizo el cambio sigue activa

  Escenario: La contraseña actual es incorrecta
    Dada una cuenta aprobada con sesión activa
    Cuando envía POST /api/v1/identity/password con una contraseña actual incorrecta
    Entonces el servidor responde 400 con el código "CURRENT_PASSWORD_INVALID"
    Y la sesión no se cierra

  Escenario: La nueva contraseña es igual a la actual o tiene una longitud inválida
    Dada una cuenta aprobada con sesión activa
    Cuando envía una nueva contraseña igual a la actual
    Entonces el servidor responde 400 con el código "PASSWORD_UNCHANGED"
    Y una contraseña de 14 o de 129 caracteres responde 400 con el código "VALIDATION_ERROR"

  Escenario: Intentos de cambio limitados
    Dada una cuenta aprobada con sesión activa
    Cuando envía 10 intentos de cambio con una contraseña actual incorrecta
    Entonces cada intento responde 400
    Y el undécimo intento responde 429 con el código "AUTH_RATE_LIMITED" y la cabecera Retry-After

  Escenario: La administración restablece la contraseña de una cuenta
    Dado un director académico con el permiso "identity.manage"
    Y una cuenta de estudiante aprobada con una sesión abierta
    Cuando envía POST /api/v1/identity/accounts/{id}/password-reset con un motivo
    Entonces el servidor responde 200 con "temporaryPassword" una sola vez y Cache-Control "no-store"
    Y la contraseña anterior deja de funcionar
    Y todas las sesiones de esa cuenta quedan revocadas
    Y se registra quién la restableció y el motivo, sin la contraseña ni su hash

  Escenario: La jerarquía protege el restablecimiento
    Dado un director académico con el permiso "identity.manage"
    Cuando intenta restablecer la contraseña del administrador general
    Entonces el servidor responde 403 con el código "ACCOUNT_PROTECTED"
    Y restablecer su propia cuenta responde 403 con el código "OWN_PASSWORD_RESET_FORBIDDEN"
    Y un docente sin "identity.manage" recibe 403 con el código "INSUFFICIENT_PERMISSION"
    Y una cuenta suspendida o pendiente responde 409 con el código "ACCOUNT_NOT_APPROVED"

  Escenario: Cambio obligatorio después de un restablecimiento
    Dada una cuenta cuya contraseña restableció la administración
    Cuando inicia sesión con la contraseña temporal
    Entonces GET /api/v1/identity/me responde 200 con "mustChangePassword" verdadero
    Y cualquier otra ruta protegida responde 403 con el código "PASSWORD_CHANGE_REQUIRED"
    Y la web solo muestra la pantalla de cambio de contraseña o permite cerrar sesión
    Cuando cambia la contraseña con POST /api/v1/identity/password
    Entonces "mustChangePassword" pasa a falso y recupera el acceso a su portal
