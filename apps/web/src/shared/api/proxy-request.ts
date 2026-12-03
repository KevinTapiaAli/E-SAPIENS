import "server-only";
import { randomUUID } from "node:crypto";
import { STATUS_CODES } from "node:http";
import type { ProblemDetails } from "@esapiens/contracts";
import { NextResponse } from "next/server";

export const privateHeaders = { "Cache-Control": "private, no-store" };

export function problemResponse(
  status: number,
  detail: string,
  {
    code,
    requestId = randomUUID(),
    headers = privateHeaders,
  }: {
    code?: string;
    requestId?: string;
    headers?: Record<string, string>;
  } = {},
) {
  const body: ProblemDetails = {
    type: "about:blank",
    title: STATUS_CODES[status] ?? "HTTP Error",
    status,
    detail,
    instance: `urn:esapiens:request:${encodeURIComponent(requestId)}`,
    code:
      code ??
      STATUS_CODES[status]?.toUpperCase().replaceAll(" ", "_") ??
      "HTTP_ERROR",
    requestId,
  };
  return NextResponse.json(body, {
    status,
    headers: {
      ...headers,
      "Content-Type": "application/problem+json",
      "X-Request-Id": requestId,
    },
  });
}

export function proxyHeaders(upstream: Response, base = privateHeaders) {
  const headers = new Headers(base);
  for (const name of ["content-type", "x-request-id", "retry-after"]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  return headers;
}

export function forwardProxyError(upstream: Response, detail: string) {
  if (
    /^application\/(?:problem\+)?json(?:;|$)/i.test(
      upstream.headers.get("content-type") ?? "",
    )
  ) {
    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: proxyHeaders(upstream),
    });
  }
  return problemResponse(upstream.status, detail, {
    requestId: upstream.headers.get("X-Request-Id") ?? undefined,
  });
}

/** Shared request boundary for the two authenticated web proxies. */
export async function readProxyBody(
  request: Request,
  origin: string,
  maxBytes: number,
  requestId?: string,
): Promise<
  { body: string; error?: never } | { body?: never; error: NextResponse }
> {
  const reject = (status: number, message: string) => ({
    error: problemResponse(status, message, { requestId }),
  });
  const site = request.headers.get("sec-fetch-site");
  if (
    request.headers.get("origin") !== origin ||
    (site !== null && site !== "same-origin")
  )
    return reject(403, "Origen de la solicitud no permitido.");
  const contentType = request.headers
    .get("content-type")
    ?.split(";", 1)[0]
    .trim()
    .toLowerCase();
  if (contentType !== "application/json")
    return reject(415, "Formato de solicitud no permitido.");
  if (Number(request.headers.get("content-length")) > maxBytes)
    return reject(413, "Solicitud demasiado grande.");

  const reader = request.body?.getReader();
  if (!reader) return { body: "{}" };
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      length += part.value.byteLength;
      if (length > maxBytes) {
        await reader.cancel();
        return reject(413, "Solicitud demasiado grande.");
      }
      chunks.push(part.value);
    }
  } finally {
    reader.releaseLock();
  }
  const body = Buffer.concat(chunks, length).toString("utf8");
  try {
    const value: unknown = JSON.parse(body);
    if (!value || typeof value !== "object" || Array.isArray(value))
      return reject(400, "La solicitud debe contener un objeto JSON.");
  } catch {
    return reject(400, "La solicitud contiene un JSON inválido.");
  }
  return { body };
}
