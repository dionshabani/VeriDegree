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
  error: string;
}>({ user: null, mode: "", loaded: false, error: "" });
export async function loadSession() {
  try {
    const result = await api<{ user: User | null; mode: string }>(
      "/api/session",
    );
    Object.assign(session, result, { loaded: true, error: "" });
  } catch (error) {
    Object.assign(session, {
      user: null,
      mode: "unavailable",
      loaded: false,
      error: (error as Error).message,
    });
  }
}
export async function signOut() {
  await api("/api/logout", { method: "POST" });
  session.user = null;
}
