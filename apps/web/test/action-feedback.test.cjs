/* eslint-disable @typescript-eslint/no-require-imports -- Node runs this test directly. */
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { actionFeedback } = require("../src/features/auth/action-feedback.ts");

test("reads Problem Details with a useful validation message", () => {
  assert.deepEqual(
    actionFeedback(
      {
        status: 400,
        detail: "Revisa la solicitud.",
        code: "VALIDATION_ERROR",
        errors: [null, { field: "email", message: "Correo inválido." }],
      },
      false,
    ),
    { code: "VALIDATION_ERROR", message: "Correo inválido." },
  );
});

test("reads the legacy response during API rollout", () => {
  assert.deepEqual(
    actionFeedback(
      {
        error: {
          code: "INVALID_CREDENTIALS",
          message: "Credenciales incorrectas.",
        },
      },
      false,
    ),
    { code: "INVALID_CREDENTIALS", message: "Credenciales incorrectas." },
  );
});

test("keeps successful messages and handles unusable error bodies", () => {
  assert.equal(
    actionFeedback({ message: "Guardado." }, true).message,
    "Guardado.",
  );
  assert.equal(
    actionFeedback({ status: 503, detail: "Servicio no disponible." }, false)
      .message,
    "Servicio no disponible.",
  );
  assert.equal(
    actionFeedback({}, false).message,
    "No se pudo completar la solicitud.",
  );
});
