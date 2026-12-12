# Deployment and account setup

## Current state

The local app is functional at http://localhost:5173. The .NET Compellio Registry and persistent Ganache chain run without Docker. There is no public deployment yet. The Vercel and Railway connections must be authorized by the account owner before they can be used from this chat. No unrelated Supabase project has been modified.

## Authentication

Administrators can create issuers from **Issuer approvals > Add issuer** using name, email, and institution. New accounts always start pending approval. In local demo mode, a random password is shown once and only its salted scrypt hash is saved under ignored `server/data/issuers.json`; the account and approval state survive restarts. In Supabase mode, the server sends an invitation and assigns the fixed issuer role through app_metadata. Configure `PUBLIC_APP_URL` and add `<PUBLIC_APP_URL>/activate` to Supabase Auth's allowed redirect URLs. The invited user follows the email link and sets a password of at least 12 characters on `/activate`, then signs in. Approval is still required before issuance. This session has tested local account creation; actual Supabase email delivery requires the deployed project's mail configuration.

Local development without Supabase uses three clearly labeled demo accounts: issuer@veridegree.local, student@veridegree.local, admin@veridegree.local. All use VeriDegreeDemo2026!, and the login page has demo shortcuts. Sessions use random tokens in HttpOnly SameSite cookies; tokens expire after one hour and logout invalidates them. Demo mode is disabled on Vercel and when NODE_ENV=production.

Production uses Supabase Auth password sign-in and a fresh server getUser check on each request. Only app_metadata is trusted for authorization. Provision users through Supabase's administrative workflow after independently checking the institution contact. Disable public signup if using only invited users. Configure email delivery and password recovery in Supabase for real accounts.

Assign an administrator app_metadata.role=admin through a trusted project administrator. An issuer needs app_metadata.role=issuer, app_metadata.institution set to its verified institution name, and app_metadata.approved=false initially. The VeriDegree administrator then approves or suspends the issuer from Issuer approvals. Students need a verified account email matching the studentEmail recorded by the issuer. Students cannot change account role, institution, or approval state through this app. There is no self-service university approval.

## Vercel UI/API

Import the repository, build with npm run build, and use dist as the output directory. api/[...path].js exports the Express function. Set SUPABASE*URL, SUPABASE_SECRET_KEY, REGISTRY_API_URL, BLOCKCHAIN_RPC_URL, and PUBLIC_APP_URL. Keys are server-only and must not use a VITE* prefix. Set PUBLIC_APP_URL to the exact HTTPS origin used by visitors so origin checks and PDF QR links agree.

Run the committed credentials SQL schema in a dedicated Supabase project. RLS is enabled; anon/authenticated roles cannot access the table. The server secret key must be kept only in server environment configuration. Hosted storage and production Auth have not been tested with real account credentials in this session.

## Registry and blockchain

The local Registry has been upgraded to official v0.0.9 (commit `341ddd7a9b171c89b0411ce63199cb0b41623379`). That release contains the upstream address-prefix fix, so the older workaround described in historical notes is no longer needed. The Compose image is pinned to v0.0.9. Keep the `.runtime/registry-data` and `.runtime/chain` directories when updating the source/binaries.

Host the official Registry and a persistent blockchain node on a service supporting persistent disk, or use an EVM testnet RPC with a funded test wallet. Preserve both registry files and chain state together. Apply the documented double-0x address normalization correction for Registry updates. Configure a private/authenticated connection to the Registry: its default upstream API has no issuer authentication, so making it freely public would bypass the application's controls and expose raw off-chain records.

Before a multi-instance Vercel rollout, move writes behind a single durable worker/queue or add distributed locking. The current in-process queue serializes a single local instance; it does not coordinate independent serverless instances. Registry registration plus database persistence spans two systems and is not atomic. A timeout can leave an anchored TAR without application metadata. Inspect the Registry and reconcile before retrying a failed issuance. Do not advertise exactly-once issuance.

## Functional verification

Run npm run build and npm test. With local services running, node scripts/smoke.mjs exercises live issuance, direct chain verification, authorization, approval suspension, issuer spoof prevention, student access, PDF generation, revocation, link disabling, quoted CSV preview/import, and logout. It creates fictional demo records and saves a sample certificate under ignored tmp/pdfs/.

The public verifier accepts consent links only. Previously shared credential-ID URLs no longer disclose data. A valid checksum on a revoked credential displays Revoked, not Valid. Downloaded PDFs show status at download and point readers back to the current online status; sharing links may expire or be disabled.
