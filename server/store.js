import { promises as fs } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const dataFile = path.resolve(
  process.env.DATA_DIR || "server/data",
  "credentials.json",
);
let writeQueue = Promise.resolve();
const hasSupabase = Boolean(
  process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY,
);
export const supabase = hasSupabase
  ? createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  : null;

function requireProductionDatabase() {
  if (process.env.VERCEL && !supabase)
    throw new Error(
      "Supabase is not configured. Add SUPABASE_URL and SUPABASE_SECRET_KEY in Vercel.",
    );
}

export async function readCredentials() {
  requireProductionDatabase();
  if (supabase) {
    const { data, error } = await supabase
      .from("credentials")
      .select("record")
      .order("created_at", { ascending: false });
    if (error) throw new Error(`Supabase read failed: ${error.message}`);
    return data.map((row) => row.record);
  }
  try {
    return JSON.parse(await fs.readFile(dataFile, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

export function saveCredentials(records) {
  requireProductionDatabase();
  if (supabase) {
    writeQueue = writeQueue
      .catch(() => {})
      .then(async () => {
        const rows = records.map((record) => ({
          credential_id: record.credentialId,
          tar_id: record.tarId,
          status: record.status,
          record,
        }));
        const { error } = await supabase
          .from("credentials")
          .upsert(rows, { onConflict: "credential_id" });
        if (error) throw new Error(`Supabase write failed: ${error.message}`);
      });
    return writeQueue;
  }
  writeQueue = writeQueue
    .catch(() => {})
    .then(async () => {
      await fs.mkdir(path.dirname(dataFile), { recursive: true });
      await fs.writeFile(dataFile + ".tmp", JSON.stringify(records, null, 2), {
        mode: 0o600,
      });
      await fs.rename(dataFile + ".tmp", dataFile);
    });
  return writeQueue;
}
