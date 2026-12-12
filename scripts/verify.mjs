import { spawnSync } from "node:child_process";
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
for (const task of ["test", "build"]) {
  const result = spawnSync(npm, ["run", task], {
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.error || result.status !== 0) process.exit(result.status || 1);
}
console.log(
  "VeriDegree tests and production build passed. Live Registry checks: npm run test:live",
);
