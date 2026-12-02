/* eslint-disable @typescript-eslint/no-require-imports -- Node runs this CommonJS test directly. */
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { createRequire } = require("node:module");
const path = require("node:path");
const { test } = require("node:test");

const web = path.resolve(__dirname, "..");
const ts = createRequire(path.join(web, "package.json"))("typescript");
const modules = new Map();
function loadPortal(name) {
  if (!modules.has(name)) {
    const file = path.join(web, "src/features/portal", name + ".ts");
    const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
      },
    });
    const mod = { exports: {} };
    new Function("require", "module", "exports", outputText)(
      (relative) => loadPortal(relative.slice(2)),
      mod,
      mod.exports,
    );
    modules.set(name, mod.exports);
  }
  return modules.get(name);
}

const { portalActions, searchPortalActions, portalSearchExamples } =
  loadPortal("portal-actions");
const { portalNavigation } = loadPortal("navigation");
const student = {
  roles: ["estudiante"],
  permissions: ["classroom.study", "dashboard.student"],
};
const teacher = {
  roles: ["docente"],
  permissions: ["dashboard.teacher", "teaching.enroll", "teaching.manage"],
};
const administrator = {
  roles: ["administrador"],
  permissions: [
    "academic.access",
    "academic.assign",
    "academic.edit",
    "academic.enroll",
    "academic.read",
    "dashboard.admin",
    "identity.manage",
    "identity.review",
  ],
};
const general = {
  roles: ["administrador_general"],
  permissions: [...administrator.permissions, "commerce.manage"],
};

test("Reconoce mis notas y lleva directamente a las calificaciones recientes", () => {
  for (const query of ["mis notas", "¿DÓNDE VEO MIS ÚLTIMAS NOTAS?"]) {
    const [result] = searchPortalActions(query, "estudiante", student);
    assert.equal(result.id, "recent-grades");
    assert.equal(result.href, "/portal/estudiante#student-grades");
  }
});

test("Distingue exportaciones al buscar descargar exel", () => {
  const results = searchPortalActions(
    "descargar exel",
    "administrador",
    administrator,
  );
  assert.ok(results.some((item) => /exportar.*estudiantes/i.test(item.label)));
  assert.ok(results.some((item) => item.label === "Exportar cursos"));
  assert.equal(new Set(results.map(({ label }) => label)).size, results.length);
});

test("Reconoce pagar y asignar docente en el perfil que puede hacerlo", () => {
  const [payment] = searchPortalActions("pagar", "estudiante", student);
  const [assignment] = searchPortalActions(
    "asignar docente",
    "administrador",
    administrator,
  );
  assert.equal(payment.id, "pay");
  assert.match(payment.href, /^\/portal\/estudiante\/pagos(?:#|$)/);
  assert.equal(assignment.id, "assign-teacher");
  assert.match(assignment.href, /^\/portal\/administrador\/docentes(?:[#?]|$)/);
});

test("El destino de materias sin docente conserva los filtros y el ancla de exportación", () => {
  const [result] = searchPortalActions(
    "exportar materias publicadas sin docente",
    "administrador",
    administrator,
  );
  assert.equal(result.id, "export-unassigned-courses");
  const url = new URL(result.href, "https://portal.test");
  assert.equal(url.pathname, "/portal/administrador/datos");
  assert.equal(url.searchParams.get("view"), "courses");
  assert.equal(url.searchParams.get("courseState"), "publicado");
  assert.equal(url.searchParams.get("assignment"), "sin_docente");
  assert.equal(url.hash, "#exportar-csv");
});

test("El acceso individual lleva a gestionar recursos de la materia cuando hay contexto válido", () => {
  const course = "11111111-1111-4111-8111-111111111111";
  const base = "/portal/docente/cursos";
  const query = "desbloqear material";
  const [home] = searchPortalActions(query, "docente", teacher);
  assert.equal(home.id, "manage-resource-access");
  assert.equal(new URL(home.href, "https://portal.test").pathname, base);
  for (const pathname of [
    base + "/nuevo",
    base + "/" + course + "%2Fmateriales",
    "/portal/estudiante/cursos/" + course,
  ]) {
    assert.equal(
      searchPortalActions(query, "docente", teacher, pathname)[0].href,
      home.href,
    );
  }
  assert.equal(
    searchPortalActions(query, "docente", teacher, base + "/" + course)[0].href,
    base + "/" + course + "/acceso",
  );
});

test("Los resultados sensibles respetan capacidades y rol administrativo", () => {
  const plans = (user) =>
    searchPortalActions("gestionar planes", "administrador", user);
  assert.ok(plans(general).some((item) => item.href.includes("/pagos")));
  assert.ok(
    !plans({ ...administrator, permissions: general.permissions }).some(
      (item) => item.href.includes("/pagos"),
    ),
  );
  assert.ok(
    !searchPortalActions("desbloquear material", "docente", {
      ...teacher,
      permissions: ["dashboard.teacher"],
    }).some((item) => item.id === "manage-resource-access"),
  );
  assert.ok(
    !searchPortalActions("asignar docente", "estudiante", student).some(
      (item) => item.href.startsWith("/portal/administrador"),
    ),
  );
  assert.ok(
    !searchPortalActions(
      "exportar materias publicadas sin docente",
      "administrador",
      { ...administrator, permissions: ["dashboard.admin"] },
    ).some((item) => item.id === "export-unassigned-courses"),
  );
});

test("Las secciones del catálogo comparten etiquetas y enlaces con el menú", () => {
  for (const [role, user] of [
    ["estudiante", student],
    ["docente", teacher],
    ["administrador", administrator],
    ["administrador", general],
  ]) {
    const actions = portalActions(role, user);
    for (const section of portalNavigation(role, user)) {
      const item = actions.find(
        (action) => action.id === "section:" + section.section,
      );
      assert.equal(item?.label, section.label);
      assert.equal(item?.href, section.href);
    }
    const examples = portalSearchExamples(role, user);
    assert.ok(examples.length > 0);
    for (const example of examples)
      assert.ok(
        searchPortalActions(example.label, role, user).some(
          (result) => result.id === example.id,
        ),
      );
    assert.deepEqual(searchPortalActions("ciencia de cohetes", role, user), []);
  }
});
