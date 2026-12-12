import { reactive } from "vue";
import { api } from "./types";
export type User = {
  id: string;
  email: string;
  role: "issuer" | "student" | "admin";
  approved: boolean;
  institution?: string;
};
export const session = reactive<{
  user: User | null;
  mode: string;
  loaded: boolean;
}>({ user: null, mode: "", loaded: false });
export async function loadSession() {
  const result = await api<{ user: User | null; mode: string }>("/api/session");
  Object.assign(session, result, { loaded: true });
}
export async function signOut() {
  await api("/api/logout", { method: "POST" });
  session.user = null;
}
