import { readFile } from "node:fs/promises";

const targets = {
  local: { web: "http://localhost:3000", api: "http://localhost:4100" },
  docker: { web: "http://127.0.0.1:13000", api: "http://127.0.0.1:14100" },
};
const [, , mode, credentialsPath] = process.argv;
if (!Object.hasOwn(targets, mode) || !credentialsPath) {
  throw new Error(
    "Uso: node scripts/measure-demo-load.mjs <local|docker> <archivo privado de la demo>",
  );
}
const { web, api } = targets[mode];
const prefix = `${api}/api/v1/`;
const scenarios = [
  {
    role: "estudiante",
    lanes: 3,
    path: "academic/progress/student-home",
    publicPath: "courses?limit=8",
  },
  {
    role: "docente",
    lanes: 3,
    path: "academic/teaching/report/deliveries",
    publicPath: "library?limit=8",
  },
  {
    role: "administrador",
    lanes: 2,
    path: "academic/dashboard?days=30",
    publicPath: "courses?limit=8",
  },
  {
    role: "administrador_general",
    lanes: 2,
    path: "analytics/data-center?indicator=courses&courseState=publicado&days=30",
    publicPath: "library?limit=8",
  },
];
const accounts = (await readFile(credentialsPath, "utf8"))
  .split(/\r?\n/)
  .map((line) => line.split(" | "))
  .filter(
    ([, , email, password]) => email?.endsWith("@esapiens.test") && password,
  );

async function request(path, options = {}) {
  return fetch(prefix + path, {
    ...options,
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
}

const readiness = await request("health/ready");
if (!readiness.ok || (await readiness.json()).status !== "ok") {
  throw new Error(`El gateway de la demo ${mode} no está listo.`);
}

const workers = [];

async function measure(duration, samples) {
  const start = performance.now();
  const deadline = start + duration;
  await Promise.all(
    workers.map(async ({ cookie, path, publicPath }, index) => {
      let sequence = index % 5;
      while (performance.now() < deadline) {
        const isPublic = sequence++ % 5 === 0;
        const route = isPublic ? publicPath : path;
        const before = performance.now();
        let error;
        try {
          const response = await request(
            route,
            isPublic ? {} : { headers: { cookie } },
          );
          await response.arrayBuffer();
          if (!response.ok) error = String(response.status);
        } catch (failure) {
          error = failure.name === "TimeoutError" ? "timeout" : "transport";
        }
        const sample = samples.get(route);
        sample.latencies.push(performance.now() - before);
        if (error) sample.errors[error] = (sample.errors[error] ?? 0) + 1;
      }
    }),
  );
  return performance.now() - start;
}

const emptySamples = () =>
  new Map(
    scenarios
      .flatMap(({ path, publicPath }) => [path, publicPath])
      .map((path) => [path, { latencies: [], errors: {} }]),
  );
const errorCount = (errors) =>
  Object.values(errors).reduce((n, value) => n + value, 0);

try {
  for (const scenario of scenarios) {
    const account = accounts.find(([role]) => role === scenario.role);
    if (!account)
      throw new Error(`Falta la cuenta ficticia para ${scenario.role}.`);
    const [, , email, password] = account;
    for (let lane = 0; lane < scenario.lanes; lane++) {
      const login = await request("identity/login", {
        method: "POST",
        headers: { Origin: web, "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!login.ok)
        throw new Error(
          `No inició la sesión de ${scenario.role}: HTTP ${login.status}.`,
        );
      await login.arrayBuffer();
      const cookie = login.headers
        .getSetCookie()
        .map((value) => value.split(";", 1)[0])
        .join("; ");
      if (!cookie || workers.some((worker) => worker.cookie === cookie)) {
        throw new Error("Cada trabajador requiere una sesión distinta.");
      }
      workers.push({ ...scenario, cookie });
    }
  }

  const warmupMs = 15_000;
  const warmup = emptySamples();
  await measure(warmupMs, warmup);
  for (const [path, { errors }] of warmup) {
    if (errorCount(errors))
      throw new Error(
        `Falló el calentamiento de ${path}: ${JSON.stringify(errors)}.`,
      );
  }

  const startedAt = new Date().toISOString();
  const samples = emptySamples();
  const elapsedMs = await measure(300_000, samples);
  const routes = [...samples].map(([path, { latencies, errors }]) => {
    latencies.sort((a, b) => a - b);
    const requests = latencies.length;
    const failures = errorCount(errors);
    return {
      path: `/api/v1/${path}`,
      requests,
      p95Ms: Number(latencies[Math.ceil(requests * 0.95) - 1].toFixed(2)),
      failures,
      errorPct: Number(((100 * failures) / requests).toFixed(4)),
      errors,
    };
  });
  const requests = routes.reduce((n, route) => n + route.requests, 0);
  const failures = routes.reduce((n, route) => n + route.failures, 0);
  console.log(
    JSON.stringify(
      {
        mode,
        gateway: api,
        startedAt,
        warmupSeconds: warmupMs / 1000,
        durationSeconds: Number((elapsedMs / 1000).toFixed(2)),
        concurrency: workers.length,
        sessions: workers.length,
        requests,
        failures,
        errorPct: Number(((100 * failures) / requests).toFixed(4)),
        routes,
      },
      null,
      2,
    ),
  );
} finally {
  await Promise.allSettled(
    workers.map(async ({ cookie }) => {
      const response = await request("identity/logout", {
        method: "POST",
        headers: { Origin: web, cookie },
      });
      await response.arrayBuffer();
    }),
  );
}
