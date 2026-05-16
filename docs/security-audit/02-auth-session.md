# Fase 2 — Auth & Session

**Tanggal:** 2026-05-10  
**Commit audit:** ed3f6f9  
**Mode:** Runtime partial + source review, read-only/no DB mutation

## Environment & Scope Notes

- Dev server started successfully on `http://127.0.0.1:3000`.
- Port `3001` was already occupied by another Next.js process; port `3000` was available and used.
- Database was reachable only outside the sandbox. Read-only Prisma query confirmed there is only one active account available: an active `ADMIN` membership. Other discovered memberships/users were inactive.
- Lockout, 2FA, reauth-browser-idle, session fixation, password-change, and concurrent-session tests were not executed because they require successful login or failed login attempts, and this app writes audit logs/counters during those flows. No disposable active account was available and the phase constraint said not to modify the database.
- No real credentials, cookies, session tokens, or secrets are copied into this report.

## Test Matrix

| # | Test | Expected | Actual | Verdict |
|---|---|---|---|---|
| 2.1 | Start app server | Local server reachable | `npm run dev -- --hostname 127.0.0.1 --port 3000` started and `curl -I /` returned `200 OK` | PASS |
| A | Login lockout after 5 bad passwords | Account locks; 6th attempt shows locked message | Skipped. Only active account is admin/demo; wrong-password attempts would mutate DB lockout counters and could lock the active account. | SKIP |
| A2 | Login while locked with correct password | Reject until lock expires | Skipped for same reason as A. | SKIP |
| A3 | AuditLog `LOGIN_ACCOUNT_LOCKED` | Entry exists after lock | Skipped; lockout not triggered. Source review confirms `src/lib/login-lockout.ts` writes `LOGIN_ACCOUNT_LOCKED`. | PARTIAL |
| B | 2FA wrong code lockout | Lock after repeated bad codes; audit `TWO_FACTOR_ACCOUNT_LOCKED` | Skipped. No active 2FA-enabled disposable user. Source review confirms `TOTP_MAX_FAILS = 3` and lock audit write exists. | PARTIAL |
| C | Idle reauth after 16m + refresh | Modal appears automatically | Skipped. Requires authenticated browser session and idle wait; login would mutate audit/session state. Source review confirms persistent `localStorage` last-activity logic exists in `dashboard-shell.tsx`. | PARTIAL |
| C2 | Sensitive DELETE without `x-reauth-token` | `401` | Unauthenticated `DELETE /api/products/not-a-real-id` returned `401 UNAUTHORIZED`. Authenticated-without-reauth case skipped. | PARTIAL |
| D | Session fixation | Session token changes after login | Skipped. Requires successful login. | SKIP |
| E | Concurrent session after password change | Other browser forced to re-login or sensitive action rejected | Skipped. Requires two sessions and password mutation. | SKIP |
| F | Password policy | Reject `123`, `password`, email-as-password | Runtime skipped due auth/DB mutation constraint. Source review found policy only enforces min/max length for staff passwords. | FAIL (source review) |
| G1 | POST `/api/expenses` without auth | Reject | `401 UNAUTHORIZED` with no DB mutation. | PASS |
| G2 | POST `/api/expenses` with `Origin: http://evil.com` and no auth | Reject | `401 UNAUTHORIZED` with no DB mutation. Authenticated CSRF behavior was not tested. | PARTIAL |
| H | Cookie flags | `HttpOnly`, `Secure`, `SameSite=Lax/Strict` | `/api/auth/session` set NextAuth CSRF/callback cookies with `HttpOnly`, `Secure`, `SameSite=Lax`. | PASS |

## Runtime Evidence

### Server start

```bash
npm run dev -- --hostname 127.0.0.1 --port 3000
curl -I --max-time 5 http://localhost:3000/
```

Result: `HTTP/1.1 200 OK`. Security headers observed: `Strict-Transport-Security`, `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`.

### Cookie flags

```bash
curl -i http://localhost:3000/api/auth/session
```

Observed redacted cookie headers:

```text
set-cookie: __Host-next-auth.csrf-token=<redacted>; Path=/; HttpOnly; Secure; SameSite=Lax
set-cookie: __Secure-next-auth.callback-url=<redacted>; Path=/; HttpOnly; Secure; SameSite=Lax
```

### Unauthenticated protected API rejection

```bash
curl -i -X POST http://localhost:3000/api/expenses \
  -H 'Content-Type: application/json' \
  -d '{}'
```

Actual:

```text
HTTP/1.1 401 Unauthorized
{"ok":false,"code":"UNAUTHORIZED","message":"Session expired. Please login again.","error":"Session expired. Please login again."}
```

### Cross-origin unauthenticated POST rejection

```bash
curl -i -X POST http://localhost:3000/api/expenses \
  -H 'Origin: http://evil.com' \
  -H 'Content-Type: application/json' \
  -d '{}'
```

Actual:

