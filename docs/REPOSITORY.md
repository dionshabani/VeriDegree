# Repository contents and reproducibility

The repository includes all application source, package-lock.json, database schema, tests, CI workflow, Docker Compose configuration, Registry setup scripts, and competition/pilot/demo documentation.

It intentionally excludes secrets, user accounts and password hashes, credential records, sharing tokens, generated PDFs, dependency folders, compiled output, and local chain/Registry data. These are runtime state, not source. No existing local data is deleted by publishing the repository.

## Fresh checkout

Install Node.js 22, Git, and either Docker Desktop or the .NET 8 SDK. Run `npm ci`.

Docker: `docker compose -f registry/docker-compose.yml up -d` pulls official Registry v0.0.9 and starts the local development chain.

Without Docker, on Windows run `./scripts/setup-registry.ps1` to download and build the exact verified official source. Start `node scripts/local-chain.mjs`, `./scripts/start-registry.ps1`, and `npm run demo` in separate terminals. A portable SDK can be passed as `./scripts/setup-registry.ps1 -DotnetPath 'D:\VeriDegreeRuntime\dotnet\dotnet.exe'`.

Open http://localhost:5173/demo. Local demo account shortcuts appear only when Supabase is absent and the app is not in production or Vercel. The preset development wallet must never hold real funds.

## Hosted deployment

Vercel runs the web application/API; it cannot run the Compellio containers. A separate persistent host must run the Registry and provide a blockchain RPC. Configure the Supabase project and server environment variables as described in DEPLOYMENT.md. Production needs an authenticated/private Registry ingress and durable coordination of writes before multiple serverless instances can issue concurrently. These are deployment requirements, not features provided by committing this source.

## Upstream dependency

Compellio DCAP.Web is GPL-3.0 licensed upstream software. It is downloaded separately from https://github.com/compellio/DCAP.Web at v0.0.9, commit 341ddd7a9b171c89b0411ce63199cb0b41623379. Its license and notices remain with that source. The Docker image is pinned to ghcr.io/compellio/dcap-web:v0.0.9. Do not present the Registry implementation as original VeriDegree code.
