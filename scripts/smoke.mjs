import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
const base = process.env.TEST_BASE_URL || "http://127.0.0.1:8787";
async function request(path, { cookie, ...options } = {}) {
  const res = await fetch(base + path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { cookie } : {}),
      ...options.headers,
    },
  });
  const data = await res.json().catch(() => null);
  return { res, data };
}
async function login(role) {
  const { res, data } = await request("/api/login", {
    method: "POST",
    body: JSON.stringify({
      email: `${role}@veridegree.local`,
      password: "VeriDegreeDemo2026!",
    }),
  });
  assert.equal(res.status, 200, JSON.stringify(data));
  return res.headers.get("set-cookie").split(";")[0];
}
assert.equal((await request("/api/credentials")).res.status, 401);
assert.equal(
  (await request("/api/credentials", { method: "POST", body: "{}" })).res
    .status,
  401,
);
const issuer = await login("issuer"),
  student = await login("student"),
  admin = await login("admin");
assert.equal(
  (
    await request("/api/credentials", {
      cookie: student,
      method: "POST",
      body: "{}",
    })
  ).res.status,
  403,
);
assert.equal(
  (await request("/api/admin/issuers", { cookie: student })).res.status,
  403,
);
assert.equal(
  (await request("/api/admin/issuers", { cookie: admin })).res.status,
  200,
);
await request("/api/admin/issuers/demo-issuer", {
  cookie: admin,
  method: "POST",
  body: '{"approved":false}',
});
assert.equal(
  (
    await request("/api/credentials", {
      cookie: issuer,
      method: "POST",
      body: "{}",
    })
  ).res.status,
  403,
);
await request("/api/admin/issuers/demo-issuer", {
  cookie: admin,
  method: "POST",
  body: '{"approved":true}',
});
const issued = await request("/api/credentials", {
  cookie: issuer,
  method: "POST",
  body: JSON.stringify({
    studentName: "Arta Krasniqi (Security Demo)",
    studentId: `DEMO-SEC-${Date.now()}`,
    studentEmail: "student@veridegree.local",
    degree: "Bachelor of Science",
    field: "Computer Science",
    issueDate: "2026-11-30",
    graduationDate: "2026-07-15",
    institution: "Spoofed issuer",
  }),
});
assert.equal(issued.res.status, 201, JSON.stringify(issued.data));
const id = issued.data.credentialId;
assert.equal(issued.data.payload.issuer.name, "University of Prishtina (Demo)");
assert.ok(
  (await request("/api/credentials", { cookie: student })).data.some(
    (r) => r.credentialId === id,
  ),
);
assert.equal((await request("/api/verify?id=" + id)).res.status, 404);
const share = await request(`/api/credentials/${id}/shares`, {
  cookie: student,
  method: "POST",
  body: '{"days":7}',
});
assert.equal(share.res.status, 201);
const token = share.data.token;
let verify = await request("/api/verify?token=" + token);
assert.equal(verify.data.outcome, "valid");
assert.equal(
  verify.data.onChainChecksum.toLowerCase(),
  verify.data.computedChecksum.toLowerCase(),
);
assert.equal(verify.data.tar.data.holder.studentId, undefined);
const pdf = await fetch(
  `${base}/api/credentials/${id}/certificate?token=${token}&lang=sq`,
  { headers: { cookie: student } },
);
assert.equal(pdf.status, 200);
const bytes = Buffer.from(await pdf.arrayBuffer());
assert.equal(bytes.subarray(0, 4).toString(), "%PDF");
await mkdir("tmp/pdfs", { recursive: true });
await writeFile("tmp/pdfs/certificate-sq.pdf", bytes);
assert.equal(
  (
    await request(`/api/credentials/${id}/revoke`, {
      cookie: student,
      method: "POST",
      body: '{"reason":"Test"}',
    })
  ).res.status,
  403,
);
const revoked = await request(`/api/credentials/${id}/revoke`, {
  cookie: issuer,
  method: "POST",
  body: '{"reason":"Security smoke test"}',
});
assert.equal(revoked.res.status, 200, JSON.stringify(revoked.data));
verify = await request("/api/verify?token=" + token);
assert.equal(verify.data.outcome, "revoked");
await request(`/api/credentials/${id}/shares/${share.data.id}/disable`, {
  cookie: student,
  method: "POST",
});
assert.equal((await request("/api/verify?token=" + token)).res.status, 404);
const csv =
  'studentName,studentId,studentEmail,degree,field,issueDate,graduationDate\n"Krasniqi, Arta",CSV-1,student@veridegree.local,Bachelor,Computing,2026-11-30,2026-07-15';
const preview = await request("/api/import", {
  cookie: issuer,
  method: "POST",
  body: JSON.stringify({ csv, preview: true }),
});
assert.equal(preview.data.count, 1);
assert.equal(preview.data.rows[0].studentName, "Krasniqi, Arta");
const imported = await request("/api/import", {
  cookie: issuer,
  method: "POST",
  body: JSON.stringify({ csv, preview: false }),
});
assert.equal(imported.data.results[0].ok, true);
const logout = await request("/api/logout", {
  cookie: student,
  method: "POST",
});
assert.equal(logout.res.status, 200);
assert.equal(
  (await request("/api/credentials", { cookie: student })).res.status,
  401,
);
console.log(
  "PASS: anonymous access, role restrictions, approval suspension, issuer spoof prevention, student ownership, direct lookup privacy, chain verification, PDF, revocation, disabled links, quoted CSV preview/import, logout.",
);
