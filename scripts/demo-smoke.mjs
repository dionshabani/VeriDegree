import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
const base = process.env.TEST_BASE_URL || "http://127.0.0.1:8787";
async function call(path, options = {}) {
  const res = await fetch(base + path, options);
  const data = await res.json();
  assert.ok(res.ok, JSON.stringify(data));
  return { res, data };
}
const login = await call("/api/login", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    email: "issuer@veridegree.local",
    password: "VeriDegreeDemo2026!",
  }),
});
const cookie = login.res.headers.get("set-cookie").split(";")[0];
const { data: run } = await call("/api/demo/start", {
  method: "POST",
  headers: { cookie },
});
assert.equal(run.record.demonstration, true);
assert.ok(run.record.document.tarId.startsWith("urn:tar:"));
const root = `/api/demo/${run.record.credentialId}`;
const query = `?token=${run.token}`;
const verified = (await call(root + query)).data;
assert.equal(verified.outcome, "valid");
assert.equal(verified.issuerApprovedAtIssue, true);
const candidate = {
  name: run.record.payload.holder.name,
  degree: run.record.payload.qualification.title,
  graduationDate: run.record.payload.graduatedAt,
};
const compare = async (values) =>
  (
    await call(root + "/compare" + query, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ candidate: values }),
    })
  ).data;
const original = await compare(candidate);
assert.equal(original.outcome, "valid");
assert.equal(original.differences.length, 0);
const changed = await compare({ ...candidate, degree: "Doctor of Philosophy" });
assert.equal(changed.outcome, "tampered");
assert.equal(changed.differences.length, 1);
assert.notEqual(
  changed.candidateChecksum.toLowerCase(),
  changed.onChainChecksum.toLowerCase(),
);
assert.equal(
  (await call(root + query)).data.record.payload.qualification.title,
  candidate.degree,
);
const originalPDF = Buffer.from(
  await (await fetch(base + root + "/document" + query)).arrayBuffer(),
);
const modifiedPDF = Buffer.from(
  await (
    await fetch(base + root + "/document" + query + "&altered=1")
  ).arrayBuffer(),
);
const checkFile = async (bytes) =>
  (
    await call(root + "/verify-file" + query, {
      method: "POST",
      headers: { "Content-Type": "application/pdf" },
      body: bytes,
    })
  ).data;
const exact = await checkFile(originalPDF);
assert.equal(exact.fileOutcome, "exact_match");
assert.equal(exact.proofValid, true);
const mismatch = await checkFile(modifiedPDF);
assert.equal(mismatch.fileOutcome, "different_file");
assert.notEqual(mismatch.registeredHash, mismatch.uploadedHash);
const oneByte = Buffer.from(originalPDF);
oneByte[oneByte.length - 2] ^= 1;
assert.equal((await checkFile(oneByte)).fileOutcome, "different_file");
await call(`/api/credentials/${run.record.credentialId}/revoke`, {
  method: "POST",
  headers: { cookie, "Content-Type": "application/json" },
  body: JSON.stringify({ reason: "Jury demonstration smoke test" }),
});
assert.equal((await call(root + query)).data.outcome, "revoked");
const afterRevocation = await checkFile(originalPDF);
assert.equal(afterRevocation.fileOutcome, "exact_match");
assert.equal(afterRevocation.credentialOutcome, "revoked");
assert.equal(
  (await fetch(base + root + "?token=" + "b".repeat(64))).status,
  404,
);
await mkdir("tmp/pdfs", { recursive: true });
await writeFile("tmp/pdfs/jury-original.pdf", originalPDF);
await writeFile("tmp/pdfs/jury-modified.pdf", modifiedPDF);
console.log(
  "PASS: two real TARs, original/altered field comparison, unchanged original record, exact PDF bytes, appended and single-byte changes, direct blockchain proof, revoked credential with intact file, invalid sharing token.",
);
console.log(`Test demonstration: ${run.record.credentialId}`);
