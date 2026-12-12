import { beforeAll, afterAll, beforeEach, it, expect, vi } from "vitest";
import { createHash } from "node:crypto";
const state = vi.hoisted(() => ({
  records: [],
  tar: null,
  chain: "",
  fail: false,
}));
vi.mock("./store.js", () => ({
  supabase: null,
  readCredentials: async () => state.records,
  saveCredentials: vi.fn(),
}));
vi.mock("./registry.js", () => ({
  health: async () => ({ reachable: true }),
  register: vi.fn(),
  updateTar: vi.fn(),
  checksum: () => "0xabc",
  chainChecksum: async () => state.chain,
  readTar: async () => {
    if (state.fail) throw new Error("RPC offline");
    return state.tar;
  },
}));
let server, base;
const token = "a".repeat(64);
beforeAll(async () => {
  const { app } = await import("./index.js");
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});
afterAll(() => new Promise((resolve) => server.close(resolve)));
beforeEach(() => {
  state.fail = false;
  state.chain = "0xabc";
  state.tar = {
    id: "urn:tar:test",
    version: 1,
    checksum: "0xabc",
    data: {
      credentialId: "VD-TEST",
      status: "active",
      holder: { name: "Test graduate", studentId: "PRIVATE-STUDENT-ID" },
    },
  };
  state.records = [
    {
      credentialId: "VD-TEST",
      tarId: "urn:tar:test",
      shares: [
        {
          tokenHash: createHash("sha256").update(token).digest("hex"),
          expiresAt: new Date(Date.now() + 60000).toISOString(),
          disabled: false,
        },
      ],
    },
  ];
});
async function verify() {
  const res = await fetch(`${base}/api/verify?token=${token}`);
  return { res, data: await res.json() };
}
it("returns valid only when registry and contract match and omits the student identifier", async () => {
  const { data } = await verify();
  expect(data.outcome).toBe("valid");
  expect(data.tar.data.holder).toEqual({ name: "Test graduate" });
  expect(data.local).toBeUndefined();
});
it("distinguishes revocation from integrity validity", async () => {
  state.tar.data.status = "revoked";
  const { data } = await verify();
  expect(data.authentic).toBe(true);
  expect(data.outcome).toBe("revoked");
});
it("reports tampering when the blockchain differs", async () => {
  state.chain = "0xdef";
  expect((await verify()).data.outcome).toBe("tampered");
});
it("reports tampering when registry metadata differs", async () => {
  state.tar.checksum = "0xdef";
  expect((await verify()).data.outcome).toBe("tampered");
});
it("does not verify expired links", async () => {
  state.records[0].shares[0].expiresAt = new Date(
    Date.now() - 1000,
  ).toISOString();
  expect((await verify()).res.status).toBe(404);
});
it("does not verify disabled links", async () => {
  state.records[0].shares[0].disabled = true;
  expect((await verify()).data.outcome).toBe("not_found");
});
it("rejects links with invalid expiration dates", async () => {
  state.records[0].shares[0].expiresAt = "invalid";
  expect((await verify()).res.status).toBe(404);
});
it("rejects substitution with a different valid TAR", async () => {
  state.tar.id = "urn:tar:other";
  expect((await verify()).data.outcome).toBe("tampered");
});
it("rejects a mismatched credential identity even with matching checksums", async () => {
  state.tar.data.credentialId = "VD-OTHER";
  expect((await verify()).data.outcome).toBe("tampered");
});
it("rejects malformed origins and invalid login input without server errors", async () => {
  expect(
    (
      await fetch(base + "/api/login", {
        method: "POST",
        headers: { origin: "null", "content-type": "application/json" },
        body: "{}",
      })
    ).status,
  ).toBe(403);
  expect(
    (
      await fetch(base + "/api/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      })
    ).status,
  ).toBe(400);
});
it("does not classify outages as tampering", async () => {
  state.fail = true;
  const { res, data } = await verify();
  expect(res.status).toBe(503);
  expect(data.outcome).toBe("unavailable");
});
it("rejects anonymous credential lists", async () => {
  expect((await fetch(base + "/api/credentials")).status).toBe(401);
});
it("rejects direct public credential-ID searches", async () => {
  const res = await fetch(base + "/api/verify?id=VD-TEST");
  expect(res.status).toBe(404);
});
it("rejects cross-origin sign-in", async () => {
  const res = await fetch(base + "/api/login", {
    method: "POST",
    headers: {
      origin: "https://attacker.invalid",
      "content-type": "application/json",
    },
    body: "{}",
  });
  expect(res.status).toBe(403);
});
