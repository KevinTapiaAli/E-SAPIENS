// CSP estricta por petición (guía oficial de Next.js 16: nonce generado en
// proxy.ts). Todos los recursos de la web son del mismo origen: la API se
// consume por /api, las imágenes por /api o /_next/image, las fuentes son
// locales y blob:/data: solo se usan en descargas y vistas previas de fotos.

/** Valor impredecible y único por petición, como en la guía de Next.js. */
export function createNonce(): string {
  return Buffer.from(crypto.randomUUID()).toString("base64");
}

export function contentSecurityPolicy(
  nonce: string,
  options: { development: boolean; https: boolean },
): string {
  return [
    "default-src 'self'",
    // React usa eval solo en desarrollo para reconstruir pilas de errores.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${options.development ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(options.https ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}
