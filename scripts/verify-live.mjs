import { spawnSync } from "node:child_process";
for (const file of ["scripts/smoke.mjs", "scripts/demo-smoke.mjs"]) {
  const result = spawnSync(process.execPath, [file], { stdio: "inherit" });
  if (result.error || result.status !== 0) process.exit(result.status || 1);
}
