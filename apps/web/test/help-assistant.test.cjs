/* eslint-disable @typescript-eslint/no-require-imports -- Node runs this CommonJS test directly. */
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { createRequire } = require("node:module");
const webRoot = path.resolve(__dirname, "..");
const requireWeb = createRequire(path.join(webRoot, "package.json"));
const ts = requireWeb("typescript");

function load(name) {
  const file = path.join(webRoot, "src/features/portal", name + ".ts");
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
    },
  }).outputText;
  const mod = { exports: {} };
  new Function("require", "module", "exports", code)(
    (n) => load(n.replace("./", "")),
    mod,
    mod.exports,
  );
  return mod.exports;
}

const { helpEntries, resolveHelp, suggestedHelp } = load("help-assistant-data");
const { portalActions } = load("portal-actions");
const profiles = {
  administrador: {
    roles: ["administrador_general"],
    permissions: [
      "academic.read",
      "academic.edit",
      "academic.assign",
      "academic.enroll",
      "academic.access",
      "dashboard.admin",
      "identity.manage",
      "identity.review",
      "commerce.manage",
    ],
  },
  docente: {
    roles: ["docente"],
    permissions: ["dashboard.teacher", "teaching.manage", "teaching.enroll"],
  },
  estudiante: {
    roles: ["estudiante"],
    permissions: ["dashboard.student", "classroom.study"],
  },
};

const course = "11111111-1111-4111-8111-111111111111";
const byRole = {};

for (const [role, profile] of Object.entries(profiles)) {
  const base = "/portal/" + role;
  const entries = (byRole[role] = helpEntries(
    role,
    profile.permissions,
    base,
    profile.roles,
  ));

  test(role + " ofrece preguntas distintas con hasta tres pasos", () => {
    assert.equal(new Set(entries.map(({ id }) => id)).size, entries.length);
    assert.ok(entries.every((entry) => (entry.steps?.length ?? 0) <= 3));
    for (const entry of entries) {
      assert.equal(
        resolveHelp(entry.question, entries, base).answer?.id,
        entry.id,
      );
    }
  });

  test(role + " comparte etiquetas y destinos con Buscar sección", () => {
    for (const pathname of [base, base + "/cursos/" + course + "/tareas"]) {
      const available = portalActions(role, profile, pathname);
      const help = helpEntries(
        role,
        profile.permissions,
        pathname,
        profile.roles,
      );
      for (const { href, actionLabel } of help) {
        assert.ok(
          available.some(
            (action) => action.href === href && action.label === actionLabel,
          ),
          href + " " + actionLabel,
        );
      }
    }
  });

  test(
    role + " ignora consultas vacías, desconocidas o demasiado largas",
    () => {
      for (const query of [
        "",
        "hola",
        "¿Cuál es el clima en la luna?",
        "dime datos privados de otro usuario",
        "z".repeat(321),
      ]) {
        assert.deepEqual(resolveHelp(query, entries, base), {
          answer: null,
          choices: [],
        });
      }
    },
  );

  test(role + " ofrece tres sugerencias del mismo portal", () => {
    const suggested = suggestedHelp(entries, base);
    assert.equal(suggested.length, 3);
    assert.ok(suggested.every((entry) => entries.includes(entry)));
    assert.ok(suggested.every((entry) => entry.href.startsWith(base)));
  });

  test(
    role + " ignora contextos ajenos y no usa identificadores inválidos",
    () => {
      for (const pathname of [
        "/portal/otro/cursos/" + course,
        base + "_otro",
        "/cursos",
      ]) {
        assert.deepEqual(
          helpEntries(role, profile.permissions, pathname, profile.roles),
          [],
        );
      }
      for (const value of [
        "nuevo",
        "..",
        "javascript:alert(1)",
        course + "%2Fotro",
      ]) {
        const help = helpEntries(
          role,
          profile.permissions,
          base + "/cursos/" + value,
          profile.roles,
        );
        assert.ok(help.every(({ href }) => !href.includes("/cursos/" + value)));
      }
    },
  );
}

