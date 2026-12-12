# VeriDegree

## Jury demonstration

Open **http://localhost:5173/demo** for the interactive Diploma Fraud Challenge. Issue a fictional credential, edit a copy, verify exact PDF bytes against a separate Compellio TAR, and revoke the award while preserving its history. Use `npm run demo` for the stable presentation server. See [the two-minute walkthrough](docs/JURY-DEMO.md). Validate with `node scripts/demo-smoke.mjs` while the Registry and local chain are running.

Competition-ready proof of concept for BlockJump Challenge 1. Universities issue academic credentials through the Compellio Registry API; students share a QR/link; employers independently retrieve the TAR and compare its canonical payload hash to the registered checksum.

## Run locally

### Docker-free setup on this machine

The official Compellio Registry now runs **v0.0.9**, commit `341ddd7a9b171c89b0411ce63199cb0b41623379`, built without local source changes using portable .NET 8 at `D:\VeriDegreeRuntime\dotnet`. Its source is in ignored `.runtime/DCAP.Web-v0.0.9`, binaries in `.runtime/registry-bin-v0.0.9`, and persistent records remain in `.runtime/registry-data`.

Start each service in a separate terminal from this project:

```powershell
node scripts/local-chain.mjs
./scripts/start-registry.ps1
npm run dev
```

The chain persists in `.runtime/chain`; keep it together with `.runtime/registry-data` and `server/data/credentials.json`. The chain is a local development blockchain, not a public network. Its public development wallet must never receive real funds.

The official v0.0.9 release includes the address-prefix update fix announced by the organizers for v0.0.8 and later. No local patch is required. The previous patched checkout and binaries are retained only for rollback. Payloads sent by VeriDegree are canonical JSON. Verification retrieves the TAR and independently calls `getChecksum(version - 1)` on the configured blockchain RPC. The Docker alternative is pinned to `ghcr.io/compellio/dcap-web:v0.0.9`.

For Vercel, also set `BLOCKCHAIN_RPC_URL` to the RPC for the Registry's chain. Localhost services are not reachable from Vercel. A public deployment still requires hosting the Registry and its persistent data separately.

### Docker alternative

1. Install Docker Desktop and start the official Registry stack:

   ```bash
   docker compose -f registry/docker-compose.yml up -d
   ```

2. Install and run VeriDegree:

   ```bash
   npm install
   npm run dev
   ```

3. Open `http://localhost:5173`. Registry Swagger is available at `http://localhost:6060/swagger`.

Copy `.env.example` to `.env` to change the API URL. VeriDegree never treats an unreachable Registry as successful verification. Registry registrations are serialized because the official guide states parallel registrations are unsupported.

## Architecture

- `src/` — Vue 3, TypeScript, responsive issuer and public verifier UI
- `server/` — Express boundary for input validation, local metadata, Registry proxy, JCS/SHA-256 verification
- `registry/docker-compose.yml` — official DCAP.Web, Anvil and Otterscan topology

Personal credential data is stored by the Registry off-chain. The TAR smart contract holds the proof. Local metadata in `server/data/credentials.json` exists only to populate the issuer workspace and can later be replaced with a production database.

## Deploy to Vercel

The UI and API are Vercel-compatible. Production persistence uses Supabase; the JSON file is only a local-development fallback.

1. Create a Supabase project and run `supabase/migrations/20261129000000_create_credentials.sql` in its SQL editor.
2. Deploy the official Compellio Registry stack to a Docker-capable host with persistent storage and an Ethereum-compatible RPC. Vercel cannot run the Registry containers.
3. Import this repository into Vercel and configure these environment variables:

   - `REGISTRY_API_URL` — public HTTPS URL ending in `/api/v1/TAR`
   - `SUPABASE_URL` — project URL from Supabase Connect
   - `SUPABASE_SECRET_KEY` — server-only `sb_secret_...` key; never prefix it with `VITE_`
   - `PUBLIC_APP_URL` — final Vercel domain

4. Deploy. Vercel builds the Vue frontend into `dist` and serves the Express API through `api/[...path].js`.

The Supabase table has RLS enabled and grants no browser-role access. Authentication, issuer approval, and per-user credential authorization are implemented. See [deployment and account setup](docs/DEPLOYMENT.md) for production provisioning and remaining hosting requirements, and [the proposed Kosovo pilot](docs/PILOT-PLAN.md) for adoption planning.

## New application workflows

Open `/login` and use a local demo role. Issuers issue credentials and preview/import up to 25 CSV rows. The institution comes from the approved account, not user input. Students sign in to see their assigned credentials, create links expiring in 7/30/90 days, disable links, and download English/Albanian PDF certificates with verification QR codes. Administrators approve or suspend issuer accounts. The employer verifier distinguishes valid, revoked, tampered, missing/expired, and unavailable states and does not expose student IDs.

Use the sidebar language selector for English/Albanian. Credential facts such as qualification titles retain the language supplied by the university. Existing demo credentials remain available to the demo student; short credential IDs no longer permit public lookup.
