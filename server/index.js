import "dotenv/config";
import express from "express";
import path from "node:path";
import {
  randomUUID,
  randomBytes,
  createHash,
  timingSafeEqual,
} from "node:crypto";
import { z } from "zod";
import { parse } from "csv-parse/sync";
import {
  checksum,
  chainChecksum,
  health,
  readTar,
  register,
  updateTar,
} from "./registry.js";
import { readCredentials, saveCredentials } from "./store.js";
import {
  identify,
  login,
  logout,
  sessionCookie,
  requireUser,
  requireIssuer,
  owns,
  authMode,
  issuerAccounts,
  approveIssuer,
  createIssuer,
  activateIssuer,
} from "./auth.js";
import { certificate } from "./certificate.js";
import {
  demoInput,
  anchorDocument,
  compareCandidate,
  inspectCredential,
  verifyDocument,
  digest,
} from "./demo.js";
export const app = express();
app.disable("x-powered-by");
app.get("/healthz", (_req, res) => res.json({ ready: true }));
app.use("/api", (req, res, next) => {
  if (process.env.PROXY_KEY) {
    const supplied = Buffer.from(
      String(req.headers["x-veridegree-proxy-key"] || ""),
    );
    const expected = Buffer.from(process.env.PROXY_KEY);
    if (
      supplied.length !== expected.length ||
      !timingSafeEqual(supplied, expected)
    )
      return res.status(403).json({
        message: "Use the VeriDegree website to access this service.",
      });
  }
  next();
});
app.use(express.json({ limit: "256kb" }));
app.use((req, res, next) => {
  res
    .set("Cache-Control", "no-store")
    .set("Referrer-Policy", "no-referrer")
    .set("X-Content-Type-Options", "nosniff");
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && req.headers.origin) {
    const allowed = new Set(
      [
        process.env.PUBLIC_APP_URL,
        ...(process.env.PUBLIC_APP_ORIGINS || "")
          .split(",")
          .map((origin) => origin.trim())
          .filter(Boolean),
        ...(!process.env.VERCEL && process.env.NODE_ENV !== "production"
          ? ["http://localhost:5173", "http://127.0.0.1:5173"]
          : []),
      ].filter(Boolean),
    );
    let sameHost = false;
    try {
      sameHost = new URL(req.headers.origin).host === req.headers.host;
    } catch {}
    if (!allowed.has(req.headers.origin) && !sameHost)
      return res
        .status(403)
        .json({ message: "Cross-origin request rejected." });
  }
  next();
});
app.use(identify);
const wrap = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res)).catch(next);
const hash = (value) => createHash("sha256").update(value).digest("hex");
const issueSchema = z
  .object({
    studentName: z.string().trim().min(2).max(120),
    studentId: z.string().trim().min(2).max(80),
    studentEmail: z
      .string()
      .email()
      .transform((s) => s.toLowerCase()),
    degree: z.string().trim().min(2).max(160),
    field: z.string().trim().min(2).max(160),
    issueDate: z.string().date(),
    graduationDate: z.string().date(),
    honors: z.string().max(120).default(""),
    language: z.enum(["en", "sq"]).default("en"),
  })
  .refine((i) => i.graduationDate <= i.issueDate, {
    message: "Graduation date must not follow issue date.",
  });
let mutationQueue = Promise.resolve();
function mutate(fn) {
  const job = mutationQueue.catch(() => {}).then(fn);
  mutationQueue = job;
  return job;
}
async function findOwned(req) {
  const records = await readCredentials();
  const record = records.find((r) => r.credentialId === req.params.id);
  if (!record || !owns(req.user, record))
    throw Object.assign(new Error("Credential not found."), { status: 404 });
  return { records, record };
}
function publicRecord(r) {
  const { shares, ...rest } = r;
  return rest;
}
async function issue(input, user, demonstration = false) {
  const credentialId = `VD-${new Date().getFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`;
  const payload = {
    type: "AcademicCredential",
    schemaVersion: "1.0",
    credentialId,
    issuer: { name: user.institution, country: "XK" },
    holder: { name: input.studentName, studentId: input.studentId },
    qualification: {
      title: input.degree,
      field: input.field,
      honors: input.honors,
    },
    issuedAt: input.issueDate,
    graduatedAt: input.graduationDate,
    status: "active",
    demonstration,
    issuerApprovalAtIssue: user.approved === true,
    language: input.language,
  };
  const tar = await register(payload);
  const record = {
    credentialId,
    tarId: tar.id,
    version: tar.version,
    checksum: tar.checksum,
    receipt: tar.receipt,
    status: "active",
    demonstration,
    issuerApprovalAtIssue: user.approved === true,
    issuedAt: new Date().toISOString(),
    issuerUserId: user.id,
    studentEmail: input.studentEmail,
    shares: [],
    payload,
  };
  const records = await readCredentials();
  records.unshift(record);
  await saveCredentials(records);
  return publicRecord(record);
}

