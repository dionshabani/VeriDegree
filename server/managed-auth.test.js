import { beforeAll, afterAll, it, expect, vi } from "vitest";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
let dir, auth;
const password = "private-managed-test-password-123456";
beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "vd-managed-"));
  vi.stubEnv("MANAGED_LOCAL_AUTH", "true");
  vi.stubEnv("DATA_DIR", dir);
  vi.stubEnv("BOOTSTRAP_ADMIN_EMAIL", "owner@example.test");
  vi.stubEnv("BOOTSTRAP_ADMIN_PASSWORD", password);
  vi.stubEnv("SUPABASE_URL", "");
  vi.stubEnv("SUPABASE_SECRET_KEY", "");
  vi.stubEnv("VERCEL", "");
  auth = await import("./auth.js");
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await rm(dir, { recursive: true, force: true });
});
const request = (email, value) => ({
  body: { email, password: value },
  ip: "127.0.0.1",
});
it("disables all public demo accounts when managed authentication is selected", async () => {
  expect(auth.authMode).toBe("local-managed");
  await expect(
    auth.login(request("admin@veridegree.local", "VeriDegreeDemo2026!")),
  ).rejects.toMatchObject({ status: 401 });
  expect(
    (await auth.login(request("owner@example.test", password))).user.role,
  ).toBe("admin");
});
it("persists only hashed issuer passwords and applies suspension to existing sessions", async () => {
  const created = await auth.createIssuer(
    {
      name: "Registrar",
      email: "registrar@example.test",
      institution: "Test University",
    },
    { id: "hosted-admin" },
  );
  const stored = await readFile(path.join(dir, "issuers.json"), "utf8");
  expect(stored).not.toContain(created.password);
  const signedIn = await auth.login(
    request(created.user.email, created.password),
  );
  const req = { headers: { cookie: `vd_session=${signedIn.token}` } };
  await auth.approveIssuer(created.user.id, true);
  await auth.identify(req, {}, () => {});
  expect(req.user.approved).toBe(true);
  await auth.approveIssuer(created.user.id, false);
  await auth.identify(req, {}, () => {});
  expect(req.user.approved).toBe(false);
  expect(await auth.issuerAccounts()).toHaveLength(1);
});
