# language: es
Característica: RF-02 · Acceso por perfil y sesión
  Como usuario aprobado de la institución,
  quiero iniciar sesión y entrar al portal de mi perfil,
  para usar solo las funciones que me corresponden.

  Escenario: Una cuenta aprobada entra a su portal
    Dada una cuenta aprobada con perfil estudiante
    Cuando inicia sesión con credenciales correctas
    Entonces recibe una cookie de sesión HttpOnly con un JWT
    Y puede abrir su portal de estudiante
    Pero GET /api/v1/identity/dashboard/docente responde 403

  Escenario: Intentos reiterados con credenciales incorrectas
    Dada una dirección de correo sin credenciales válidas
    Cuando envía 10 intentos de inicio de sesión fallidos
    Entonces cada intento responde 401
    Y el undécimo intento responde 429 con el código "AUTH_RATE_LIMITED"

  Escenario: Una sesión revocada pierde el acceso
    Dada una sesión docente activa
    Cuando la sesión se revoca o el usuario queda suspendido
    Entonces GET /api/v1/identity/me responde 401