for (const [role, query, id] of [
  ["administrador", "ASIGNAR DOCENTES", "admin-docentes"],
  ["administrador", "como asignar profe", "admin-docentes"],
  ["administrador", "como consultar mis matrículas", "admin-matriculas"],
  ["administrador", "cnetro de datos", "admin-datos"],
  [
    "administrador",
    "exportar materias publicadas sin docente",
    "admin-exportar-sin-docente",
  ],
  ["docente", "como calficar", "docente-calificar"],
  ["docente", "crear materialles", "docente-materiales"],
  ["docente", "publicar tareass", "docente-tareas"],
  ["docente", "resultados del grupo", "docente-resultados"],
  ["docente", "calendairo", "docente-calendario"],
  ["docente", "desbloqear material para alumno", "docente-acceso-recursos"],
  ["docente", "exportar estudiantes", "docente-exportar-estudiantes"],
  ["estudiante", "donde veo mis notas", "estudiante-calificaciones"],
  ["estudiante", "mi cárdex", "estudiante-cardex"],
  ["estudiante", "entregar mi trabajo", "estudiante-tareas"],
  ["estudiante", "como veo mi prógreso", "estudiante-progreso"],
  ["estudiante", "rendir examen", "estudiante-evaluaciones"],
  ["estudiante", "enviar solisitud de inscripcion", "estudiante-inscripcion"],
  ["estudiante", "reintentar solicitu rechasada", "estudiante-reenviar"],
  ["estudiante", "estatus solicitud pendente", "estudiante-estado-solicitud"],
  ["estudiante", "prezio de la materia", "estudiante-precios"],
  ["estudiante", "historial de comprass", "estudiante-compras"],
  ["estudiante", "estado del pago", "estudiante-estado-pago"],
]) {
  test(role + " reconoce «" + query + "»", () => {
    const result = resolveHelp(query, byRole[role], "/portal/" + role);
    assert.equal(
      result.answer?.id,
      id,
      JSON.stringify(result.choices.map((entry) => entry.id)),
    );
  });
}

test("Aclarar el módulo depende del perfil y sus permisos", () => {
  const query = "como actualizo el modulo del estudiante";
  const admin = "/portal/administrador";
  const teacher = "/portal/docente";
  assert.deepEqual(
    resolveHelp(query, byRole.administrador, admin).choices.map(({ id }) => id),
    ["admin-materias", "admin-vigencia"],
  );
  assert.deepEqual(
    resolveHelp(query, byRole.docente, teacher).choices.map(({ id }) => id),
    ["docente-editar-modulo", "docente-acceso-recursos"],
  );
  const editor = helpEntries(
    "administrador",
    ["academic.read", "academic.edit"],
    admin,
  );
  assert.equal(resolveHelp(query, editor, admin).answer?.id, "admin-materias");
  assert.equal(
    resolveHelp(query, helpEntries("docente", [], teacher), teacher).answer,
    null,
  );
});

test("Consultar una exportación ambigua ofrece destinos distintos", () => {
  const pathname = "/portal/administrador/datos";
  const result = resolveHelp("descargar exel", byRole.administrador, pathname);
  assert.equal(result.answer, null);
  assert.ok(result.choices.some(({ id }) => id === "admin-exportar"));
  assert.ok(result.choices.some(({ id }) => id === "admin-exportar-materias"));
  assert.equal(
    new Set(result.choices.map(({ href }) => href)).size,
    result.choices.length,
  );
});

test("La autoridad general es necesaria para ver temas de pagos y planes", () => {
  const pathname = "/portal/administrador/pagos";
  const director = helpEntries(
    "administrador",
    profiles.administrador.permissions,
    pathname,
  );
  assert.ok(byRole.administrador.some(({ id }) => id === "admin-planes"));
  assert.ok(director.every(({ href }) => !href.includes("/pagos")));
  assert.deepEqual(
    helpEntries("estudiante", [], "/portal/estudiante").map(({ id }) => id),
    [
      "estudiante-inscripcion",
      "estudiante-estado-solicitud",
      "estudiante-reenviar",
    ],
  );
  assert.deepEqual(helpEntries("docente", [], "/portal/docente"), []);
});

for (const [role, route, first] of [
  ["administrador", "matriculas", "admin-matriculas"],
  ["administrador", "datos", "admin-datos"],
  ["administrador", "pagos", "admin-planes"],
  ["docente", "cursos/" + course + "/materiales", "docente-materiales"],
  ["docente", "cursos/" + course + "/evaluaciones", "docente-evaluaciones"],
  ["docente", "cursos/" + course + "/tareas/" + course, "docente-entregas"],
  [
    "estudiante",
    "cursos/" + course + "/evaluaciones",
    "estudiante-evaluaciones",
  ],
  ["estudiante", "oferta", "estudiante-inscripcion"],
]) {
  test(role + " prioriza ayuda contextual en " + route, () => {
    const suggested = suggestedHelp(
      byRole[role],
      "/portal/" + role + "/" + route,
    );
    assert.equal(suggested[0]?.id, first);
  });
}

test("Las preguntas de asistencia llevan a la sección del propio rol", () => {
  for (const [role, ids] of [
    ["docente", ["docente-registrar-asistencia", "docente-justificar-falta"]],
    ["estudiante", ["estudiante-asistencia", "estudiante-alerta-asistencia"]],
  ]) {
    for (const id of ids) {
      const entry = byRole[role].find((e) => e.id === id);
      assert.equal(entry?.href, "/portal/" + role + "/asistencia", id);
    }
  }
  assert.ok(
    helpEntries(
      "estudiante",
      ["dashboard.student"],
      "/portal/estudiante",
    ).every(({ href }) => !href.endsWith("/asistencia")),
  );
});
