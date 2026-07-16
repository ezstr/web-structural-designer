import { spawn } from "node:child_process";

const command = process.argv[2];
if (!command || !["dev", "build", "start"].includes(command)) {
  throw new Error("Usage: node scripts/run-vinext.mjs <dev|build|start>");
}

const runner = process.platform === "win32" ? "npx.cmd" : "npx";
const child = spawn(runner, ["vinext", command], {
  env: { ...process.env, WRANGLER_LOG_PATH: ".wrangler/wrangler.log" },
  stdio: "inherit",
  shell: process.platform === "win32",
});
child.on("exit", (code) => process.exit(code ?? 1));
