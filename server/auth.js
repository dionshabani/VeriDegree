import {
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { supabase } from "./store.js";
import { createClient } from "@supabase/supabase-js";

const sessions = new Map();
const demoEnabled =
  !process.env.VERCEL &&
  !supabase &&
  process.env.MANAGED_LOCAL_AUTH !== "true" &&
  process.env.NODE_ENV !== "production";
const managedLocal =
  !process.env.VERCEL && !supabase && process.env.MANAGED_LOCAL_AUTH === "true";
const localAuth = demoEnabled || managedLocal;
if (
  managedLocal &&
  (!process.env.DATA_DIR ||
    !process.env.BOOTSTRAP_ADMIN_EMAIL ||
    (process.env.BOOTSTRAP_ADMIN_PASSWORD || "").length < 24)
)
  throw new Error(
    "Managed hosting requires persistent DATA_DIR and private administrator credentials (24+ characters).",
  );
const managedAdmin = managedLocal
  ? {
      id: "hosted-admin",
      email: process.env.BOOTSTRAP_ADMIN_EMAIL.toLowerCase(),
      role: "admin",
      approved: true,
      salt: "veridegree-managed-bootstrap",
      passwordHash: scryptSync(
        process.env.BOOTSTRAP_ADMIN_PASSWORD,
        "veridegree-managed-bootstrap",
        64,
      ).toString("hex"),
    }
  : null;
const demoPassword = scryptSync(
  "VeriDegreeDemo2026!",
  "veridegree-local-demo",
  64,
);
const demoUsers = [
  {
    id: "demo-admin",
    email: "admin@veridegree.local",
    role: "admin",
    approved: true,
  },
  {
    id: "demo-issuer",
    email: "issuer@veridegree.local",
    role: "issuer",
    approved: true,
    institution: "University of Prishtina (Demo)",
  },
  {
    id: "demo-student",
    email: "student@veridegree.local",
    role: "student",
    approved: true,
  },
];
const attempts = new Map();
const issuerFile =
  process.env.VD_ISSUERS_FILE ||
  path.resolve(process.env.DATA_DIR || "server/data", "issuers.json");
let accountQueue = Promise.resolve();
async function localIssuers() {
  try {
    return JSON.parse(await fs.readFile(issuerFile, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}
function localProfile(user) {
  const { passwordHash, salt, ...safe } = user;
  return safe;
}
async function localUser(idOrEmail) {
  return [
    ...(demoEnabled ? demoUsers : managedAdmin ? [managedAdmin] : []),
    ...(await localIssuers()),
  ].find((user) => user.id === idOrEmail || user.email === idOrEmail);
}
export const authMode = demoEnabled
  ? "local-demo"
  : managedLocal
    ? "local-managed"
    : "supabase";
export function sessionCookie(token, age = 3600) {
  return `vd_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${age}${process.env.VERCEL || process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
}
export function tokenFrom(req) {
  return /(?:^|; )vd_session=([^;]*)/.exec(req.headers.cookie || "")?.[1];
}
function profile(user) {
  const meta = user.app_metadata || {};
  return {
    id: user.id,
    email: user.email,
    name: meta.displayName || "",
    role: ["admin", "issuer"].includes(meta.role) ? meta.role : "student",
    approved: meta.approved === true,
    institution: meta.institution || "",
  };
}
export async function login(req) {
  if (
    typeof req.body?.email !== "string" ||
    req.body.email.length > 254 ||
    typeof req.body?.password !== "string" ||
    req.body.password.length > 128
  )
    throw Object.assign(new Error("Enter a valid email and password."), {
      status: 400,
    });
  for (const [key, attempt] of attempts)
    if (attempt.until <= Date.now()) attempts.delete(key);
  for (const [token, session] of sessions)
    if (session.expires <= Date.now()) sessions.delete(token);
  if (attempts.size >= 10000 || sessions.size >= 10000)
    throw Object.assign(new Error("Sign-in is busy. Please try again later."), {
      status: 429,
    });
  const email = String(req.body.email || "")
    .toLowerCase()
    .trim();
  const key = `${req.ip}:${email}`;
  const previous = attempts.get(key);
  if (previous && previous.until > Date.now() && previous.count >= 8)
    throw Object.assign(
      new Error("Too many sign-in attempts. Try again in 15 minutes."),
      { status: 429 },
    );
  attempts.set(key, {
    count: (previous?.until > Date.now() ? previous.count : 0) + 1,
    until: Date.now() + 900000,
  });
  let user, token;
  if (localAuth) {
    const account = await localUser(email);
    const hash = scryptSync(
      String(req.body.password || ""),
      account?.salt || "veridegree-local-demo",
      64,
    );
    const expected = account?.passwordHash
      ? Buffer.from(account.passwordHash, "hex")
      : demoPassword;
    if (!account || !timingSafeEqual(hash, expected))
      throw Object.assign(new Error("Incorrect email or password."), {
        status: 401,
      });
    token = randomBytes(32).toString("hex");
    user = localProfile(account);
    sessions.set(token, { userId: user.id, expires: Date.now() + 3600000 });
  } else {
    if (!supabase)
      throw Object.assign(
        new Error("Configure Supabase Auth before deployment."),
        { status: 503 },
      );
    // Keep the privileged storage client free of user sessions.
    const authClient = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SECRET_KEY,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const { data, error } = await authClient.auth.signInWithPassword({
      email,
      password: String(req.body.password || ""),
    });
    if (error)
      throw Object.assign(new Error("Incorrect email or password."), {
        status: 401,
      });
    token = data.session.access_token;
    user = profile(data.user);
  }
  attempts.delete(key);
  return { user, token };
}
export async function identify(req, _res, next) {
  req.user = null;
  const token = tokenFrom(req);
  if (token) {
    if (localAuth) {
      const session = sessions.get(token);
      if (session?.expires > Date.now()) {
        try {
          const account = await localUser(session.userId);
          if (account) req.user = localProfile(account);
        } catch (error) {
          return next(error);
        }
      } else sessions.delete(token);
    } else if (supabase) {
      try {
        const { data, error } = await supabase.auth.getUser(token);
        if (!error && data.user) req.user = profile(data.user);
      } catch {}
    }
  }
  next();
}
export function requireUser(req, res, next) {
  if (!req.user)
    return res.status(401).json({ message: "Sign in to continue." });
  next();
}
export function requireIssuer(req, res, next) {
  if (!req.user)
    return res.status(401).json({ message: "Sign in to continue." });
  if (req.user.role !== "issuer" || !req.user.approved || !req.user.institution)
    return res
      .status(403)
      .json({ message: "An approved university issuer account is required." });
  next();
}
export function owns(user, record) {
  if (!user) return false;
  if (user.role === "issuer")
    return (
      user.approved &&
      (record.issuerUserId === user.id ||
        (demoEnabled &&
          user.id === "demo-issuer" &&
          !record.issuerUserId &&
          record.payload.holder.studentId.startsWith("DEMO-")))
    );
  return (
    user.role === "student" &&
    (record.studentEmail === user.email.toLowerCase() ||
      (demoEnabled &&
        user.id === "demo-student" &&
        record.payload.holder.studentId.startsWith("DEMO-")))
  );
}
export async function logout(req) {
  const token = tokenFrom(req);
  sessions.delete(token);
  if (token && supabase) await supabase.auth.admin.signOut(token, "local");
}
export async function issuerAccounts() {
  if (localAuth)
    return [
      ...(demoEnabled ? demoUsers.filter((u) => u.role === "issuer") : []),
      ...(await localIssuers()),
    ].map(localProfile);
  const users = [];
  for (let page = 1; ; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage: 1000,
    });
    if (error) throw error;
    users.push(...data.users.map(profile).filter((u) => u.role === "issuer"));
    if (data.users.length < 1000) break;
  }
  return users;
}
export async function createIssuer(input, administrator) {
  if (!localAuth) {
    if (!supabase)
      throw Object.assign(new Error("Configure Supabase Auth first."), {
        status: 503,
      });
    if (!process.env.PUBLIC_APP_URL)
      throw Object.assign(
        new Error("Set PUBLIC_APP_URL before sending invitations."),
        { status: 503 },
      );
    const { data, error } = await supabase.auth.admin.inviteUserByEmail(
      input.email,
      { redirectTo: `${process.env.PUBLIC_APP_URL}/activate` },
    );
    if (error)
      throw Object.assign(
        new Error(
          error.code === "email_exists" || error.status === 422
            ? "An account already exists for this email."
            : "Could not send invitation. Check Supabase email settings.",
        ),
        { status: error.status === 422 ? 409 : 502 },
      );
    const updated = await supabase.auth.admin.updateUserById(data.user.id, {
      app_metadata: {
        role: "issuer",
        approved: false,
        institution: input.institution,
        displayName: input.name,
        createdBy: administrator.id,
      },
    });
    if (updated.error)
      throw Object.assign(
        new Error(
          "Invitation created, but issuer setup is incomplete. Inspect the account in Supabase before retrying.",
        ),
        { status: 502 },
      );
    return { user: profile(updated.data.user), delivery: "email_invitation" };
  }
  const job = accountQueue
    .catch(() => {})
    .then(async () => {
      if (await localUser(input.email))
        throw Object.assign(
          new Error("An account already exists for this email."),
          { status: 409 },
        );
      const password = randomBytes(18).toString("base64url");
      const salt = randomBytes(16).toString("hex");
      const account = {
        id: `issuer-${randomUUID()}`,
        email: input.email,
        name: input.name,
        institution: input.institution,
        role: "issuer",
        approved: false,
        createdBy: administrator.id,
        createdAt: new Date().toISOString(),
        salt,
        passwordHash: scryptSync(password, salt, 64).toString("hex"),
      };
      const accounts = await localIssuers();
      accounts.push(account);
      await fs.mkdir(path.dirname(issuerFile), { recursive: true });
      await fs.writeFile(
        issuerFile + ".tmp",
        JSON.stringify(accounts, null, 2),
        { mode: 0o600 },
      );
      await fs.rename(issuerFile + ".tmp", issuerFile);
      return {
        user: localProfile(account),
        delivery: "local_password",
        password,
      };
    });
  accountQueue = job;
  return job;
}
export async function activateIssuer({ accessToken, refreshToken, password }) {
  if (!supabase)
    throw Object.assign(
      new Error("Account invitations require Supabase Auth."),
      { status: 503 },
    );
  const client = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SECRET_KEY,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
  const sessionResult = await client.auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken,
  });
  if (sessionResult.error)
    throw Object.assign(
      new Error(
        "The invitation has expired or is invalid. Ask your administrator for help.",
      ),
      { status: 401 },
    );
  const { data, error } = await client.auth.getUser();
  if (error || data.user?.app_metadata.role !== "issuer")
    throw Object.assign(new Error("An issuer invitation is required."), {
      status: 403,
    });
  const result = await client.auth.updateUser({ password });
  if (result.error)
    throw Object.assign(
      new Error(
        "Could not set password. Use at least 12 characters and try again.",
      ),
      { status: 400 },
    );
  await client.auth.signOut();
}
export async function approveIssuer(id, approved) {
  if (localAuth) {
    const job = accountQueue
      .catch(() => {})
      .then(async () => {
        const builtin =
          demoEnabled &&
          demoUsers.find((u) => u.id === id && u.role === "issuer");
        if (builtin) {
          builtin.approved = approved;
          return;
        }
        const accounts = await localIssuers();
        const user = accounts.find((u) => u.id === id);
        if (!user)
          throw Object.assign(new Error("Issuer not found"), { status: 404 });
        user.approved = approved;
        await fs.writeFile(
          issuerFile + ".tmp",
          JSON.stringify(accounts, null, 2),
          { mode: 0o600 },
        );
        await fs.rename(issuerFile + ".tmp", issuerFile);
      });
    accountQueue = job;
    return job;
  }
  const { data, error } = await supabase.auth.admin.getUserById(id);
  if (error || data.user?.app_metadata.role !== "issuer")
    throw new Error("Issuer not found");
  const result = await supabase.auth.admin.updateUserById(id, {
    app_metadata: { ...data.user.app_metadata, approved },
  });
  if (result.error) throw result.error;
}
