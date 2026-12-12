import { createHash } from "node:crypto";
import { z } from "zod";
import { checksum, readTar, register, chainChecksum } from "./registry.js";
import { certificateBytes } from "./certificate.js";

export const digest = (bytes) =>
  createHash("sha256").update(bytes).digest("hex");
export const demoInput = {
  studentName: "Arta Krasniqi (Fictional Graduate)",
  studentId: "DEMO-JURY",
  studentEmail: "student@veridegree.local",
  degree: "Bachelor of Science",
  field: "Computer Science",
  issueDate: "2026-11-30",
  graduationDate: "2026-07-15",
  honors: "",
  language: "en",
};

export async function anchorDocument(record, url) {
  const bytes = await certificateBytes(record, url);
  const proof = {
    type: "VeriDegreeDocumentProof",
    schemaVersion: "1.0",
    demonstration: true,
    credentialId: record.credentialId,
    credentialTarId: record.tarId,
    mediaType: "application/pdf",
    sha256: digest(bytes),
    byteLength: bytes.length,
  };
  const tar = await register(proof);
  return {
    tarId: tar.id,
    version: tar.version,
    checksum: tar.checksum,
    sha256: proof.sha256,
    byteLength: bytes.length,
    base64: bytes.toString("base64"),
  };
}

export async function inspectCredential(record) {
  const tar = await readTar(record.tarId);
  const onChainChecksum = await chainChecksum(tar);
  const computedChecksum = checksum(tar.data);
  const authentic =
    tar.id === record.tarId &&
    tar.data.credentialId === record.credentialId &&
    [tar.checksum, onChainChecksum].every(
      (c) => c.toLowerCase() === computedChecksum.toLowerCase(),
    );
  return {
    tar,
    onChainChecksum,
    computedChecksum,
    authentic,
    outcome: !authentic
      ? "tampered"
      : tar.data.status === "revoked"
        ? "revoked"
        : tar.data.status === "active"
          ? "valid"
          : "unavailable",
  };
}

const candidateSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    degree: z.string().trim().min(1).max(160),
    graduationDate: z.string().date(),
  })
  .strict();
export async function compareCandidate(record, input) {
  const candidate = candidateSchema.parse(input);
  const checked = await inspectCredential(record);
  const payload = structuredClone(checked.tar.data);
  const fields = [
    {
      field: "Graduate name",
      original: payload.holder.name,
      submitted: candidate.name,
    },
    {
      field: "Qualification",
      original: payload.qualification.title,
      submitted: candidate.degree,
    },
    {
      field: "Graduation date",
      original: payload.graduatedAt,
      submitted: candidate.graduationDate,
    },
  ];
  payload.holder.name = candidate.name;
  payload.qualification.title = candidate.degree;
  payload.graduatedAt = candidate.graduationDate;
  const candidateChecksum = checksum(payload);
  return {
    outcome:
      checked.authentic &&
      candidateChecksum.toLowerCase() !== checked.onChainChecksum.toLowerCase()
        ? "tampered"
        : checked.outcome,
    originalOutcome: checked.outcome,
    originalChecksum: checked.computedChecksum,
    onChainChecksum: checked.onChainChecksum,
    candidateChecksum,
    differences: fields.filter((f) => f.original !== f.submitted),
    version: checked.tar.version,
  };
}

export async function verifyDocument(record, bytes) {
  if (!record.document)
    throw Object.assign(new Error("No document proof has been registered."), {
      status: 409,
    });
  const checked = await inspectCredential(record);
  const proofTar = await readTar(record.document.tarId);
  const proofOnChainChecksum = await chainChecksum(proofTar);
  const proofHash = checksum(proofTar.data);
  const proofValid =
    proofTar.id === record.document.tarId &&
    [proofTar.checksum, proofOnChainChecksum].every(
      (c) => c.toLowerCase() === proofHash.toLowerCase(),
    ) &&
    proofTar.data.type === "VeriDegreeDocumentProof" &&
    proofTar.data.credentialTarId === record.tarId &&
    proofTar.data.credentialId === record.credentialId;
  const uploadedHash = digest(bytes);
  const matches =
    proofValid &&
    uploadedHash === proofTar.data.sha256 &&
    bytes.length === proofTar.data.byteLength;
  return {
    fileOutcome: !proofValid
      ? "proof_invalid"
      : matches
        ? "exact_match"
        : "different_file",
    credentialOutcome: checked.outcome,
    uploadedHash,
    registeredHash: proofTar.data.sha256,
    byteLength: bytes.length,
    proofTarId: proofTar.id,
    proofOnChainChecksum,
    proofValid,
  };
}
