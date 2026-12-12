# Submission validation — 12 December 2026

## Verified on this machine

- Node automated checks: 27 tests across six suites covering canonical checksums, real HTTP authorization boundaries, issuer creation/approval/suspension, managed authentication, expired/invalid sharing links, substituted credential/TAR identities, malformed origins, honest health checks, and the Vercel-to-backend proxy.
- Proxy checks preserve JSON bodies, cookie flags, origin, query strings and exact binary PDF upload/download; oversized bodies are rejected and service-unavailable outcomes remain unavailable.
- `npm run verify` runs the tests and Vue/TypeScript production build with failure propagation.
- `npm run test:live` passed against the unmodified official Compellio Registry v0.0.9 and persistent local chain 31337. It creates real TARs, directly reads on-chain checksums, tests issuer/student/admin access, sharing/disabling, QR PDFs, quoted CSV imports, revocation, exact PDF bytes and modified PDFs.
- Local `/api/health` reports both Registry and chain reachable. UI and session endpoints respond successfully.

## Reproducibility and limits

The repository includes a complete three-service `docker-compose.yml`, frontend/runtime Dockerfile, infrastructure-only compose, Docker-free Registry setup scripts, CI, lockfile and source. Both compose files were parsed as YAML. Docker Engine is not available on this machine, so a fresh all-in-one Docker build/start has not been executed here. Linux dependency installation and a production build succeeded on Vercel before the final hardening changes; the final Vercel deployment status is reported separately.

The public frontend is not evidence of a working hosted Registry workflow. Railway's private repository permission still blocks deployment of the API; cloud end-to-end issuance is not verified. Supabase email delivery and hosted student provisioning have not been tested. Managed container mode supports private administrator and issuer accounts; the complete three-role demonstration works locally.

Registry writes and application persistence are not a distributed transaction. A timeout can leave an orphan TAR; inspect and reconcile before retrying. There is one API writer, no distributed lock or exactly-once guarantee, and no public mainnet deployment. No production institution, accreditation check, real graduate cohort or measured adoption impact is claimed.

The final ZIP is created from committed files only, excluding secrets, local account/credential data, generated PDFs, dependencies and blockchain state. Judges can reproduce the local demonstration from the source and official dependencies.
