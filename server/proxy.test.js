import { beforeAll, afterAll, it, expect, vi } from "vitest";
import express from "express";
import handler from "../api/index.js";
let backend, proxy, base, observed;
beforeAll(async () => {
  const upstream = express();
  upstream.use(express.raw({ type: "*/*", limit: "3mb" }));
  upstream.use((req, res) => {
    observed = { url: req.originalUrl, body: req.body, headers: req.headers };
    if (req.path === "/api/unavailable")
      return res.status(503).json({ outcome: "unavailable" });
    res.setHeader("set-cookie", [
      "vd_session=test-session; HttpOnly; Secure; SameSite=Lax; Path=/",
    ]);
    if (req.path === "/api/document")
      return res
        .type("application/pdf")
        .send(Buffer.from("%PDF-\x00\xff", "latin1"));
    res.json({ ok: true });
  });
  backend = await new Promise((resolve) => {
    const server = upstream.listen(0, "127.0.0.1", () => resolve(server));
  });
  vi.stubEnv("BACKEND_ORIGIN", `http://127.0.0.1:${backend.address().port}`);
  vi.stubEnv("PROXY_KEY", "private-test-proxy-key");
  const app = express();
  app.use(handler);
  proxy = await new Promise((resolve) => {
    const server = app.listen(0, "127.0.0.1", () => resolve(server));
  });
  base = `http://127.0.0.1:${proxy.address().port}`;
});
afterAll(async () => {
  await Promise.all(
    [backend, proxy].map(
      (server) => new Promise((resolve) => server.close(resolve)),
    ),
  );
  vi.unstubAllEnvs();
});
it("preserves API paths, query, origin, cookies and JSON while replacing an untrusted proxy key", async () => {
  const response = await fetch(base + "/api/login?next=demo", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://veridegree.example",
      cookie: "vd_session=abc",
      "x-veridegree-proxy-key": "attacker",
    },
    body: JSON.stringify({ email: "test@example.test" }),
  });
  expect(response.status).toBe(200);
  expect(observed.url).toBe("/api/login?next=demo");
  expect(observed.headers.origin).toBe("https://veridegree.example");
  expect(observed.headers.cookie).toBe("vd_session=abc");
  expect(observed.headers["x-veridegree-proxy-key"]).toBe(
    "private-test-proxy-key",
  );
  expect(JSON.parse(observed.body)).toEqual({ email: "test@example.test" });
  expect(response.headers.get("set-cookie")).toContain("HttpOnly; Secure");
});
it("preserves exact PDF upload and download bytes", async () => {
  const pdf = Buffer.from("%PDF-\x00\xff", "latin1");
  const response = await fetch(base + "/api/document", {
    method: "POST",
    headers: { "content-type": "application/pdf" },
    body: pdf,
  });
  expect(Buffer.from(await response.arrayBuffer())).toEqual(pdf);
  expect(observed.body).toEqual(pdf);
});
it("preserves service-unavailable verification outcomes", async () => {
  const response = await fetch(base + "/api/unavailable");
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ outcome: "unavailable" });
});
it("rejects oversized uploads before sending them to the backend", async () => {
  const response = await fetch(base + "/api/document", {
    method: "POST",
    headers: { "content-type": "application/pdf" },
    body: Buffer.alloc(2 * 1024 * 1024 + 1),
  });
  expect(response.status).toBe(413);
});