```text
HTTP/1.1 401 Unauthorized
{"ok":false,"code":"UNAUTHORIZED","message":"Session expired. Please login again.","error":"Session expired. Please login again."}
```

### Unauthenticated reauth rejection

```bash
curl -i -X POST http://localhost:3000/api/auth/reauth \
  -H 'Content-Type: application/json' \
  -d '{"password":"x"}'
```

Actual:

```text
HTTP/1.1 401 Unauthorized
{"ok":false,"code":"UNAUTHORIZED","message":"Session expired. Please login again.","error":"Session expired. Please login again."}
```

### Sensitive product delete without auth/reauth

```bash
curl -i -X DELETE http://localhost:3000/api/products/not-a-real-id
```

Actual:

```text
HTTP/1.1 401 Unauthorized
{"ok":false,"code":"UNAUTHORIZED","message":"Session expired. Please login again.","error":"Session expired. Please login again."}
```

## Findings

### [MEDIUM] Staff password policy accepts weak 8-character passwords

- **File:** `src/lib/api-validation.ts:336`, `src/app/api/staff/route.ts:73`, `src/app/api/staff/[id]/route.ts:72`
- **POC command:** Runtime POC skipped because authenticated staff create/update would mutate DB. Source review shows:
  - `password: trimmedString.min(8).max(128).optional()`
  - Staff create hashes and stores `parsed.data.password` when supplied.
  - Staff update hashes and stores `body.password` when supplied.
- **Expected:** Reject weak values such as `password`, email-as-password, common passwords, and passwords lacking basic complexity.
- **Actual:** Schema enforces only length. `123` would be rejected, but `password` and likely email-as-password meet the current schema.
- **Impact:** Weak staff passwords increase risk of account takeover, especially for cashier/manager accounts with POS and financial access.
- **Fix suggestion:** Add a shared password policy helper: min length plus common-password blocklist, email/name containment check, and basic complexity or passphrase rules. Apply it to staff create/update and any future password reset endpoint.
- **False positive?** Tidak. This is confirmed by source review; runtime mutation was intentionally skipped.

### [LOW] Mutating APIs do not show explicit server-side Origin/CSRF validation

- **File:** `src/middleware.ts`, `src/lib/auth-guard.ts`, `src/app/api/expenses/route.ts`
- **POC command:** Cross-origin unauthenticated POST was rejected with `401`, but authenticated CSRF behavior was not tested because login would mutate DB.
- **Expected:** For cookie-authenticated mutating endpoints, reject unsafe methods when `Origin`/`Sec-Fetch-Site` is cross-site, or require a CSRF token/header.
- **Actual:** Source search found no explicit `Origin`, `Sec-Fetch-Site`, or CSRF-token validation for protected non-NextAuth APIs. Current defense appears to rely on auth checks plus `SameSite=Lax` cookies.
- **Impact:** Browser-default SameSite mitigates typical cross-site POSTs, so exploitability is limited. Defense-in-depth is still weaker than explicit server-side CSRF/origin checks.
- **Fix suggestion:** Add centralized unsafe-method origin/fetch-site validation in middleware or a shared API guard for authenticated mutating endpoints.
- **False positive?** Partial. No bypass was proven, but the defense gap is visible in source review.

### [INFO] Auth runtime coverage blocked by no disposable active account and no-DB-mutation constraint

- **File:** `prisma/seed.mjs`, DB read-only account inventory
- **POC command:** Read-only Prisma query showed one active admin membership and inactive historical memberships; no disposable active account was available.
- **Expected:** Use disposable OWNER/MANAGER/CASHIER/KITCHEN accounts for lockout, 2FA, reauth, session fixation, concurrent-session, and password-policy runtime tests.
- **Actual:** Running those tests would modify DB state via `AuditLog`, failed-login counters, 2FA counters, session cookies, password changes, or staff creation.
- **Impact:** Several important auth controls remain unverified at runtime in this phase.
- **Fix suggestion:** User should provide or approve creation of isolated disposable accounts in a sandbox outlet/DB, then rerun Fase 2 runtime tests and clean up afterward.
- **False positive?** Tidak; this is a test limitation.

## Catatan Skipped

- **Login lockout:** Skipped to avoid locking the only active admin/demo account and because failed login writes DB counters/audit logs.
- **2FA lockout:** Skipped because no active disposable 2FA-enabled user exists.
- **Idle reauth browser refresh:** Skipped because it requires successful login; source review confirms the persistent last-activity implementation exists.
- **Session fixation:** Skipped because it requires successful login.
- **Concurrent session after password change:** Skipped because it requires two logins and password mutation.
- **Password policy runtime:** Skipped because staff create/update requires auth and would mutate DB.
- **Google OAuth flow:** Not tested; requires real provider/browser flow and should be manually verified by user if OAuth is enabled.

## Summary

- Critical: 0
- High: 0
- Medium: 1
- Low: 1
- Info: 1

This phase is not a full auth assurance pass because runtime mutation was intentionally avoided. The next effective step is to run the same matrix against disposable accounts in a sandbox database.
