import { NextRequest, NextResponse } from "next/server";
import { identityConfig, sessionCookie } from "@/features/auth/server";
import {
  forwardProxyError,
  problemResponse,
  proxyHeaders,
  readProxyBody,
} from "@/shared/api/proxy-request";
import { visitorToken } from "@/shared/api/visitor-cookie";

async function proxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const path = (await context.params).path.join("/");
  const uuid =
    "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";
  const routes =
    request.method === "GET"
      ? [
          "courses",
          "agenda",
          "agenda/holidays",
          "agenda/export.ics",
          "people",
          "enrollments",
          "offerings",
          "registration-requests",
          "commerce/plans",
          "commerce/orders",
          "commerce/pending",
          "saved-library",
          "management/library",
          "management/library/modules",
        ]
      : [
          "enrollments",
          "assignments",
          "registration-requests",
          "management/users",
          "commerce/plans",
          "commerce/orders",
          "management/courses",
          "management/library",
          "agenda",
        ];
  const dynamicRoutes =
    request.method === "GET"
      ? [
          new RegExp(`^enrollments/${uuid}$`),
          new RegExp(`^evaluations/${uuid}$`),
          new RegExp(`^evaluations/${uuid}/${uuid}/results$`),
          new RegExp(`^management/courses/${uuid}$`),
          new RegExp(`^management/courses/${uuid}/lessons/${uuid}$`),
          new RegExp(`^management/library/${uuid}$`),
          new RegExp(
            `^teaching/${uuid}(?:/materials|/resource-access|/tasks(?:/${uuid}(?:/submissions)?)?)?$`,
          ),
        ]
      : [
          new RegExp(`^registration-requests/${uuid}/review$`),
          new RegExp(`^commerce/orders/${uuid}/payment$`),
          new RegExp(`^saved-library/${uuid}$`),
          new RegExp(`^commerce/payments/${uuid}/review$`),
          new RegExp(
            `^evaluations/${uuid}(?:/${uuid}/(?:start|attempts/${uuid}))?$`,
          ),
          new RegExp(`^agenda/${uuid}$`),
          new RegExp(`^enrollments/${uuid}/access$`),
          new RegExp(`^enrollments/${uuid}/access/${uuid}/revoke$`),
          new RegExp(`^classroom/${uuid}/lessons/${uuid}/complete$`),
          new RegExp(`^management/users/${uuid}/state$`),
          new RegExp(`^management/teachers/${uuid}/review$`),
          new RegExp(`^teaching/${uuid}/(?:materials|tasks)(?:/${uuid})?$`),
          new RegExp(`^teaching/${uuid}/resource-access$`),
          new RegExp(
            `^teaching/${uuid}/tasks/${uuid}/submissions(?:/${uuid}/(?:feedback|grade))?$`,
          ),
          new RegExp(`^management/enrollments/${uuid}/state$`),
          new RegExp(`^management/library/${uuid}/(?:publish|hide)$`),
          new RegExp(`^management/courses/${uuid}$`),
          new RegExp(`^management/courses/${uuid}/modules(?:/${uuid})?$`),
          new RegExp(
            `^management/courses/${uuid}/modules/${uuid}/lessons(?:/${uuid})?$`,
          ),
        ];
  // PUT is only open for the batch attendance save; PATCH for library items.
  const allowed =
    request.method === "PUT"
      ? new RegExp(`^teaching/${uuid}/attendance/sessions/${uuid}$`).test(path)
      : request.method === "PATCH"
        ? new RegExp(`^management/library/${uuid}$`).test(path)
        : routes.includes(path) ||
          dynamicRoutes.some((route) => route.test(path));
  if (!allowed) return problemResponse(404, "Ruta no disponible.");
  try {
    const { api, origin } = identityConfig();
    let body: string | undefined;
    if (request.method !== "GET") {
      const result = await readProxyBody(
        request,
        origin,
        path.startsWith("management/courses") ||
          path.startsWith("management/library") ||
          path.startsWith("teaching/") ||
          path.startsWith("evaluations/")
          ? 98304
          : 8192,
      );
      if (result.error) return result.error;
      body = result.body;
    }
    const response = await fetch(
      `${api}/api/v1/academic/${path}${request.method === "GET" || request.method === "PUT" || /^agenda(?:\/|$)/.test(path) ? request.nextUrl.search : ""}`,
      {
        method: request.method,
        body,
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(10000),
        headers: {
          "Content-Type": "application/json",
          Origin: origin,
          Cookie: await sessionCookie(),
          "X-Esapiens-Visitor": visitorToken(request),
        },
      },
    );
    if (!response.ok)
      return forwardProxyError(
        response,
        "No se pudo completar la solicitud académica.",
      );
    const headers = proxyHeaders(response);
    if (path === "agenda/export.ics") {
      const disposition = response.headers.get("Content-Disposition");
      headers.set("Content-Type", "text/calendar; charset=utf-8");
      headers.set(
        "Content-Disposition",
        disposition &&
          /^attachment; filename="esapiens-agenda-[\d-]+\.ics"$/.test(
            disposition,
          )
          ? disposition
          : 'attachment; filename="esapiens-agenda.ics"',
      );
    }
    return new NextResponse(response.body, {
      status: response.status,
      headers,
    });
  } catch {
    return problemResponse(
      503,
      "No pudimos conectar con E-SAPIENS. Intenta nuevamente.",
    );
  }
}
export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
