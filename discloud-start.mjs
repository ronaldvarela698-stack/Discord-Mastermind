import { execSync } from "child_process";
import { fileURLToPath } from "url";
import path from "path";

const root = path.dirname(fileURLToPath(import.meta.url));

function run(cmd) {
  console.log(`\n▶ ${cmd}`);
  execSync(cmd, { stdio: "inherit", cwd: root });
}

console.log("🚀 Iniciando Inteligente Bot para Discloud...");

run("npm install -g pnpm@10 --quiet");
run("pnpm install --frozen-lockfile --ignore-scripts");
run("pnpm --filter @workspace/api-server run build");

console.log("✅ Build listo, iniciando bot...");
await import("./artifacts/api-server/dist/index.mjs");
