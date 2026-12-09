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
const mocks = {
  "next/navigation": { useRouter: () => ({ push() {}, refresh() {} }) },
  "next/link": {
    __esModule: true,
    default: ({ href, children, ...props }) =>
      createElement("a", { href, ...props }, children),
  },
};
const rules = load(src("features/library-admin/library-form-rules.ts"));
const { LibraryItemForm } = load(
  src("features/library-admin/library-item-form.tsx"),
  mocks,
);
const { LibraryVisibilityAction } = load(
  src("features/library-admin/library-visibility-action.tsx"),
  mocks,
);
const { portalNavigation, portalSectionGroup } = load(
  src("features/portal/navigation.ts"),
);

let key = 0;
const newKey = () => `k${++key}`;
const MODULE_A = "22222222-2222-4222-8222-222222222222";
const MODULE_B = "33333333-3333-4333-8333-333333333333";
const item = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Contabilidad básica",
  type: "libro",
  description: "Introducción práctica a la contabilidad.",
  publisher: "Editorial de prueba",
  year: 2024,
  isbn: "978-84-376-0494-7",
  published: true,
  publicSheet: true,
  authors: ["Ana Pérez", "Luis Rojas"],
  chapters: [
    { title: "Capítulo 1", pageStart: 1, pageEnd: 20 },
    { title: "Capítulo 2", pageStart: null, pageEnd: null },
  ],
  modules: [
    {
      moduleId: MODULE_A,
      moduleTitle: "Módulo 1",
      moduleOrder: 1,
      courseId: "c1",
      courseTitle: "Contabilidad I",
      citation: "Lectura del capítulo 1.",
      required: true,
    },
  ],
  moduleCount: 1,
  updatedAt: "2026-12-09T10:00:00Z",
};
const options = [
  {
    courseId: "c1",
    courseTitle: "Contabilidad I",
    courseStatus: "publicado",
    modules: [
      { id: MODULE_A, title: "Módulo 1", order: 1 },
      { id: MODULE_B, title: "Módulo 2", order: 2 },
    ],
  },
  {
    courseId: "c2",
    courseTitle: "Costos",
    courseStatus: "borrador",
    modules: [{ id: "m3", title: "Inicio", order: 1 }],
  },
];
const valid = () => rules.initialLibraryForm(newKey, item);

test("las listas dinámicas suben, bajan y quitan sin salir de rango", () => {
  const list = ["a", "b", "c"];
  assert.deepEqual(rules.moveItem(list, 1, -1), ["b", "a", "c"]);
  assert.deepEqual(rules.moveItem(list, 1, 1), ["a", "c", "b"]);
  assert.deepEqual(rules.moveItem(list, 0, -1), list);
  assert.deepEqual(rules.moveItem(list, 2, 1), list);
  assert.deepEqual(rules.removeItem(list, 1), ["a", "c"]);
  assert.deepEqual(list, ["a", "b", "c"], "no muta la lista original");
});

test("el estado inicial conserva el orden de autores, capítulos y módulos", () => {
  const state = valid();
  assert.deepEqual(
    state.authors.map((a) => a.name),
    ["Ana Pérez", "Luis Rojas"],
  );
  assert.equal(new Set(state.authors.map((a) => a.key)).size, 2);
  assert.deepEqual(state.chapters[1], {
    key: state.chapters[1].key,
    title: "Capítulo 2",
    pageStart: "",
    pageEnd: "",
  });
  assert.equal(state.year, "2024");
  assert.deepEqual(rules.initialLibraryForm(newKey).published, false);
  assert.deepEqual(rules.validateLibraryForm(state), {});
});

