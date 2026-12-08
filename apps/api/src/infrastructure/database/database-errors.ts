/** Fallos de red al conectar con PostgreSQL (pg los propaga sin envolver). */
const NODE_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'ENOTFOUND',
  'EAI_AGAIN',
]);

/**
 * SQLSTATE de conexión (clase 08), cierre o arranque del servidor (57P01–57P03),
 * demasiadas conexiones (53300) y base inexistente (3D000).
 */
const SQLSTATES = new Set([
  '08000',
  '08001',
  '08003',
  '08004',
  '08006',
  '57P01',
  '57P02',
  '57P03',
  '53300',
  '3D000',
]);

/** Mensajes fijos de pg y pg-pool para conexiones que no llegan a establecerse. */
const CONNECTION_MESSAGES = new Set([
  'timeout exceeded when trying to connect',
  'Connection terminated due to connection timeout',
  'Connection terminated unexpectedly',
  'timeout expired',
]);

export const DATABASE_RETRY_AFTER_SECONDS = 30;

/**
 * true si el error indica que PostgreSQL no está disponible (no un error de la
 * consulta). Recorre cause, driverError (TypeORM) y AggregateError.errors.
 */
export function isDatabaseUnavailable(error: unknown, depth = 0): boolean {
  if (!error || typeof error !== 'object' || depth > 5) return false;
  const candidate = error as {
    code?: unknown;
    message?: unknown;
    cause?: unknown;
    driverError?: unknown;
    errors?: unknown;
  };
  if (
    typeof candidate.code === 'string' &&
    (NODE_CODES.has(candidate.code) || SQLSTATES.has(candidate.code))
  )
    return true;
  if (
    error instanceof Error &&
    typeof candidate.message === 'string' &&
    CONNECTION_MESSAGES.has(candidate.message)
  )
    return true;
  return [
    candidate.cause,
    candidate.driverError,
    ...(Array.isArray(candidate.errors) ? candidate.errors : []),
  ].some((next) => isDatabaseUnavailable(next, depth + 1));
}
