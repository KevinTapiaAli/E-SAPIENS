/* eslint-disable @typescript-eslint/no-require-imports -- Node runs this CommonJS test directly. */
const assert = require("node:assert/strict");
const { existsSync, readFileSync } = require("node:fs");
const { createRequire } = require("node:module");
const path = require("node:path");
const { test } = require("node:test");

const web = path.resolve(__dirname, "..");
const webRequire = createRequire(path.join(web, "package.json"));
const ts = webRequire("typescript");
const { createElement } = webRequire("react");
const { renderToStaticMarkup } = webRequire("react-dom/server");
const rules = require("../src/features/auth/password-rules.ts");

/** Transpila TS/TSX a CommonJS y resuelve "@/" y rutas relativas; mocks por especificador. */
function load(file, mocks = {}) {
  const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
    fileName: file,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  });
  const mod = { exports: {} };
  const localRequire = (specifier) => {
    if (specifier in mocks) return mocks[specifier];
    if (specifier.startsWith(".") || specifier.startsWith("@/")) {
      const base = specifier.startsWith("@/")
        ? path.join(web, "src", specifier.slice(2))
        : path.resolve(path.dirname(file), specifier);
      for (const extension of [".ts", ".tsx"])
        if (existsSync(base + extension)) return load(base + extension, mocks);
      throw new Error(`No se pudo resolver ${specifier}`);
    }
    return webRequire(specifier);
  };
  new Function("require", "module", "exports", outputText)(
    localRequire,
    mod,
    mod.exports,
  );
  return mod.exports;
}
const src = (relative) => path.join(web, "src", relative);

/** redirect() de Next.js lanza; aquí se captura el destino. */
class Redirect extends Error {
  constructor(destination) {
    super(destination);
    this.destination = destination;
  }
}
const navigation = {
  redirect: (destination) => {
    throw new Redirect(destination);
  },
  useRouter: () => ({ replace() {}, refresh() {} }),
};
const anchor = ({ href, children, ...props }) =>
  createElement("a", { href, ...props }, children);
const session = (status, data) => ({
  "@/features/auth/server": {
    readIdentity: async () => ({ status, data }),
    isSessionUser: (value) => !!value && typeof value.id === "string",
  },
});
const user = (values = {}) => ({
  id: "persona-1",
  email: "persona@example.test",
  firstName: "Ana",
  lastName: "Prueba",
  timeZone: "America/La_Paz",
  roles: ["estudiante"],
  permissions: ["dashboard.student"],
  mustChangePassword: false,
  ...values,
});
async function destinationOf(promise) {
  try {
    await promise;
  } catch (error) {
    if (error instanceof Redirect) return error.destination;
    throw error;
  }
  return null;
}

test("valida longitudes 15–128, confirmación y que la nueva sea distinta", () => {
  const valid = "a".repeat(15);
  const next = "b".repeat(128);
  assert.equal(
    rules.validatePasswordChange({ current: valid, next, confirm: next }),
    null,
  );
  assert.match(
    rules.validatePasswordChange({
      current: "a".repeat(14),
      next,
      confirm: next,
    }),
    /actual debe tener entre 15 y 128/,
  );
  assert.match(
    rules.validatePasswordChange({
      current: valid,
      next: "b".repeat(129),
      confirm: "b".repeat(129),
    }),
    /nueva contraseña debe tener entre 15 y 128/,
  );
  assert.match(
    rules.validatePasswordChange({
      current: valid,
      next: valid,
      confirm: valid,
    }),
    /distinta de la actual/,
  );
  assert.match(
    rules.validatePasswordChange({ current: valid, next, confirm: valid }),
    /no coincide/,
  );
});

