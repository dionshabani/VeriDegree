# Challenge 1 submission audit — 12 December 2026

Deadline: Sunday 13 December 2026, 23:59 CET. Solo applicants are accepted, must be registered residents of Kosovo, and may enter one challenge in one team. Application and final PoC submission are separate steps; neither is confirmed submitted here.

## Required deliverables

- [ ] Final PDF report, no more than four pages, using the official Compellio v1.2 template. No final report exists in this repository. Cover scope/features, market potential, innovation/impact; distinguish implemented, partial, and planned work. Include applicant/contact, repository and video links.
- [x] Code pushed to https://github.com/dionshabani/VeriDegree (private).
- [ ] Add GitHub account `oic2026-compellio` as a collaborator before the deadline, or explicitly publish the repository. Publishing the website does not publish the repository. Invitation/access has not been confirmed.
- [ ] Record and host a video of at most two minutes showing the actual running PoC. `docs/JURY-DEMO.md` is a script, not a video.
- [ ] Ensure report/video links are accessible to the judges. Submit all three links in the official final submission form and retain its confirmation email.
- [ ] Confirm the initial application and eligibility with the applicant; do not attest residency or accept participation terms on their behalf.

## Technical assessment

The existing app integrates the real Registry API for registration, retrieval, and updates. Verification canonicalizes JSON, computes SHA-256, and independently reads the checksum from the TAR contract. Contract indices start at zero while Registry API versions start at one. Registrations are serialized. Local smoke scripts cover issuance, proof comparison, PDF changes, and revocation. The final validation suite has 27 automated tests; see VALIDATION.md for tested workflows and limits.

The public Vercel frontend is built, but hosted issuance is not ready: Railway cannot access the private GitHub repository, so the Node API is not deployed. The official Registry v0.0.9 and a private development blockchain run on Railway with persistent volumes. A fresh end-to-end hosted test must pass before describing the online PoC as working. Local operation remains the fallback for recording the demo.

Hosted student onboarding is partial: managed hosting currently supports administrator and issuer accounts; student accounts require the optional Supabase setup. Do not imply a complete hosted student workflow until provisioned and tested. Private development-chain proofs must not be described as public mainnet proofs. No real university partnership or completed pilot is established.

## Adoption assessment (30%)

`docs/PILOT-PLAN.md` identifies registrar users, an institutional buyer, a proposed four-week pilot, outreach, and measurable targets. The final report still needs a sourced opportunity estimate and comparison with today's verification process/alternatives. Pricing, partnerships and impact targets are hypotheses, not measured traction. Explain how issuer authority is checked outside the blockchain.

## Sources

- Challenge brief: https://kutia.net/wp-content/uploads/2026/11/BlockJump_Challenge_1_-_Certifications_v1.2.pdf
- Guide: https://kutia.net/wp-content/uploads/2026/11/BlockJump_Getting_Started_Guide_Registry_API_BCBCTI_v1.1.pdf
- Rules and exact private repository collaborator: https://kutia.net/block-jump-kosovo/open-innovation-challenges/
- Template: https://kutia.net/wp-content/uploads/2026/11/BlockJump_PoC_Report_Template_v1.2.docx
- Final submission: https://docs.google.com/forms/d/e/1FAIpQLSfWoL2eKfoWZYGw-8lBw7BLp3uMek068qo1zPv440q7vHuJIA/viewform

All three deliverables and actual Registry API integration are required for scoring. Scope/functionality is 70%, adoption 30%. The brief accepts a local-chain PoC; public hosting is useful but not a stated mandatory deliverable. BCBCTI is for Challenge 3, not a requirement for Certifications.
