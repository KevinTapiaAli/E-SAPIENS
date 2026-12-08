// Reglas compartidas por los formularios de contraseña; sin dependencias para
// poder probarlas directamente con node --test.
export const PASSWORD_MIN_LENGTH = 15;
export const PASSWORD_MAX_LENGTH = 128;
export const RESET_REASON_MIN_LENGTH = 3;
export const RESET_REASON_MAX_LENGTH = 300;
export const FORCED_PASSWORD_PATH = "/cambiar-contrasena";

const lengthOk = (value: string) =>
  value.length >= PASSWORD_MIN_LENGTH && value.length <= PASSWORD_MAX_LENGTH;

/** Devuelve el primer error del formulario "Cambiar contraseña" o null. */
export function validatePasswordChange(input: {
  current: string;
  next: string;
  confirm: string;
}): string | null {
  if (!lengthOk(input.current))
    return `La contraseña actual debe tener entre ${PASSWORD_MIN_LENGTH} y ${PASSWORD_MAX_LENGTH} caracteres.`;
  if (!lengthOk(input.next))
    return `La nueva contraseña debe tener entre ${PASSWORD_MIN_LENGTH} y ${PASSWORD_MAX_LENGTH} caracteres.`;
  if (input.next === input.current)
    return "La nueva contraseña debe ser distinta de la actual.";
  if (input.next !== input.confirm)
    return "La confirmación no coincide con la nueva contraseña.";
  return null;
}

/** Mensaje en español para una respuesta fallida de POST /identity/password. */
export function passwordChangeError(
  status: number,
  code: string | undefined,
  fallback: string,
): string {
  if (code === "CURRENT_PASSWORD_INVALID")
    return "La contraseña actual no es correcta.";
  if (code === "PASSWORD_UNCHANGED")
    return "La nueva contraseña debe ser distinta de la actual.";
  if (code === "VALIDATION_ERROR")
    return `Revisa los campos: las contraseñas deben tener entre ${PASSWORD_MIN_LENGTH} y ${PASSWORD_MAX_LENGTH} caracteres.`;
  if (code === "PASSWORD_CHANGED")
    return "Tu contraseña cambió mientras se procesaba la solicitud. Vuelve a intentarlo.";
  if (status === 429)
    return "Demasiados intentos. Espera 15 minutos antes de volver a intentarlo.";
  if (status === 401) return "Tu sesión venció. Inicia sesión nuevamente.";
  if (status >= 500)
    return "No pudimos cambiar tu contraseña. Intenta nuevamente en unos momentos.";
  return fallback;
}

/** Mensaje en español para una respuesta fallida del restablecimiento. */
export function passwordResetError(
  status: number,
  code: string | undefined,
  fallback: string,
): string {
  if (code === "VALIDATION_ERROR")
    return `El motivo debe tener entre ${RESET_REASON_MIN_LENGTH} y ${RESET_REASON_MAX_LENGTH} caracteres.`;
  if (code === "ACCOUNT_PROTECTED")
    return "Este perfil solo puede gestionarlo un administrador general.";
  if (code === "OWN_PASSWORD_RESET_FORBIDDEN")
    return "No puedes restablecer tu propia contraseña. Cámbiala desde Mi cuenta.";
  if (code === "ACCOUNT_NOT_APPROVED")
    return "Solo se puede restablecer la contraseña de una cuenta aprobada.";
  if (code === "ACCOUNT_NOT_FOUND") return "La cuenta ya no existe.";
  if (status === 401) return "Tu sesión venció. Inicia sesión nuevamente.";
  if (status === 403)
    return "Tu cuenta no tiene permiso para restablecer contraseñas.";
  if (status >= 500)
    return "No pudimos restablecer la contraseña. Intenta nuevamente en unos momentos.";
  return fallback;
}

/** Recorta y une espacios, como lo hace la API antes de validar el motivo. */
export function normalizeReason(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function isValidResetReason(value: string): boolean {
  const reason = normalizeReason(value);
  return (
    reason.length >= RESET_REASON_MIN_LENGTH &&
    reason.length <= RESET_REASON_MAX_LENGTH
  );
}

/**
 * Misma jerarquía que la API: identity.manage, nunca la propia cuenta ni el
 * administrador general, directores solo por el administrador general y solo
 * cuentas aprobadas.
 */
export function canResetPassword(
  actor: { id: string; roles: string[]; permissions: string[] },
  person: { id: string; roles: string[]; status: string },
): boolean {
  return (
    actor.permissions.includes("identity.manage") &&
    person.id !== actor.id &&
    person.status === "aprobado" &&
    person.roles.length > 0 &&
    !person.roles.includes("administrador_general") &&
    (!person.roles.includes("administrador") ||
      actor.roles.includes("administrador_general"))
  );
}

/**
 * Destino obligatorio según la sesión: mientras deba cambiar la contraseña
 * solo puede estar en la pantalla de cambio; sin esa obligación, la pantalla
 * de cambio lo devuelve al portal. null = puede quedarse.
 */
export function passwordGate(
  user: { mustChangePassword?: boolean },
  area: "portal" | "change",
): string | null {
  if (user.mustChangePassword === true)
    return area === "change" ? null : FORCED_PASSWORD_PATH;
  return area === "change" ? "/portal" : null;
}

/** Destino tras un login correcto, a partir del cuerpo de la respuesta. */
export function loginDestination(body: unknown): string {
  return body &&
    typeof body === "object" &&
    "mustChangePassword" in body &&
    body.mustChangePassword === true
    ? FORCED_PASSWORD_PATH
    : "/portal";
}

/** Contraseña temporal válida en la respuesta del restablecimiento. */
export function readTemporaryPassword(body: unknown): string | null {
  return body &&
    typeof body === "object" &&
    "temporaryPassword" in body &&
    typeof body.temporaryPassword === "string" &&
    /^[A-Za-z2-9]{16,20}$/.test(body.temporaryPassword)
    ? body.temporaryPassword
    : null;
}
