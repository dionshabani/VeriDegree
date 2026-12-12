import ganache from "ganache";
import { mkdirSync } from "node:fs";
mkdirSync(".runtime/chain", { recursive: true });
const server = ganache.server({
  chain: { chainId: 31337, hardfork: "shanghai" },
  wallet: {
    mnemonic: "test test test test test test test test test test test junk",
  },
  database: { dbPath: ".runtime/chain" },
  logging: { quiet: true },
});
await server.listen(8545, "127.0.0.1");
console.log(
  "Persistent local Ethereum chain ready on 127.0.0.1:8545 (chain 31337)",
);
let closing = false;
async function shutdown() {
  if (closing) return;
  closing = true;
  await server.close();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