test("la validación replica los límites de la API con mensajes en español", () => {
  const cases = [
    [{ title: "ab" }, "title"],
    [{ title: "a".repeat(201) }, "title"],
    [{ year: "999" }, "year"],
    [{ year: "20a4" }, "year"],
    [{ isbn: "978-84-376-0494-8" }, "isbn"],
    [{ description: "Corta" }, "description"],
    [{ authors: [{ key: "x", name: "A" }] }, "authors.0"],
    [
      {
        authors: [
          { key: "x", name: "Ana Pérez" },
          { key: "y", name: " ana   pérez " },
        ],
      },
      "authors.1",
    ],
    [
      { chapters: [{ key: "x", title: "C", pageStart: "10", pageEnd: "9" }] },
      "chapters.0.pageEnd",
    ],
    [
      { chapters: [{ key: "x", title: "C", pageStart: "", pageEnd: "9" }] },
      "chapters.0.pageEnd",
    ],
    [
      { chapters: [{ key: "x", title: " ", pageStart: "", pageEnd: "" }] },
      "chapters.0.title",
    ],
    [
      {
        modules: [
          {
            key: "x",
            courseId: "c1",
            moduleId: MODULE_A,
            citation: "Cita",
            required: true,
          },
          {
            key: "y",
            courseId: "c1",
            moduleId: MODULE_A,
            citation: "Otra",
            required: false,
          },
        ],
      },
      "modules.1.moduleId",
    ],
    [
      {
        modules: [
          {
            key: "x",
            courseId: "c1",
            moduleId: "",
            citation: "Cita",
            required: true,
          },
        ],
      },
      "modules.0.moduleId",
    ],
    [
      {
        modules: [
          {
            key: "x",
            courseId: "c1",
            moduleId: MODULE_B,
            citation: "ab",
            required: true,
          },
        ],
      },
      "modules.0.citation",
    ],
  ];
  for (const [patch, field] of cases) {
    const errors = rules.validateLibraryForm({ ...valid(), ...patch });
    assert.ok(errors[field], `${field} con ${JSON.stringify(patch)}`);
    assert.match(errors[field], /[áéíóúñ]|debe|Elige|No repitas|Escribe/);
  }
  const limits = rules.validateLibraryForm({
    ...valid(),
    title: "abc",
    year: "3000",
    authors: Array.from({ length: 10 }, (_, i) => ({
      key: `a${i}`,
      name: `Autor ${i}`,
    })),
    chapters: [{ key: "c", title: "C", pageStart: "5", pageEnd: "5" }],
  });
  assert.deepEqual(limits, {});
  assert.ok(
    rules.validateLibraryForm({
      ...valid(),
      authors: Array.from({ length: 11 }, (_, i) => ({
        key: `a${i}`,
        name: `Autor ${i}`,
      })),
    }).authors,
  );
});

test("valida ISBN-10 e ISBN-13 con guiones y dígito de control", () => {
  for (const isbn of [
    "978-84-376-0494-7",
    "9788437604947",
    "0-306-40615-2",
    "080442957X",
  ])
    assert.equal(rules.isValidIsbn(isbn), true, isbn);
  for (const isbn of [
    "978-84-376-0494-8",
    "12345",
    "978 84 376 0494 7",
    "ISBN9788437604947",
  ])
    assert.equal(rules.isValidIsbn(isbn), false, isbn);
});

test("el cuerpo enviado normaliza textos y respeta el orden de las listas", () => {
  const state = {
    ...valid(),
    title: "  Título  ",
    publisher: "   ",
    year: "",
    isbn: " 080442957x ",
    authors: [
      { key: "b", name: "  Luis   Rojas " },
      { key: "a", name: "Ana Pérez" },
    ],
    chapters: [{ key: "c", title: " Uno ", pageStart: "3", pageEnd: "" }],
  };
  assert.deepEqual(rules.libraryPayload(state), {
    title: "Título",
    type: "libro",
    description: "Introducción práctica a la contabilidad.",
    publisher: null,
    year: null,
    isbn: "080442957X",
    authors: ["Luis Rojas", "Ana Pérez"],
    chapters: [{ title: "Uno", pageStart: 3, pageEnd: null }],
    modules: [
      {
        moduleId: MODULE_A,
        citation: "Lectura del capítulo 1.",
        required: true,
      },
    ],
    published: true,
  });
});

test("los errores de la API se muestran junto al campo y con mensajes claros", () => {
  assert.deepEqual(
    rules.apiFieldErrors({
      code: "VALIDATION_ERROR",
      errors: [
        {
          field: "title",
          message: "El título debe tener entre 3 y 200 caracteres.",
        },
        { field: "chapters.0.pageEnd", message: "Página final inválida." },
        { field: "title", message: "Segundo mensaje ignorado." },
        { nope: true },
      ],
    }),
    {
      title: "El título debe tener entre 3 y 200 caracteres.",
      "chapters.0.pageEnd": "Página final inválida.",
    },
  );
  assert.deepEqual(rules.apiFieldErrors(null), {});
  assert.match(
    rules.libraryErrorMessage(404, "MODULE_NOT_FOUND", "x"),
    /módulos/,
  );
  assert.match(
    rules.libraryErrorMessage(404, "LIBRARY_ITEM_NOT_FOUND", "x"),
    /ya no existe/,
  );
  assert.match(rules.libraryErrorMessage(403, undefined, "x"), /permiso/);
  assert.match(rules.libraryErrorMessage(429, undefined, "x"), /minuto/);
  assert.match(rules.libraryErrorMessage(503, undefined, "x"), /Intenta/);
  assert.equal(rules.libraryErrorMessage(409, undefined, "Otro"), "Otro");
  assert.equal(rules.libraryState("ocultas"), "ocultas");
  assert.equal(rules.libraryState("borradas"), "todas");
});

