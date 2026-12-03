import { NextRequest, NextResponse } from "next/server";
import { identityConfig, sessionCookie } from "@/features/auth/server";
import {
  forwardProxyError,
  problemResponse,
  proxyHeaders,
} from "@/shared/api/proxy-request";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ kind: string }> },
) {
  const { kind } = await context.params;
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (
    ![
      "docentes.xlsx",
      "estudiantes.xlsx",
      "entregas.xlsx",
      "matriculas.xlsx",
    ].includes(kind)
  )
    return problemResponse(404, "Exportación no disponible.", { headers });
  try {
    const { api, origin } = identityConfig();
    const path =
      kind === "entregas.xlsx"
        ? "teaching/report/deliveries/export.xlsx"
        : `exports/${kind}`;
    const response = await fetch(
      `${api}/api/v1/academic/${path}${request.nextUrl.search}`,
      {
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(30000),
        headers: { Cookie: await sessionCookie(), Origin: origin },
      },
    );
    if (!response.ok)
      return forwardProxyError(response, "No se pudo generar el Excel.");
    const downloadHeaders = proxyHeaders(response, headers);
    const disposition = response.headers.get("Content-Disposition");
    if (disposition) downloadHeaders.set("Content-Disposition", disposition);
    const rows = response.headers.get("X-Export-Rows");
    if (rows) downloadHeaders.set("X-Export-Rows", rows);
    return new NextResponse(response.body, {
      status: response.status,
      headers: downloadHeaders,
    });
  } catch {
    return problemResponse(
      503,
      "No se pudo generar el Excel. Comprueba la disponibilidad del servicio.",
      { headers },
    );
  }
}
