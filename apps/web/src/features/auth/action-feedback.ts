const failed = "No se pudo completar la solicitud.";

/** Read the two error formats supported during the API rollout. */
export function actionFeedback(
  value: unknown,
  ok: boolean,
): {
  code?: string;
  message: string;
} {
  if (!value || typeof value !== "object") return { message: failed };
  const body = value as Record<string, unknown>;
  if (
    !ok &&
    typeof body.detail === "string" &&
    typeof body.status === "number"
  ) {
    const field = Array.isArray(body.errors)
      ? body.errors.find(
          (entry: unknown) =>
            entry &&
            typeof entry === "object" &&
            "message" in entry &&
            typeof entry.message === "string",
        )
      : undefined;
    return {
      code: typeof body.code === "string" ? body.code : undefined,
      message: field?.message ?? body.detail,
    };
  }
  if (body.error && typeof body.error === "object") {
    const error = body.error as Record<string, unknown>;
    return {
      code: typeof error.code === "string" ? error.code : undefined,
      message: typeof error.message === "string" ? error.message : failed,
    };
  }
  return {
    message:
      typeof body.message === "string"
        ? body.message
        : ok
          ? "Solicitud completada."
          : failed,
  };
}
