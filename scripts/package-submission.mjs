import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";
const root = fileURLToPath(new URL("../", import.meta.url));
function git(args) {
  const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
  if (result.status !== 0) throw new Error(result.stderr || "Git failed.");
  return result.stdout.trim();
}
if (git(["status", "--porcelain"]))
  throw new Error(
    "Commit source changes before creating the submission archive.",
  );
mkdirSync(path.join(root, "output"), { recursive: true });
const destination = path.join(root, "output", "VeriDegree-submission.zip");
git([
  "archive",
  "--format=zip",
  "--prefix=VeriDegree/",
  `--output=${destination}`,
  "HEAD",
]);
const sha256 = createHash("sha256")
  .update(readFileSync(destination))
  .digest("hex");
writeFileSync(
  destination + ".sha256",
  `${sha256}  VeriDegree-submission.zip\n`,
);
console.log(
  `Submission source: ${destination}\nCommit: ${git(["rev-parse", "HEAD"])}\nSHA-256: ${sha256}`,
);
