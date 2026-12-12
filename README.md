# VeriDegree

Academic credential issuance and independent verification for BlockJump Challenge 1 — Certifications. Built with Vue 3, TypeScript, Express, the official Compellio Registry v0.0.9, and an Ethereum development blockchain. No Registry or blockchain responses are simulated.

## Run the complete demonstration

With Docker Engine/Desktop and Docker Compose available:

```sh
git clone https://github.com/dionshabani/VeriDegree.git
cd VeriDegree
docker compose up --build -d
```

Open **http://localhost:5173/demo**. First startup downloads images and builds the application; allow time for the Registry and chain to start. The app, Registry, and blockchain all have persistent named volumes. `docker compose down` stops them without deleting data. Keep all three volumes together. The HTTP port is bound to your local computer. This compose file intentionally enables demonstration accounts; use the production instructions for a public host.

Sign in at `/login`:

| Role              | Email                    | Password            |
| ----------------- | ------------------------ | ------------------- |
| Administrator     | admin@veridegree.local   | VeriDegreeDemo2026! |
| University issuer | issuer@veridegree.local  | VeriDegreeDemo2026! |
| Student           | student@veridegree.local | VeriDegreeDemo2026! |

Use fictional data. The development wallet is publicly known and must never receive real funds. A blockchain match proves record integrity, not that a university is accredited or that a person earned an award.

## Run without Docker

Requires Node.js 22+, Git, and .NET 8 SDK. From the repository root:

```sh
npm ci
```

On Windows PowerShell, build the exact upstream release with `./scripts/setup-registry.ps1`. Start these in three terminals:

```powershell
node scripts/local-chain.mjs
./scripts/start-registry.ps1
npm run demo
```

If .NET is portable, pass its executable with `./scripts/setup-registry.ps1 -DotnetPath 'C:/path/to/dotnet.exe'` and put its directory on PATH before starting the Registry. The startup script also supports this machine's existing portable SDK location. No `.env` is required for local defaults. Optional configuration is documented in `.env.example`; never commit a populated `.env`.

Alternatively, run only the infrastructure with `docker compose -f registry/docker-compose.yml up -d`, then `npm ci` and `npm run demo`. Do not run both compose stacks or two local chains simultaneously. Local services use ports 5173, 8787, 6060, and 8545.

## Demonstrate the workflows

- Administrator: add an issuer, verify their institutional authority, approve or suspend them. Generated issuer passwords are shown once; new issuers cannot issue until approved.
- Issuer: issue a credential or preview/import CSV records, generate a sharing link and QR PDF, revoke an award with a reason.
- Student: open assigned credentials, share a time-limited link, disable a link, download a QR certificate. The demo student's fixtures and email mapping are available locally.
- Employer: open the graduate's link without an account. The app retrieves the real TAR, canonicalizes its payload, computes SHA-256, and directly calls the TAR contract's `getChecksum` function. Revoked, changed, expired, and unavailable states remain distinct.
- Jury demo `/demo`: register an academic TAR and a second TAR for the exact PDF, edit a candidate copy, test original/changed bytes, and revoke while keeping history. See [the two-minute script](docs/JURY-DEMO.md).

Registry API versions start at one; contract checksum indices start at zero. Writes are serialized by a single API process because the Registry does not support parallel registrations. Credential contents remain off-chain; the contract stores the proof. Public sharing omits the student ID, and random sharing tokens are stored as hashes.

## Verify the code

```sh
npm ci
npm run verify
```

This runs automated tests and the production frontend build, stopping on the first failure. With the three local services running:

```sh
npm run test:live
```

Live checks create and revoke fictional credentials through the actual Registry, compare on-chain proofs, exercise issuer/student/admin permissions, CSV import, sharing, and original/modified PDFs. To test the all-in-one Docker stack, set `TEST_BASE_URL=http://localhost:5173` before running the live checks. Test artifacts go to ignored `tmp/`.

## Hosting and submission

Vercel runs the frontend and `api/index.js` same-origin proxy. A persistent container host runs the single API process, private official Registry, and private blockchain. See [hosting configuration](docs/HOSTING.md) and [account setup and limitations](docs/DEPLOYMENT.md). Demo shortcuts are disabled in managed/production hosting. The hosted API is deployed on Railway and the complete hosted issuance/verification/revocation flow has passed through Vercel. Use private administrator/issuer credentials; public demo passwords are intentionally rejected online.

Production container authentication supports administrator and issuer accounts with salted password hashes. The complete local student demonstration is available; hosted student provisioning requires the optional Supabase setup. Supabase mode supports verified student emails and issuer email invitations. Do not claim email delivery or a completed public pilot without testing it.

The [submission checklist](docs/SUBMISSION-CHECKLIST.md) covers the official report, repository access, recorded video, and final submission. A demo script is not a recorded video. [The pilot plan](docs/PILOT-PLAN.md) describes proposed users, buyer, rollout, and targets, not established partnerships. See [validation results and limits](docs/VALIDATION.md). After committing the final source, `npm run package:submission` creates `output/VeriDegree-submission.zip` and its SHA-256 checksum from committed files only.

## Source and runtime data

All application source, tests, lockfile, CI, setup scripts, Dockerfiles and configuration are included. Secrets, credentials, generated files, dependencies and blockchain/Registry state are intentionally excluded. See [reproducibility and upstream licensing](docs/REPOSITORY.md). Compellio Registry is downloaded separately from its official GPL-3.0 repository; its implementation is not original VeriDegree code.
