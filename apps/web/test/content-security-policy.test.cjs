/* eslint-disable @typescript-eslint/no-require-imports -- Node runs this CommonJS test directly. */
const assert = require("node:assert/strict");
const { existsSync, readFileSync } = require("node:fs");
const { createRequire } = require("node:module");
const path = require("node:path");
const { test } = require("node:test");

const web = path.resolve(__dirname, "..");
const webRequire = createRequire(path.join(web, "package.json"));
const ts = webRequire("typescript");
const { renderToStaticMarkup } = webRequire("react-dom/server");
const { NextRequest } = webRequire("next/server");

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
const { proxy, config } = load(src("proxy.ts"));

function directives(policy) {
  return new Map(
    policy.split(";").map((part) => {
      const [name, ...values] = part.trim().split(/\s+/);
      return [name, values];
    }),
  );
}

function page(url = "http://localhost:3000/cursos") {
  const response = proxy(new NextRequest(url));
  const policy = response.headers.get("content-security-policy");
  const nonce = /'nonce-([A-Za-z0-9+/=]+)'/.exec(policy ?? "")?.[1];
  return { response, policy, nonce };
}

test("la cabecera CSP exige script-src con nonce y strict-dynamic", () => {
  const { response, policy, nonce } = page();
  assert.ok(policy && nonce, "falta la CSP o su nonce");
  const csp = directives(policy);
  assert.deepEqual(csp.get("script-src"), [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
  ]);
  assert.deepEqual(csp.get("default-src"), ["'self'"]);
  assert.deepEqual(csp.get("object-src"), ["'none'"]);
  assert.deepEqual(csp.get("frame-ancestors"), ["'none'"]);
  assert.deepEqual(csp.get("base-uri"), ["'self'"]);
  assert.deepEqual(csp.get("form-action"), ["'self'"]);
  assert.deepEqual(csp.get("connect-src"), ["'self'"]);
  assert.ok(!policy.includes("'unsafe-eval'"));
  // Fuera de producción con HTTPS no se fuerza la actualización de esquema.
  assert.ok(!csp.has("upgrade-insecure-requests"));
  // Next.js recibe el mismo nonce para sus scripts y el layout para el de tema.
  assert.equal(response.headers.get("x-middleware-request-x-nonce"), nonce);
  assert.equal(
    response.headers.get("x-middleware-request-content-security-policy"),
    policy,
  );
});

test("el nonce cambia entre dos peticiones", () => {
  const first = page();
  const second = page("http://localhost:3000/");
  assert.ok(first.nonce && second.nonce);
  assert.notEqual(first.nonce, second.nonce);
  assert.ok(Buffer.from(first.nonce, "base64").length >= 16);
});

test("upgrade-insecure-requests solo en producción con HTTPS", () => {
  const { contentSecurityPolicy } = load(
    src("shared/security/content-security-policy.ts"),
  );
  const https = contentSecurityPolicy("n", { development: false, https: true });
  assert.ok(directives(https).has("upgrade-insecure-requests"));
  const dev = contentSecurityPolicy("n", { development: true, https: false });
  assert.deepEqual(directives(dev).get("script-src"), [
    "'self'",
    "'nonce-n'",
    "'strict-dynamic'",
    "'unsafe-eval'",
  ]);
});

test("el proxy omite /api, recursos estáticos y prefetch del router", () => {
  const [matcher] = config.matcher;
  const pattern = new RegExp(`^${matcher.source}$`);
  for (const route of ["/", "/cursos", "/portal/estudiante", "/login"])
    assert.ok(pattern.test(route), route);
  for (const route of [
    "/api/identity/me",
    "/_next/static/x.js",
    "/favicon.ico",
  ])
    assert.ok(!pattern.test(route), route);
  assert.deepEqual(matcher.missing, [
    { type: "header", key: "next-router-prefetch" },
  ]);
});

test("el script de tema del layout lleva el nonce de la petición", async () => {
  const { default: RootLayout } = load(src("app/layout.tsx"), {
    "next/headers": {
      headers: async () => new Headers({ "x-nonce": "bm9uY2UtZGUtcHJ1ZWJh" }),
    },
    "next/font/local": () => ({ variable: "font" }),
    "./globals.css": {},
  });
  const html = renderToStaticMarkup(await RootLayout({ children: null }));
  assert.match(
    html,
    /<script nonce="bm9uY2UtZGUtcHJ1ZWJh">try\{document\.documentElement\.dataset\.theme=/,
  );
});
