import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(
  new URL("../apps/api/package.json", import.meta.url),
);
const output = new URL("../apps/web/public/api/docs/", import.meta.url);
mkdirSync(output, { recursive: true });
for (const name of [
  "swagger-ui-bundle.js",
  "swagger-ui-standalone-preset.js",
  "swagger-ui.css",
  "favicon-16x16.png",
  "favicon-32x32.png",
]) {
  copyFileSync(
    require.resolve("swagger-ui-dist/" + name),
    fileURLToPath(new URL(name, output)),
  );
}