test("el formulario muestra los datos, las listas en orden y la casilla de publicación", () => {
  const html = renderToStaticMarkup(
    createElement(LibraryItemForm, { item, options }),
  );
  assert.match(html, /<form[^>]*novalidate=""/i);
  for (const text of [
    "Datos de la obra",
    "Autores",
    "Capítulos",
    "Usar como bibliografía",
    "Publicar en la biblioteca",
    "Guardar cambios",
    "Agregar autor",
    "Agregar capítulo",
    "Agregar módulo",
    "Lectura obligatoria",
  ])
    assert.ok(html.includes(text), text);
  assert.ok(
    html.indexOf('value="Ana Pérez"') < html.indexOf('value="Luis Rojas"'),
  );
  // Primer autor no puede subir y el último no puede bajar.
  assert.match(html, /aria-label="Subir autor 1" disabled=""/);
  assert.match(html, /aria-label="Bajar autor 2" disabled=""/);
  assert.doesNotMatch(html, /aria-label="Bajar autor 1" disabled=""/);
  // Materia y módulo elegidos; las materias no publicadas se señalan.
  assert.match(
    html,
    new RegExp(`<option value="${MODULE_A}" selected="">1\\. Módulo 1`),
  );
  assert.ok(html.includes("Costos (Borrador)"));
  assert.match(
    html,
    /<input type="checkbox"[^>]*name="published" checked=""\/>/,
  );
  const empty = renderToStaticMarkup(
    createElement(LibraryItemForm, { options: [] }),
  );
  assert.ok(empty.includes("Crear ficha"));
  assert.ok(
    empty.includes("Todavía no hay materias con módulos para asociar."),
  );
  assert.match(
    empty,
    /<button type="button" id="[^"]*-modules" class="[^"]*" disabled=""/,
  );
});

test("ocultar y publicar piden confirmación en un diálogo antes de enviar", () => {
  const hide = renderToStaticMarkup(
    createElement(LibraryVisibilityAction, {
      item: { id: item.id, title: "Mi obra", published: true },
    }),
  );
  // El botón visible solo abre el diálogo; el envío está dentro del diálogo.
  assert.match(
    hide,
    /^<button type="button"[^>]*aria-haspopup="dialog"[^>]*>Ocultar<\/button><dialog/,
  );
  assert.match(
    hide,
    /<dialog[^>]*>.*<form[^>]*>.*¿Ocultar «Mi obra»\?.*Motivo \(opcional\).*>Cancelar<.*type="submit"[^>]*>Sí, ocultar</s,
  );
  assert.ok(hide.includes("No se borra"));
  const publish = renderToStaticMarkup(
    createElement(LibraryVisibilityAction, {
      item: { id: item.id, title: "Mi obra", published: false },
    }),
  );
  assert.ok(publish.includes(">Publicar</button>"));
  assert.ok(publish.includes("Sí, publicar"));
  assert.deepEqual(rules.visibilityReason("  "), {});
  assert.deepEqual(rules.visibilityReason(" Edición   vieja "), {
    reason: "Edición vieja",
  });
  assert.ok(rules.visibilityReason("abc").error);
  assert.equal(rules.visibilityCopy(true, "X").action, "hide");
  assert.equal(rules.visibilityCopy(false, "X").action, "publish");
});

test("el menú muestra Biblioteca junto a Materias y temarios solo con academic.edit", () => {
  const sections = (roles, permissions, role = "administrador") =>
    portalNavigation(role, { roles, permissions }).map((i) => i.section);
  const director = sections(
    ["administrador"],
    ["dashboard.admin", "academic.read", "academic.edit"],
  );
  const position = director.indexOf("gestion-biblioteca");
  assert.equal(director[position - 1], "cursos");
  const entry = portalNavigation("administrador", {
    roles: ["administrador"],
    permissions: ["academic.read", "academic.edit"],
  }).find((i) => i.section === "gestion-biblioteca");
  assert.deepEqual(entry, {
    section: "gestion-biblioteca",
    label: "Biblioteca",
    icon: "book",
    href: "/portal/administrador/gestion-biblioteca",
  });
  assert.equal(
    portalSectionGroup("administrador", "gestion-biblioteca"),
    portalSectionGroup("administrador", "cursos"),
  );
  assert.ok(
    !sections(["administrador"], ["dashboard.admin", "academic.read"]).includes(
      "gestion-biblioteca",
    ),
  );
  assert.ok(
    !sections(
      ["docente"],
      ["dashboard.teacher", "teaching.manage"],
      "docente",
    ).includes("gestion-biblioteca"),
  );
});