function demoView(record) {
  const { shares, document, studentEmail, issuerUserId, ...safe } = record;
  return {
    ...safe,
    document: document
      ? {
          tarId: document.tarId,
          sha256: document.sha256,
          byteLength: document.byteLength,
        }
      : null,
  };
}
async function sharedDemo(req) {
  const token = z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .parse(req.query.token || req.body?.token);
  const records = await readCredentials();
  const record = records.find(
    (r) =>
      r.demonstration &&
      r.shares?.some(
        (s) =>
          s.tokenHash === hash(token) &&
          !s.disabled &&
          Date.parse(s.expiresAt) > Date.now(),
      ),
  );
  if (!record || (req.params.id && req.params.id !== record.credentialId))
    throw Object.assign(new Error("Demo link expired or unavailable."), {
      status: 404,
    });
  return record;
}
app.post(
  "/api/demo/start",
  requireIssuer,
  wrap(async (req, res) => {
    const result = await mutate(async () => {
      const created = await issue(
        { ...demoInput, issueDate: new Date().toISOString().slice(0, 10) },
        req.user,
        true,
      );
      const records = await readCredentials();
      const record = records.find(
        (r) => r.credentialId === created.credentialId,
      );
      const token = randomBytes(32).toString("hex");
      record.shares.push({
        id: randomUUID(),
        tokenHash: hash(token),
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
        disabled: false,
      });
      await saveCredentials(records);
      const origin = process.env.PUBLIC_APP_URL || "http://localhost:5173";
      record.document = await anchorDocument(
        record,
        `${origin}/verify/${token}`,
      );
      await saveCredentials(records);
      return { record: demoView(record), token };
    });
    res.status(201).json(result);
  }),
);
app.get(
  "/api/demo/:id",
  wrap(async (req, res) => {
    const record = await sharedDemo(req);
    const checked = await inspectCredential(record);
    res.json({
      record: demoView(record),
      outcome: checked.outcome,
      onChainChecksum: checked.onChainChecksum,
      computedChecksum: checked.computedChecksum,
      issuerApprovedAtIssue: record.issuerApprovalAtIssue === true,
      checkedAt: new Date().toISOString(),
    });
  }),
);
app.post(
  "/api/demo/:id/compare",
  wrap(async (req, res) => {
    const record = await sharedDemo(req);
    res.json(await compareCandidate(record, req.body.candidate));
  }),
);
app.get(
  "/api/demo/:id/document",
  wrap(async (req, res) => {
    const record = await sharedDemo(req);
    if (!record.document)
      return res.status(409).json({ message: "Document proof unavailable." });
    let bytes = Buffer.from(record.document.base64, "base64");
    if (digest(bytes) !== record.document.sha256)
      throw new Error("Stored document failed integrity check");
    if (req.query.altered === "1")
      bytes = Buffer.concat([
        bytes,
        Buffer.from(
          "\n% VeriDegree demo: modified copy - not the issued file\n",
        ),
      ]);
    res
      .type("application/pdf")
      .set(
        "Content-Disposition",
        `attachment; filename="${record.credentialId}${req.query.altered === "1" ? "-modified" : "-original"}.pdf"`,
      )
      .send(bytes);
  }),
);
app.post(
  "/api/demo/:id/verify-file",
  express.raw({ type: "application/pdf", limit: "2mb" }),
  wrap(async (req, res) => {
    const record = await sharedDemo(req);
    if (
      !Buffer.isBuffer(req.body) ||
      req.body.length < 5 ||
      req.body.subarray(0, 5).toString() !== "%PDF-"
    )
      return res
        .status(400)
        .json({ message: "Upload a PDF smaller than 2 MB." });
    res.json(await verifyDocument(record, req.body));
  }),
);
app.get(
  "/api/health",
  wrap(async (_req, res) => res.json(await health())),
);
app.get("/api/session", (req, res) =>
  res.json({ user: req.user, mode: authMode }),
);
app.post(
  "/api/login",
  wrap(async (req, res) => {
    const result = await login(req);
    res.setHeader("Set-Cookie", sessionCookie(result.token));
    res.json({ user: result.user });
  }),
);
app.post(
  "/api/activate",
  wrap(async (req, res) => {
    const input = z
      .object({
        accessToken: z.string().min(20).max(8192),
        refreshToken: z.string().min(5).max(8192),
        password: z.string().min(12).max(128),
      })
      .strict()
      .parse(req.body);
    await activateIssuer(input);
    res.json({ ok: true });
  }),
);
app.post(
  "/api/logout",
  wrap(async (req, res) => {
    await logout(req);
    res.setHeader("Set-Cookie", sessionCookie("", 0));
    res.json({ ok: true });
  }),
);
app.post(
  "/api/admin/issuers",
  requireUser,
  wrap(async (req, res) => {
    if (req.user.role !== "admin")
      return res
        .status(403)
        .json({ message: "Administrator access required." });
    const input = z
      .object({
        name: z.string().trim().min(2).max(120),
        email: z
          .string()
          .trim()
          .email()
          .max(254)
          .transform((s) => s.toLowerCase()),
        institution: z.string().trim().min(2).max(160),
      })
      .strict()
      .parse(req.body);
    res.status(201).json(await createIssuer(input, req.user));
  }),
);
app.get(
  "/api/admin/issuers",
  requireUser,
  wrap(async (req, res) => {
    if (req.user.role !== "admin")
      return res
        .status(403)
        .json({ message: "Administrator access required." });
    res.json(await issuerAccounts());
  }),
);
app.post(
  "/api/admin/issuers/:id",
  requireUser,
  wrap(async (req, res) => {
    if (req.user.role !== "admin")
      return res
        .status(403)
        .json({ message: "Administrator access required." });
    await approveIssuer(req.params.id, z.boolean().parse(req.body.approved));
    res.json({ ok: true });
  }),
);
app.get(
  "/api/credentials",
  requireUser,
  wrap(async (req, res) =>
    res.json(
      (await readCredentials())
        .filter((r) => owns(req.user, r))
        .map(publicRecord),
    ),
  ),
);
app.post(
  "/api/credentials",
  requireIssuer,
  wrap(async (req, res) => {
    const input = issueSchema.parse(req.body);
    res.status(201).json(await mutate(() => issue(input, req.user)));
  }),
);
app.post(
  "/api/import",
  requireIssuer,
  wrap(async (req, res) => {
    let rows;
    try {
      rows = parse(z.string().max(200000).parse(req.body.csv), {
        columns: true,
        skip_empty_lines: true,
        trim: true,
        bom: true,
      });
    } catch {
      return res
        .status(400)
        .json({ message: "Malformed CSV. Check quotes and columns." });
    }
    if (!rows.length || rows.length > 25)
      return res
        .status(400)
        .json({ message: "Import between 1 and 25 credentials per batch." });
    const inputs = rows.map((row, index) => {
      const result = issueSchema.safeParse(row);
      if (!result.success)
        throw Object.assign(
          new Error(`Row ${index + 2}: ${result.error.issues[0].message}`),
          { status: 400 },
        );
      return result.data;
    });
    if (req.body.preview !== false)
      return res.json({ count: inputs.length, rows: inputs });
    const results = [];
    for (const [index, input] of inputs.entries()) {
      try {
        results.push({
          row: index + 2,
          ok: true,
          record: await mutate(() => issue(input, req.user)),
        });
      } catch {
        results.push({
          row: index + 2,
          ok: false,
          message:
            "Registry operation failed. Inspect the Registry before retrying this row.",
        });
        break;
      }
    }
    res.json({ results, total: inputs.length });
  }),
);
app.get(
  "/api/credentials/:id/shares",
  requireUser,
  wrap(async (req, res) => {
    const { record } = await findOwned(req);
    res.json((record.shares || []).map(({ tokenHash, ...s }) => s));
  }),
);
app.post(
  "/api/credentials/:id/shares",
  requireUser,
  wrap(async (req, res) => {
    const days = z
      .number()
      .int()
      .min(1)
      .max(90)
      .parse(req.body.days || 30);
    const result = await mutate(async () => {
      const { records, record } = await findOwned(req);
      const token = randomBytes(32).toString("hex");
      const share = {
        id: randomUUID(),
        tokenHash: hash(token),
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + days * 86400000).toISOString(),
        disabled: false,
      };
      record.shares ||= [];
      record.shares.push(share);
      await saveCredentials(records);
      return { token, id: share.id, expiresAt: share.expiresAt };
    });
    res.status(201).json(result);
  }),
);
app.post(
  "/api/credentials/:id/shares/:shareId/disable",
  requireUser,
  wrap(async (req, res) => {
    await mutate(async () => {
      const { records, record } = await findOwned(req);
      const share = record.shares?.find((s) => s.id === req.params.shareId);
      if (!share)
        throw Object.assign(new Error("Share not found"), { status: 404 });
      share.disabled = true;
      await saveCredentials(records);
    });
    res.json({ ok: true });
  }),
);
app.get(
  "/api/verify",
  wrap(async (req, res) => {
    const token = z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .safeParse(req.query.token);
    if (!token.success)
      return res.status(404).json({
        outcome: "not_found",
        message: "Use the verification link shared by the graduate.",
      });
    const records = await readCredentials();
    const record = records.find((r) =>
      r.shares?.some((s) => s.tokenHash === hash(token.data)),
    );
    const share = record?.shares.find((s) => s.tokenHash === hash(token.data));
    if (!share || share.disabled || !(Date.parse(share.expiresAt) > Date.now()))
      return res.status(404).json({
        outcome: "not_found",
        message: "This sharing link is unavailable or has expired.",
      });
    try {
      const tar = await readTar(record.tarId);
      const computedChecksum = checksum(tar.data);
      const onChainChecksum = await chainChecksum(tar);
      const authentic =
        tar.id === record.tarId &&
        tar.data.credentialId === record.credentialId &&
        [tar.checksum, onChainChecksum].every(
          (c) => String(c).toLowerCase() === computedChecksum.toLowerCase(),
        );
      const outcome = !authentic
        ? "tampered"
        : tar.data.status === "revoked"
          ? "revoked"
          : tar.data.status === "active"
            ? "valid"
            : "unavailable";
      const { studentId, ...holder } = tar.data.holder || {};
      res.json({
        outcome,
        authentic,
        computedChecksum,
        onChainChecksum,
        tar: {
          id: tar.id,
          version: tar.version,
          checksum: tar.checksum,
          data: { ...tar.data, holder },
        },
        expiresAt: share.expiresAt,
      });
    } catch {
      res.status(503).json({
        outcome: "unavailable",
        message: "Verification service is unavailable. Please try again later.",
      });
    }
  }),
);
app.post(
  "/api/credentials/:id/revoke",
  requireIssuer,
  wrap(async (req, res) => {
    const result = await mutate(async () => {
      const { records, record } = await findOwned(req);
      if (record.status === "revoked")
        throw Object.assign(new Error("Credential is already revoked"), {
          status: 409,
        });
      const reason = z.string().trim().min(3).max(240).parse(req.body.reason);
      const payload = {
        ...record.payload,
        status: "revoked",
        revokedAt: new Date().toISOString(),
        revocationReason: reason,
      };
      const tar = await updateTar(record.tarId, payload);
      Object.assign(record, {
        payload,
        status: "revoked",
        version: tar.version,
        checksum: tar.checksum,
        receipt: tar.receipt,
      });
      await saveCredentials(records);
      return publicRecord(record);
    });
    res.json(result);
  }),
);
app.get(
  "/api/credentials/:id/certificate",
  requireUser,
  wrap(async (req, res) => {
    const { record } = await findOwned(req);
    const token = String(req.query.token || "");
    const share = record.shares?.find(
      (s) =>
        s.tokenHash === hash(token) &&
        !s.disabled &&
        Date.parse(s.expiresAt) > Date.now(),
    );
    if (!share)
      return res.status(400).json({
        message: "Create a sharing link before downloading the QR certificate.",
      });
    const origin =
      process.env.PUBLIC_APP_URL ||
      (!process.env.VERCEL ? "http://localhost:5173" : null);
    if (!origin)
      return res.status(503).json({
        message: "Set PUBLIC_APP_URL before generating certificates.",
      });
    await certificate(
      record,
      `${origin}/verify/${token}`,
      res,
      req.query.lang === "sq" ? "sq" : "en",
    );
  }),
);
if (!process.env.VERCEL) {
  app.use(express.static(path.resolve("dist")));
  app.get("*", (req, res, next) =>
    req.path.startsWith("/api")
      ? next()
      : res.sendFile(path.resolve("dist/index.html")),
  );
}
app.use("/api", (_req, res) =>
  res.status(404).json({ message: "API route not found." }),
);
app.use((error, _req, res, _next) => {
  const status = error instanceof z.ZodError ? 400 : error.status || 502;
  res.status(status).json({
    message:
      error instanceof z.ZodError
        ? error.issues[0].message
        : status >= 500
          ? "Service request failed. Check Registry and storage availability."
          : error.message,
  });
});
if (!process.env.VERCEL && process.env.NODE_ENV !== "test")
  app.listen(Number(process.env.PORT || 8787), () =>
    console.log("VeriDegree API listening on http://localhost:8787"),
  );
export default app;