test("traduce los códigos del cambio y del restablecimiento a español", () => {
  assert.equal(
    rules.passwordChangeError(400, "CURRENT_PASSWORD_INVALID", "x"),
    "La contraseña actual no es correcta.",
  );
  assert.match(
    rules.passwordChangeError(400, "VALIDATION_ERROR", "must be longer"),
    /entre 15 y 128/,
  );
  assert.match(
    rules.passwordChangeError(429, "AUTH_RATE_LIMITED", "x"),
    /15 minutos/,
  );
  assert.match(rules.passwordChangeError(401, undefined, "x"), /sesión venció/);
  assert.match(rules.passwordChangeError(503, undefined, "x"), /Intenta/);
  assert.equal(rules.passwordChangeError(409, "OTRO", "Servidor"), "Servidor");
  assert.match(
    rules.passwordResetError(403, "ACCOUNT_PROTECTED", "x"),
    /administrador general/,
  );
  assert.match(
    rules.passwordResetError(409, "ACCOUNT_NOT_APPROVED", "x"),
    /cuenta aprobada/,
  );
  assert.match(
    rules.passwordResetError(403, "OWN_PASSWORD_RESET_FORBIDDEN", "x"),
    /propia/,
  );
  assert.match(
    rules.passwordResetError(400, "VALIDATION_ERROR", "x"),
    /entre 3 y 300/,
  );
  assert.match(rules.passwordResetError(403, "OTRO", "x"), /permiso/);
});

test("muestra Restablecer solo cuando la jerarquía lo permite", () => {
  const manage = ["dashboard.admin", "identity.manage"];
  const director = { id: "d", roles: ["administrador"], permissions: manage };
  const general = {
    id: "g",
    roles: ["administrador_general"],
    permissions: manage,
  };
  const target = (roles, status = "aprobado", id = "t") => ({
    id,
    roles,
    status,
  });
  assert.equal(rules.canResetPassword(director, target(["docente"])), true);
  assert.equal(
    rules.canResetPassword(director, target(["administrador_general"])),
    false,
  );
  assert.equal(
    rules.canResetPassword(director, target(["administrador"])),
    false,
  );
  assert.equal(
    rules.canResetPassword(general, target(["administrador"])),
    true,
  );
  assert.equal(
    rules.canResetPassword(general, target(["administrador_general"])),
    false,
  );
  assert.equal(
    rules.canResetPassword(director, target(["estudiante"], "aprobado", "d")),
    false,
  );
  assert.equal(
    rules.canResetPassword(director, target(["estudiante"], "suspendido")),
    false,
  );
  assert.equal(rules.canResetPassword(director, target([])), false);
  assert.equal(
    rules.canResetPassword(
      { id: "x", roles: ["docente"], permissions: ["dashboard.teacher"] },
      target(["estudiante"]),
    ),
    false,
  );
});

test("normaliza el motivo y valida la contraseña temporal recibida", () => {
  assert.equal(
    rules.normalizeReason("  Olvidó   su clave "),
    "Olvidó su clave",
  );
  assert.equal(rules.isValidResetReason("  ab  "), false);
  assert.equal(rules.isValidResetReason("abc"), true);
  assert.equal(rules.isValidResetReason("x".repeat(301)), false);
  assert.equal(
    rules.readTemporaryPassword({ temporaryPassword: "Abcdefgh23456789XY" }),
    "Abcdefgh23456789XY",
  );
  for (const body of [
    null,
    {},
    { temporaryPassword: "corta" },
    { temporaryPassword: "<script>alert(1)</script>" },
  ])
    assert.equal(rules.readTemporaryPassword(body), null);
});

test("decide la redirección obligatoria en portal, cambio y login", () => {
  assert.equal(
    rules.passwordGate({ mustChangePassword: true }, "portal"),
    "/cambiar-contrasena",
  );
  assert.equal(
    rules.passwordGate({ mustChangePassword: true }, "change"),
    null,
  );
  assert.equal(
    rules.passwordGate({ mustChangePassword: false }, "portal"),
    null,
  );
  assert.equal(rules.passwordGate({}, "change"), "/portal");
  assert.equal(
    rules.loginDestination({ mustChangePassword: true }),
    "/cambiar-contrasena",
  );
  assert.equal(
    rules.loginDestination({ mustChangePassword: false }),
    "/portal",
  );
  assert.equal(rules.loginDestination(null), "/portal");
});

test("portalSession impide cualquier vista del portal hasta cambiar la contraseña", async () => {
  const mocks = (status, data) => ({
    ...session(status, data),
    "server-only": {},
    "next/navigation": navigation,
    react: { cache: (fn) => fn },
    "@/features/progress/server": { isProgressSummary: () => true },
  });
  const portal = (status, data) =>
    load(src("features/portal/server.ts"), mocks(status, data));
  assert.equal(
    await destinationOf(
      portal(200, user({ mustChangePassword: true })).portalSession(),
    ),
    "/cambiar-contrasena",
  );
  assert.equal(await destinationOf(portal(401).portalSession()), "/login");
  assert.deepEqual(await portal(200, user()).portalSession(), user());
});

