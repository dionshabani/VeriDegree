import { afterEach, it, expect, vi } from "vitest";
import { health } from "./registry.js";
afterEach(() => vi.unstubAllGlobals());
it("requires both a successful Registry response and a working blockchain", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url) =>
      String(url).includes("swagger")
        ? new Response("", { status: 200 })
        : Response.json({ result: "0x7a69" }),
    ),
  );
  expect(await health()).toEqual({
    reachable: true,
    registryReachable: true,
    blockchainReachable: true,
  });
});
it("does not report a server error page as a healthy Registry", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url) =>
      String(url).includes("swagger")
        ? new Response("", { status: 500 })
        : Response.json({ result: "0x7a69" }),
    ),
  );
  expect((await health()).reachable).toBe(false);
});
it("reports a blockchain outage honestly without disclosing private service URLs", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url) => {
      if (String(url).includes("swagger"))
        return new Response("", { status: 200 });
      throw new Error("private RPC unavailable");
    }),
  );
  expect(await health()).toEqual({
    reachable: false,
    registryReachable: true,
    blockchainReachable: false,
  });
});
