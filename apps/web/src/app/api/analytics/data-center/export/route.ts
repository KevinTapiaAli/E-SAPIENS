import { NextRequest, NextResponse } from "next/server";
import { identityConfig, sessionCookie } from "@/features/auth/server";
import {
  forwardProxyError,
  problemResponse,
  proxyHeaders,
} from "@/shared/api/proxy-request";

export async function GET(request: NextRequest) {
  try {
    const { api } = identityConfig();
    const response = await fetch(
      `${api}/api/v1/analytics/data-center/export.csv?${request.nextUrl.searchParams}`,
      {
        headers: { Cookie: await sessionCookie(), Accept: "text/csv" },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      },
    );
    if (!response.ok)
      return forwardProxyError(
        response,
        "La exportación no está disponible para esta consulta.",
      );
    const headers = proxyHeaders(response);
    headers.set("Content-Type", "text/csv; charset=utf-8");
    headers.set("X-Content-Type-Options", "nosniff");
    for (const name of [
      "content-disposition",
      "x-export-rows",
      "x-export-total",
      "x-export-truncated",
    ]) {
      const value = response.headers.get(name);
      if (value) headers.set(name, value);
    }
    return new NextResponse(response.body, { status: 200, headers });
  } catch {
    return problemResponse(503, "Servicio de analítica no disponible.");
  }
}
