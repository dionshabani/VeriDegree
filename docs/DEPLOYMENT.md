# Deployment and account setup

## Choose one deployment mode

1. Local demonstration: `docker compose up --build -d`, or the Docker-free setup in README. Public demo passwords are permitted only here. All-in-one compose exposes only localhost:5173.
2. Managed containers plus Vercel (configured hosting architecture): Vercel proxies to one persistent Node API replica, which accesses a private Registry and private blockchain. Follow HOSTING.md. The repository is public and Railway is connected to its master branch; API-related pushes deploy automatically.
3. Optional Supabase mode: set SUPABASE_URL and SUPABASE_SECRET_KEY together and apply the committed SQL migration in a dedicated project. The service key stays server-only. Do not combine a Supabase serverless writer with another independent writer to the same Registry: the registration queue coordinates only one process.

The Vercel frontend and persistent API are deployed. Live hosted login, issuer approval, actual TAR registration, exact-file verification and revocation passed. Never expose the unauthenticated Registry or development RPC publicly. A private development chain is sufficient for this PoC; it is not a public mainnet deployment.

## Administrator and issuer accounts

Managed hosting requires DATA_DIR on a persistent volume, MANAGED_LOCAL_AUTH=true, BOOTSTRAP_ADMIN_EMAIL, and a private BOOTSTRAP_ADMIN_PASSWORD of at least 24 characters. No built-in demo accounts are accepted in that mode, even if NODE_ENV is accidentally omitted. Store the bootstrap password in the hosting provider's encrypted configuration, not the repository.

An administrator uses Issuer approvals > Add issuer to provision an account. Verify institutional authority independently before approval. New issuers start pending; the generated password appears once, and only its salted scrypt hash is persisted. Suspension is checked on existing sessions. Sessions expire after one hour and are cleared on server restart. This PoC does not implement account recovery in managed mode; administrators must retain their hosting access and back up their persistent data.

## Optional Supabase accounts

Use app_metadata, never user_metadata, for trusted role/institution/approval values. Provision an administrator with role=admin through the trusted Supabase administration interface. Issuers need role=issuer, institution, and approved=false initially. The app administrator approves them after verifying authority. Students need a verified email matching the credential's studentEmail. Disable public signup for an invitation-only pilot. Configure email delivery, recovery and the PUBLIC_APP_URL/activate redirect allowlist before testing invitations.

Issuer invitations set the issuer role and deliver an email link; the user sets a password of at least 12 characters. Actual mail delivery and student provisioning depend on the project's Auth configuration and have not been validated against a live Supabase project. The SQL table uses RLS with no browser-role access.

## Origins, persistence, and recovery

PUBLIC*APP_URL is the canonical browser origin used in PDFs. Explicit aliases can be added in PUBLIC_APP_ORIGINS (comma separated). Never allow arbitrary cross-origin writes. Vercel BACKEND_ORIGIN points to the HTTPS API domain and PROXY_KEY matches the container secret; neither belongs in VITE* variables. Proxy requests preserve PDF bytes and session cookies.

Back up API data, Registry data and blockchain state together. Registration and local persistence span two systems: a crash or timeout can leave an anchored TAR without application metadata. Inspect the Registry and reconcile before retrying; exactly-once issuance is not claimed. Keep one API replica and one Registry writer. Do not delete volumes to fix a temporary failure.

Run npm run verify, then npm run test:live against local services. Live checks create fictional credentials and modify approval state temporarily. Do not run demo-account smoke tests against a real institution's deployment. Trial cloud credits expire; arrange durable hosting before expecting the judges to use an online demo.
