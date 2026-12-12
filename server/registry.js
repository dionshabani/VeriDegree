import crypto from "node:crypto";
import { canonicalize } from "json-canonicalize";

const baseUrl = (
  process.env.REGISTRY_API_URL || "http://localhost:6060/api/v1/TAR"
).replace(/\/$/, "");
let registrationQueue = Promise.resolve();

async function registryRequest(path = "", options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 90000);
  try {
    const response = await fetch(`${baseUrl}${path}`, {
      ...options,
      signal: controller.signal,
      headers: { Accept: "application/json", ...options.headers },
    });
    const text = await response.text();
    const body = text ? JSON.parse(text) : null;
    if (!response.ok)
      throw Object.assign(
        new Error(
          body?.title || body?.detail || `Registry returned ${response.status}`,
        ),
        { status: response.status, body },
      );
    return body;
  } finally {
    clearTimeout(timeout);
  }
}

export function register(payload) {
  const task = registrationQueue.then(() =>
    registryRequest("", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: canonicalize(JSON.parse(JSON.stringify(payload))),
    }),
  );
  registrationQueue = task.catch(() => undefined);
  return task;
}

export function readTar(id) {
  return registryRequest(`/${encodeURIComponent(id)}`);
}
export function updateTar(id, payload) {
  return registryRequest(`/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: canonicalize(JSON.parse(JSON.stringify(payload))),
  });
}
export function checksum(payload) {
  return `0x${crypto.createHash("sha256").update(canonicalize(payload)).digest("hex")}`;
}
export async function chainChecksum(tar) {
  const rpcUrl = process.env.BLOCKCHAIN_RPC_URL || "http://127.0.0.1:8545";
  async function rpc(method, params) {
    const response = await fetch(rpcUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      signal: AbortSignal.timeout(10000),
    });
    const body = await response.json();
    if (!response.ok || body.error)
      throw new Error(body.error?.message || "Blockchain RPC unavailable");
    return body.result;
  }
  const match = /^urn:tar:eip155\.(\d+):(?:0x)?([a-fA-F0-9]{40})$/.exec(tar.id);
  if (!match) throw new Error("Invalid TAR chain identifier");
  if (BigInt(await rpc("eth_chainId", [])) !== BigInt(match[1]))
    throw new Error("Blockchain RPC chain does not match credential");
  const signature = `0x${Buffer.from("getChecksum(uint256)").toString("hex")}`;
  const selector = (await rpc("web3_sha3", [signature])).slice(0, 10);
  // Registry API versions start at 1; the official TAR contract indexes from 0.
  return rpc("eth_call", [
    {
      to: `0x${match[2]}`,
      data:
        selector +
        BigInt(tar.version - 1)
          .toString(16)
          .padStart(64, "0"),
    },
    "latest",
  ]);
}
export async function health() {
  const [registry, blockchain] = await Promise.allSettled([
    fetch(baseUrl.replace("/api/v1/TAR", "/swagger/index.html"), {
      signal: AbortSignal.timeout(2500),
    }).then((r) => r.ok),
    fetch(process.env.BLOCKCHAIN_RPC_URL || "http://127.0.0.1:8545", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "eth_chainId",
        params: [],
      }),
      signal: AbortSignal.timeout(2500),
    }).then(async (r) => {
      const body = await r.json();
      return r.ok && !body.error && /^0x[0-9a-f]+$/i.test(body.result || "");
    }),
  ]);
  const registryReachable =
    registry.status === "fulfilled" && registry.value === true;
  const blockchainReachable =
    blockchain.status === "fulfilled" && blockchain.value === true;
  return {
    reachable: registryReachable && blockchainReachable,
    registryReachable,
    blockchainReachable,
  };
}
