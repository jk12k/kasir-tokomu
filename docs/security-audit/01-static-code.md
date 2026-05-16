# Fase 1 — Static Code Audit

**Tools:** semgrep, npm audit, gitleaks/fallback secret scan, retire.js  
**Tanggal:** 2026-05-10  
**Commit audit:** ed3f6f9

## Ringkasan

| Severity | Count |
|---|---:|
| Critical | 1 |
| High | 1 |
| Medium | 1 |
| Low | 3 |
| Info | 1 |

## Tool Run Summary

| Tool | Command / Mode | Result |
|---|---|---|
| Semgrep | `uvx semgrep --config p/owasp-top-ten --config p/nextjs --config p/typescript --config p/javascript --json --output /tmp/semgrep-out.json src/` | 0 findings, 1 partial parse warning in `src/components/menu/customer-menu.tsx` |
| npm audit | `npm audit --omit=dev --json > /tmp/npm-audit.json` and `npm audit --omit=dev` | 4 production dependency advisories: 1 low, 3 moderate |
| Gitleaks | `npx --yes gitleaks version`, `npm install -g gitleaks`, then `gitleaks version` | npm package installed but did not expose a `gitleaks` executable on PATH; fallback redacted secret-pattern scan used |
| Retire.js | `npx --yes retire --path . --outputformat json --outputpath /tmp/retire.json --ignore node_modules/.prisma` | Dependency advisories detected in Next.js/bundled lodash artifacts |
| Docker | `which docker`, `docker --version` | Docker not installed in PATH |

Raw artifacts were written to `/tmp/semgrep-out.json`, `/tmp/npm-audit.json`, `/tmp/retire.json`, and `/tmp/secret-scan-fallback.json`. Secret values are not copied into this report.

## Findings

### [CRITICAL] Tracked env example contains live-looking third-party credentials

- **File:** `.env.example:16`, `.env.example:19`, `.env.example:22`
- **Rule:** fallback secret scan / credential-in-repository
- **Deskripsi:** `.env.example` contains concrete Google OAuth and SMTP-looking credential values instead of placeholders. The report intentionally redacts the values.
- **Impact:** If the credentials are valid, an attacker with repository access can abuse OAuth client configuration or send email through the SMTP account, enabling account abuse, phishing, quota burn, and reputational damage.
- **Exploit scenario:** Attacker reads the tracked file, extracts the third-party credential values, then tries them against the relevant Google/OAuth/SMTP service.
- **Fix suggestion:** Immediately rotate the exposed Google OAuth secret and SMTP app password, replace all values in `.env.example` with placeholders, and audit git history if this repository has ever been pushed/shared.
- **False positive?** Tidak. Some `.env.example` entries are placeholders, but the flagged third-party values look like real secrets.

### [HIGH] Seed script includes hardcoded owner/demo login material

- **File:** `prisma/seed.mjs:6`, `prisma/seed.mjs:8`, `prisma/seed.mjs:10`
- **Rule:** fallback secret scan / hardcoded seed credential
- **Deskripsi:** The seed script defines a fixed owner/demo email, fixed password, and fixed QR/table token. Values are redacted here.
- **Impact:** If this seed data exists in a public demo, staging, or production-like deployment, anyone with repository access can attempt owner login or reuse the QR/table token.
- **Exploit scenario:** Attacker identifies the seeded email/password from the repo, visits the deployed login page, and attempts to authenticate as the seeded owner account.
- **Fix suggestion:** Generate seed passwords/tokens per environment or require them via local-only env vars; force password reset after seed; never use the demo seed in production/client environments.
- **False positive?** Tidak for non-local deployments. It is acceptable only if this seed is guaranteed local-only and the account is never present in shared/live databases.

### [MEDIUM] Production dependencies have Next.js/PostCSS advisories

- **File:** `package.json`, `package-lock.json`
- **Rule:** npm audit `GHSA-qx2v-qp2m-jg93`; retire.js `GHSA-5f7q-jpqc-wp7h`, `GHSA-3x4c-7xq6-9pq8`
- **Deskripsi:** `npm audit` flags `postcss <8.5.10` through `next@15.5.18`; Retire.js additionally flags Next.js advisories affecting specific runtime configurations or image-cache behavior.
- **Impact:** Depending on feature exposure and deployment config, this can become XSS during CSS stringification or denial-of-service through affected Next.js surfaces.
- **Exploit scenario:** Attacker targets a route or deployment mode that processes attacker-controlled CSS/stringification data or stresses vulnerable Next.js cache/resume behavior.
- **Fix suggestion:** Upgrade Next.js/PostCSS to a patched stable version after compatibility testing. Do not run `npm audit fix --force` blindly because npm suggests breaking changes.
- **False positive?** Sebagian. No direct attacker-controlled CSS stringify path was confirmed in source, and the Retire.js PPR finding has config preconditions not confirmed in this audit.

