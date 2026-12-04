/* eslint-disable @typescript-eslint/no-require-imports -- Node runs this test directly. */
const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  studentAccessNotice,
} = require("../src/features/teaching/student-access.ts");

const pending =
  "Tu matrícula está activa. Este módulo se habilita cuando la administración verifique tu pago o lo autorice.";
const sequential =
  "Completa los módulos anteriores y sus requisitos académicos para continuar.";
const mod = (title, available, accessReason) => ({
  title,
  available,
  accessReason,
});

test("sin ningún módulo habilitado muestra el motivo del servidor", () => {
  assert.deepEqual(
    studentAccessNotice([
      mod("Módulo 1", false, pending),
      mod("Módulo 2", false, pending),
    ]),
    { kind: "blocked", reason: pending },
  );
});

test("con acceso parcial conserva el motivo secuencial de cada módulo bloqueado", () => {
  assert.deepEqual(
    studentAccessNotice([
      mod("Módulo 1", true, "Disponible para estudiar."),
      mod("Módulo 2", false, sequential),
    ]),
    { kind: "partial", modules: [{ title: "Módulo 2", reason: sequential }] },
  );
});

test("sin módulos bloqueados o sin datos del aula no añade avisos", () => {
  assert.deepEqual(
    studentAccessNotice([mod("Módulo 1", true, "Disponible para estudiar.")]),
    { kind: "none" },
  );
  assert.deepEqual(studentAccessNotice(undefined), { kind: "none" });
  assert.deepEqual(studentAccessNotice([]), { kind: "none" });
});
