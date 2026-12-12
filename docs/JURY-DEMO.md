# The Diploma Fraud Challenge

Open http://localhost:5173/demo. This is an interactive demonstration, not a prerecorded video. It uses fictional graduate data and the official Compellio Registry connected to a persistent local Ethereum development chain (31337). It does not claim a public mainnet or a university partnership.

## Run the presentation

Keep the three services running in separate terminals:

```powershell
node scripts/local-chain.mjs
./scripts/start-registry.ps1
npm run demo
```

The presentation command keeps the API stable without Node's development file watcher. Use the local demo issuer button if signed out. Production deployments require an approved issuer account; there is no production demo-login shortcut.

## Two-minute walkthrough

| Time | Action | What to say |
| --- | --- | --- |
| 0:00-0:15 | Open the demo introduction. | "A diploma can look convincing and still be altered. VeriDegree checks the issuer, the proof, and the current status." |
| 0:15-0:35 | Start a fresh run. Wait for the Registry to register the credential and PDF proof. | "This is fictional student data. The proof is real: we are creating two TARs through Compellio's API on our local development chain." |
| 0:35-1:00 | Ask a judge for a new degree or name. Edit a copy and verify both. | "The original still matches the contract. This altered copy produces a different hash. We show exactly which fields changed." |
| 1:00-1:25 | Open PDF verification. Check the original, then the prepared modified file or upload a downloaded copy. | "The exact file fingerprint is independently anchored in a second TAR. Even a byte change produces a mismatch. Different bytes are evidence of a different file, not by themselves a legal finding of fraud." |
| 1:25-1:45 | Copy/open the employer link, then revoke the demo credential. | "An authentic record can still be withdrawn. Revocation adds a new version. The employer now sees Revoked while the old PDF can remain an exact file match." |
| 1:45-2:00 | Show the three trust checks and proposed pilot. | "Platform approval establishes the demo issuer's permission. The blockchain checks integrity. The university's latest record controls validity. Our proposed first buyer is a Kosovo university registrar." |

## Evidence and limitations

- Editable fields change an in-memory candidate only; the original registered credential stays unchanged.
- Every comparison reads the Registry and calls getChecksum on the actual TAR contract.
- The PDF TAR anchors its SHA-256, byte count, media type, and associated academic TAR ID. The original bytes are persisted and downloaded unchanged.
- The prepared modified PDF appends a labeled PDF comment. Its visual appearance is unchanged, and its bytes differ. The UI explains this rather than suggesting it contains a visibly forged award.
- Exact-file verification does not perform OCR, identify arbitrary diplomas, or infer fraud. It checks a file against a particular shared demonstration's registered proof.
- Sharing links expire after 24 hours. The current browser remembers its run in session storage, and the page resumes it on reload. Start a new run for each presentation; a revoked demonstration stays revoked.
- PDF integrity and award validity remain separate. A matching PDF for a revoked award must not be described as a valid qualification.
- If the Registry or chain is unavailable, stop and restore the service. No success receipts or chain responses are simulated.

## Validation

`node scripts/demo-smoke.mjs` creates and revokes a fictional run. It checks two real TARs, unchanged originals, field tampering, original/modified PDF bytes, a one-byte edit, proof binding, the revoked state, and invalid tokens. It writes sample files under ignored tmp/pdfs for PDF layout inspection.