### [LOW] Nodemailer advisory has limited exploitability in current email wrapper

- **File:** `package.json`, `package-lock.json`, `src/lib/email.ts:31`
- **Rule:** npm audit `GHSA-c7w3-x93f-qmm8`, `GHSA-vvjj-xcjg-gr5g`
- **Deskripsi:** `nodemailer@7.0.13` is flagged for SMTP command injection in transport-related parameters.
- **Impact:** If an attacker can control SMTP transport options, command injection into SMTP dialogue may be possible.
- **Exploit scenario:** Attacker gains control over SMTP transport metadata/config, then injects CRLF-style values into affected transport options.
- **Fix suggestion:** Upgrade Nodemailer when a compatible patched version is available and keep SMTP host/user/from values environment-controlled only.
- **False positive?** Mostly low-risk in current code because `src/lib/email.ts` builds transport from env config, not request body.

### [LOW] Retire.js flags bundled lodash advisories in Next.js compiled artifacts

- **File:** `node_modules/next/dist/compiled/babel-packages/packages-bundle.js`, `node_modules/next/dist/compiled/jsonwebtoken/index.js`
- **Rule:** retire.js `GHSA-r5fr-rjxr-66jc`, `GHSA-xxjr-mmjv-4gpg`, `GHSA-f23m-r3pf-42rh`
- **Deskripsi:** Retire.js reports lodash advisories in compiled dependencies bundled under Next.js.
- **Impact:** The upstream advisories include prototype pollution and template execution risks, but exploitability depends on passing attacker-controlled values into vulnerable lodash APIs.
- **Exploit scenario:** Attacker reaches a code path where untrusted keys/options flow into affected lodash template or object-path helpers inside the bundled dependency.
- **Fix suggestion:** Track upstream Next.js dependency updates; avoid adding app code that passes user-controlled values into lodash template/imports-style options.
- **False positive?** Sebagian. The vulnerable bundled code exists, but no reachable app-level exploit path was confirmed.

### [LOW] Local/dev fallback signing secrets exist in token helper modules

- **File:** `src/lib/reauth-token.ts:73`, `src/lib/menu-access-token.ts:111`, `src/lib/human-verification.ts:184`
- **Rule:** manual source review / predictable fallback secret
- **Deskripsi:** Several HMAC token helpers fall back to hardcoded local/dev secrets if `AUTH_SECRET`/`NEXTAUTH_SECRET` or dedicated cookie secret values are missing.
- **Impact:** In a misconfigured live deployment, tokens or verification cookies signed with predictable fallback secrets could be forged.
- **Exploit scenario:** Production-like deployment starts without a strong secret but still exposes routes using these helpers; attacker signs a matching token locally and submits it.
- **Fix suggestion:** Fail closed in production when required signing secrets are missing. Keep local fallback only for explicit test/development mode.
- **False positive?** Partly mitigated by `src/auth.ts` enforcing a strong auth secret in production for NextAuth, but public helper modules should still avoid predictable production fallback behavior.

### [INFO] Tool coverage limitations

- **File:** `src/components/menu/customer-menu.tsx:967`, toolchain environment
- **Rule:** semgrep partial parse / gitleaks unavailable
- **Deskripsi:** Semgrep reported one partial parsing warning around a template/string segment in `customer-menu.tsx`. Gitleaks could not be executed because the npm package did not expose a binary here, so a redacted fallback scan was used instead.
- **Impact:** Static coverage is not perfect; a dedicated gitleaks binary and a Semgrep parse fix could reveal additional findings.
- **Exploit scenario:** A real secret or source issue missed by the fallback scan remains undetected.
- **Fix suggestion:** Install the official native Gitleaks binary and rerun; inspect the Semgrep parse warning and rerun Semgrep after it parses cleanly.
- **False positive?** Tidak; this is an audit limitation, not an exploitable product bug.

## Rekomendasi Prioritas Fix

1. **Critical:** Rotate and remove the live-looking `.env.example` Google/SMTP credentials; replace with placeholders and audit git history.
2. **High:** Remove hardcoded seed login material from reusable seed scripts or make it local-only/env-driven with forced password reset.
3. **Medium:** Plan a controlled Next.js/PostCSS upgrade path; do not use `npm audit fix --force` without testing.
4. **Low:** Upgrade or monitor Nodemailer advisory status; keep SMTP transport settings strictly env-owned.
5. **Low:** Remove predictable production fallbacks from signing helpers or guard them with explicit development/test checks.

## Notes

- No source code or database data was modified.
- `.gitignore` was updated only to add `docs/security-audit/` as requested, so generated audit reports remain untracked.
- `npm audit fix`, dependency upgrades, Prisma migrations, and database writes were not run.
