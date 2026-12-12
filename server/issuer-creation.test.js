import { beforeAll, afterAll, it, expect, vi } from "vitest";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
vi.mock("./store.js", () => ({
  supabase: null,
  readCredentials: async () => [],
  saveCredentials: vi.fn(),
}));
let server, base, dir, admin, student, issuer;
async function request(route, body, cookie) {
  const response = await fetch(base + route, {
    method: body ? "POST" : "GET",
    headers: {
      "content-type": "application/json",
      ...(cookie ? { cookie } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { response, data: await response.json() };
}
async function signIn(email, password = "VeriDegreeDemo2026!") {
  const result = await request("/api/login", { email, password });
  return {
    ...result,
    cookie: result.response.headers.get("set-cookie")?.split(";")[0],
  };
}
beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "vd-issuer-test-"));
  vi.stubEnv("VD_ISSUERS_FILE", path.join(dir, "issuers.json"));
  const { app } = await import("./index.js");
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
  admin = (await signIn("admin@veridegree.local")).cookie;
  student = (await signIn("student@veridegree.local")).cookie;
  issuer = (await signIn("issuer@veridegree.local")).cookie;
});
afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  await rm(dir, { recursive: true, force: true });
  vi.unstubAllEnvs();
});
it("allows only administrators to create issuer accounts", async () => {
  const body = {
    name: "Demo Registrar",
    email: "registrar@example.test",
    institution: "Test University",
  };
  expect((await request("/api/admin/issuers", body)).response.status).toBe(401);
  expect(
    (await request("/api/admin/issuers", body, student)).response.status,
  ).toBe(403);
  expect(
    (await request("/api/admin/issuers", body, issuer)).response.status,
  ).toBe(403);
});
it("validates fields and rejects client-selected roles or approval", async () => {
  expect(
    (
      await request(
        "/api/admin/issuers",
        { name: "X", email: "invalid", institution: "X" },
        admin,
      )
    ).response.status,
  ).toBe(400);
  expect(
    (
      await request(
        "/api/admin/issuers",
        {
          name: "Registrar",
          email: "registrar@example.test",
          institution: "University",
          role: "admin",
          approved: true,
        },
        admin,
      )
    ).response.status,
  ).toBe(400);
});
it("creates a persistent pending issuer with a hashed password and enforces approval on existing sessions", async () => {
  const body = {
    name: "Demo Registrar",
    email: " REGISTRAR@EXAMPLE.TEST ",
    institution: "Test University",
  };
  const { response, data } = await request("/api/admin/issuers", body, admin);
  expect(response.status).toBe(201);
  expect(data.user).toMatchObject({
    email: "registrar@example.test",
    role: "issuer",
    approved: false,
    institution: "Test University",
  });
  expect(data.password.length).toBeGreaterThanOrEqual(20);
  expect(data.user.passwordHash).toBeUndefined();
  expect(data.user.salt).toBeUndefined();
  const disk = await readFile(path.join(dir, "issuers.json"), "utf8");
  expect(disk).not.toContain(data.password);
  expect(JSON.parse(disk)[0].passwordHash).toMatch(/^[0-9a-f]{128}$/);
  const signedIn = await signIn("registrar@example.test", data.password);
  expect(signedIn.response.status).toBe(200);
  expect(
    (await request("/api/credentials", {}, signedIn.cookie)).response.status,
  ).toBe(403);
  expect(
    (
      await request(
        "/api/admin/issuers",
        { ...body, email: "registrar@example.test" },
        admin,
      )
    ).response.status,
  ).toBe(409);
  const list = await request("/api/admin/issuers", null, admin);
  expect(list.data.find((u) => u.id === data.user.id)).not.toHaveProperty(
    "passwordHash",
  );
  expect(list.data.find((u) => u.id === data.user.id)).not.toHaveProperty(
    "password",
  );
  expect(
    (
      await request(
        `/api/admin/issuers/${data.user.id}`,
        { approved: true },
        admin,
      )
    ).response.status,
  ).toBe(200);
  expect(
    (await request("/api/credentials", {}, signedIn.cookie)).response.status,
  ).toBe(400);
  await request(
    `/api/admin/issuers/${data.user.id}`,
    { approved: false },
    admin,
  );
  expect(
    (await request("/api/credentials", {}, signedIn.cookie)).response.status,
  ).toBe(403);
  vi.resetModules();
  const auth = await import("./auth.js");
  const reloaded = await auth.login({
    body: { email: "registrar@example.test", password: data.password },
    ip: "reload-test",
  });
  expect(reloaded.user.id).toBe(data.user.id);
  expect(reloaded.user.approved).toBe(false);
});
