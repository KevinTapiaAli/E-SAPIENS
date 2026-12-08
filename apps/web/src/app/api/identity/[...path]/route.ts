import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { identityConfig, sessionCookie } from "@/features/auth/server";
import {
  forwardProxyError,
  problemResponse,
  proxyHeaders,
  readProxyBody,
} from "@/shared/api/proxy-request";
import { visitorToken } from "@/shared/api/visitor-cookie";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const path = (await context.params).path.join("/");
  if (
    !["login", "logout", "register", "avatar", "password"].includes(path) &&
    !/^accounts\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/(?:review|password-reset)$/i.test(
      path,
    )
  ) {
    return problemResponse(404, "Ruta no disponible.");
  }
  const requestId = randomUUID();
  let configured = false;
  try {
    const { api, origin } = identityConfig();
    configured = true;
    const result = await readProxyBody(
      request,
      origin,
      path === "avatar" ? 65536 : 8192,
      requestId,
    );
    if (result.error) return result.error;
    const upstream = await fetch(`${api}/api/v1/identity/${path}`, {
      method: "POST",
      body: result.body,
      headers: {
        "Content-Type": "application/json",
        "X-Request-Id": requestId,
        Origin: origin,
        Cookie: await sessionCookie(),
        "X-Esapiens-Visitor": visitorToken(request),
      },
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    const response = upstream.ok
      ? new NextResponse(upstream.body, {
          status: upstream.status,
          headers: proxyHeaders(upstream),
        })
      : forwardProxyError(
          upstream,
          "No se pudo completar la solicitud de identidad.",
        );
    for (const cookie of upstream.headers.getSetCookie())
      response.headers.append("Set-Cookie", cookie);
    return response;
  } catch (error) {
    const code = !configured
      ? "IDENTITY_CONFIGURATION_ERROR"
      : error instanceof Error && error.name === "TimeoutError"
        ? "IDENTITY_GATEWAY_TIMEOUT"
        : "IDENTITY_GATEWAY_UNAVAILABLE";
    // Correlación operativa sin registrar contraseñas, cookies ni URLs privadas.
    console.error(
      JSON.stringify({ service: "identity-proxy", code, requestId }),
    );
    return problemResponse(
      503,
      "No pudimos conectar con E-SAPIENS. Intenta nuevamente en unos momentos.",
      { code, requestId },
    );
  }
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  if ((await context.params).path.join("/") !== "avatar")
    return problemResponse(404, "Ruta no disponible.");
  try {
    const { api } = identityConfig();
    const upstream = await fetch(`${api}/api/v1/identity/avatar`, {
      headers: { Cookie: await sessionCookie() },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    if (!upstream.ok)
      return forwardProxyError(
        upstream,
        "La foto de perfil no está disponible.",
      );
    return new NextResponse(await upstream.arrayBuffer(), {
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch {
    return problemResponse(503, "La foto de perfil no está disponible.");
  }
}