test("la pantalla de cambio obligatorio solo permite cambiar o cerrar sesión", async () => {
  const page = (status, data) =>
    load(src("app/cambiar-contrasena/page.tsx"), {
      ...session(status, data),
      "next/navigation": navigation,
      "@/shared/ui/brand-logo": { BrandLogo: () => null },
    }).default;
  const html = renderToStaticMarkup(
    await page(200, user({ mustChangePassword: true }))(),
  );
  assert.match(html, /Cambia tu contraseña para continuar/);
  assert.match(html, /Contraseña temporal/);
  assert.match(html, /Cerrar sesión/);
  assert.doesNotMatch(html, /href="\/portal/);
  assert.equal(await destinationOf(page(200, user())()), "/portal");
  assert.equal(await destinationOf(page(401)()), "/login");
});

test("el login informa cómo restablecer y redirige al cambio obligatorio", async () => {
  const page = (status, data) =>
    load(src("app/(public)/login/page.tsx"), {
      ...session(status, data),
      "next/navigation": navigation,
      "next/link": { __esModule: true, default: anchor },
      "@/shared/ui/brand-logo": { BrandLogo: () => null },
    }).default;
  const html = renderToStaticMarkup(await page(401)());
  assert.match(
    html,
    /¿Olvidaste tu contraseña\? Comunícate con la administración de E-SAPIENS para restablecerla\./,
  );
  assert.equal(
    await destinationOf(page(200, user({ mustChangePassword: true }))()),
    "/cambiar-contrasena",
  );
  assert.equal(await destinationOf(page(200, user())()), "/portal");
});

test("el formulario Cambiar contraseña tiene etiquetas, requisitos y mostrar/ocultar", () => {
  const { ChangePasswordForm } = load(
    src("features/auth/change-password-form.tsx"),
  );
  const html = renderToStaticMarkup(createElement(ChangePasswordForm));
  for (const label of [
    "Contraseña actual",
    "Nueva contraseña",
    "Confirmar la nueva contraseña",
  ])
    assert.match(html, new RegExp(`<label[^>]*>${label}<input`));
  assert.equal(html.match(/minLength="15"/g).length, 3);
  assert.equal(html.match(/maxLength="128"/g).length, 3);
  assert.match(html, /autoComplete="current-password"/);
  assert.equal(html.match(/autoComplete="new-password"/g).length, 2);
  assert.match(html, /Usa una frase de 15 a 128/);
  assert.match(html, /aria-pressed="false"[^>]*>Mostrar contraseñas</);
  assert.equal(html.match(/type="password"/g).length, 3);
  const forced = renderToStaticMarkup(
    createElement(ChangePasswordForm, { forced: true }),
  );
  assert.match(forced, /Contraseña temporal/);
});

test("el diálogo de restablecimiento pide motivo y respeta la jerarquía", () => {
  const { PasswordResetControl } = load(
    src("features/management/password-reset-control.tsx"),
  );
  const person = {
    id: "t",
    firstName: "Diego",
    lastName: "Rojas",
    email: "diego@example.test",
    status: "aprobado",
    roles: ["docente"],
  };
  const director = {
    id: "d",
    roles: ["administrador"],
    permissions: ["identity.manage"],
  };
  const html = renderToStaticMarkup(
    createElement(PasswordResetControl, { person, actor: director }),
  );
  assert.match(html, /aria-haspopup="dialog"[^>]*>Restablecer contraseña</);
  assert.match(html, /<dialog/);
  assert.match(html, /Motivo del restablecimiento/);
  assert.match(html, /minLength="3"[^>]*maxLength="300"/);
  assert.match(html, /Confirmar restablecimiento/);
  assert.doesNotMatch(html, /Contraseña temporal generada/);
  assert.equal(
    renderToStaticMarkup(
      createElement(PasswordResetControl, {
        person: { ...person, roles: ["administrador_general"] },
        actor: director,
      }),
    ),
    "",
  );
});
