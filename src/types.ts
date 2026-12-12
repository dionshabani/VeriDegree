export type CredentialRecord = {
  studentEmail?: string;
  issuerUserId?: string;
  credentialId: string;
  tarId: string;
  version: number;
  checksum: string;
  receipt?: string;
  status: "active" | "revoked";
  issuedAt: string;
  payload: {
    holder: { name: string; studentId: string };
    issuer: { name: string; country: string };
    qualification: { title: string; field: string; honors?: string };
    issuedAt: string;
    graduatedAt: string;
    status: string;
  };
};

export async function api<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...options?.headers },
  });
  if (!response.headers.get("content-type")?.includes("application/json"))
    throw new Error(
      "The credential service is unavailable. Please try again shortly.",
    );
  const body = await response.json();
  if (!response.ok)
    throw new Error(body.message || `Request failed (${response.status})`);
  return body;
}
