# Hosted VeriDegree

The frontend and same-origin API proxy run on Vercel. The Railway architecture uses three single-replica services: the Node API, official Compellio Registry v0.0.9, and Anvil development blockchain. Each has a persistent `/data` volume. Registry and RPC have no public domains. The API requires a shared proxy secret. The Registry and chain are running; deployment of the Node API still requires granting Railway access to the private GitHub repository.

This is a competition PoC using a private development blockchain, not a public production network. Keep all three volumes together; resetting the chain invalidates existing anchors. Trial hosting is temporary and stops when credits expire. Back up volumes before changing services.

Use `registry/Dockerfile.api` and `registry/Dockerfile.chain` for the two repository services; Registry uses `ghcr.io/compellio/dcap-web:v0.0.9`. API configuration: `MANAGED_LOCAL_AUTH=true`, `DATA_DIR=/data`, `BOOTSTRAP_ADMIN_EMAIL`, a random `BOOTSTRAP_ADMIN_PASSWORD` of at least 24 characters, `PROXY_KEY`, `PUBLIC_APP_URL`, `REGISTRY_API_URL`, and `BLOCKCHAIN_RPC_URL`. Never commit those passwords or deployment secrets. Local demonstration accounts are disabled in production. Hosted accounts currently support the administrator and issuer roles; student onboarding requires Supabase Auth.

Vercel needs server-only `BACKEND_ORIGIN` and the same `PROXY_KEY`. Set `PUBLIC_APP_URL` to the canonical Vercel production URL. Sessions expire after one hour and require signing in again after an API restart. Issuer passwords are generated once when the administrator creates an account; approve that account before issuing credentials. The hosted filesystem is intended for one API replica only.
