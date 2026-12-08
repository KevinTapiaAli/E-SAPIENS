import { NextResponse, type NextRequest } from "next/server";
import {
  contentSecurityPolicy,
  createNonce,
} from "@/shared/security/content-security-policy";

/**
 * Nonce nuevo en cada petición de página: Next.js lo lee de la cabecera CSP de
 * la petición y lo aplica a sus scripts; el layout lo toma de x-nonce.
 */
export function proxy(request: NextRequest) {
  const nonce = createNonce();
  const policy = contentSecurityPolicy(nonce, {
    development: process.env.NODE_ENV === "development",
    https:
      process.env.NODE_ENV === "production" &&
      process.env.APP_URL?.startsWith("https://") === true,
  });
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = {
  matcher: [
    {
      // Sin rutas /api ni recursos estáticos; los prefetch del router (RSC, no
      // documentos) no necesitan nonce.
      source: "/((?!api|_next/static|_next/image|favicon.ico).*)",
      missing: [{ type: "header", key: "next-router-prefetch" }],
    },
  ],
};
