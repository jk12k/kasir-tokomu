# Fase 3 — RBAC Matrix

**Tanggal:** 2026-05-10  
**Commit audit:** ed3f6f9  
**Mode:** Source matrix + non-mutating runtime smoke test

## Scope & Method

- Enumerated `66` API `route.ts` files under `src/app/api`.
- Derived `75` method-level expected guards from `requireAuth(...)`, `requireIdentitySession()`, `requireHumanVerification(...)`, and public route shape.
- Generated helper script at `/tmp/rbac-test.ts`.
- Runtime output saved at `/tmp/rbac-test-output.json`; method matrix saved at `/tmp/rbac-expected-methods.json`.
- Runtime test used `http://127.0.0.1:3000` with `AUDIT_SKIP_MUTATION` default enabled, so mutating methods were not called.
- Admin seed login succeeded for read-only smoke tests, but credentials are not copied into this report.

## Coverage Summary

| Item | Count |
|---|---:|
| API route files | 66 |
| Method-level endpoints | 75 |
| Runtime checks performed | 64 |
| Unauthenticated protected GET checks | 32 |
| Admin authenticated GET checks | 32 |
| Mutating methods skipped | 43 |
| Critical findings | 0 |
| High findings | 0 |
| Medium findings | 0 |
| Low findings | 0 |
| Info findings / limitations | 2 |

Runtime smoke results:

- Protected dashboard/internal GET APIs returned `401` when unauthenticated.
- Admin-authenticated GET APIs returned expected success or safe `404` for placeholder IDs.
- Public/menu/member/payment-status GET APIs returned expected session/token errors when called without menu/member/payment token.
- No `5xx` responses and no unauthenticated internal data disclosure were observed in the non-mutating runtime subset.

## Expected vs Actual

`Runtime Actual` is shown only for methods that were safe to call without mutating DB state.

| Endpoint | Method | Expected Roles / Guard | Runtime Actual |
|---|---|---|---|
| `/api/account/2fa/setup/confirm` | POST | IDENTITY_SESSION | not runtime-tested |
| `/api/account/2fa/setup/start` | POST | IDENTITY_SESSION | not runtime-tested |
| `/api/account/2fa/status` | GET | IDENTITY_SESSION | none:401, admin:200 |
| `/api/attendance/:id/photo` | GET | MANAGER,OWNER | none:401, admin:404 |
| `/api/attendance/:id` | DELETE | MANAGER,OWNER | not runtime-tested |
| `/api/attendance/:id/verify` | PATCH | MANAGER,OWNER | not runtime-tested |
| `/api/attendance/face` | POST | CASHIER,KITCHEN,MANAGER,OWNER,STAFF | not runtime-tested |
| `/api/audit-logs` | GET | MANAGER,OWNER | none:401, admin:200 |
| `/api/auth/2fa/verify` | POST | IDENTITY_SESSION | not runtime-tested |
| `/api/auth/:...nextauth` | GET | PUBLIC+HUMAN_VERIFICATION | not runtime-tested |
| `/api/auth/:...nextauth` | POST | PUBLIC+HUMAN_VERIFICATION | not runtime-tested |
| `/api/auth/reauth` | POST | AUTHENTICATED | not runtime-tested |
| `/api/dashboard/summary` | GET | MANAGER,OWNER | none:401, admin:200 |
| `/api/expenses/:id` | PATCH | MANAGER,OWNER | not runtime-tested |
| `/api/expenses/:id` | DELETE | MANAGER,OWNER | not runtime-tested |
| `/api/expenses` | GET | MANAGER,OWNER | none:401, admin:200 |
| `/api/expenses` | POST | MANAGER,OWNER | not runtime-tested |
| `/api/export/stock-logs` | GET | MANAGER,OWNER | none:401, admin:200 |
| `/api/export/transactions` | GET | MANAGER,OWNER | none:401, admin:200 |
| `/api/human-verification/status` | GET | PUBLIC/OTHER | not runtime-tested |
| `/api/human-verification/verify` | POST | PUBLIC/OTHER | not runtime-tested |
| `/api/inventory/logs` | GET | MANAGER,OWNER | none:401, admin:200 |
| `/api/inventory/restock` | POST | MANAGER,OWNER | not runtime-tested |
| `/api/inventory` | GET | MANAGER,OWNER | none:401, admin:200 |
| `/api/inventory/stock-opname` | POST | MANAGER,OWNER | not runtime-tested |
| `/api/inventory/waste` | POST | MANAGER,OWNER | not runtime-tested |
| `/api/members/:id` | DELETE | MANAGER,OWNER | not runtime-tested |
| `/api/members` | GET | CASHIER,MANAGER,OWNER | none:401, admin:200 |
| `/api/menu/:outletSlug` | GET | PUBLIC/OTHER | none:403, admin:403 |
| `/api/menu/member/balance-ledger` | GET | PUBLIC/OTHER | none:403, admin:403 |
| `/api/menu/member/logout` | POST | PUBLIC/OTHER | not runtime-tested |
| `/api/menu/member/me` | GET | PUBLIC/OTHER | none:403, admin:403 |
| `/api/menu/member/send-otp` | POST | PUBLIC+HUMAN_VERIFICATION | not runtime-tested |
| `/api/menu/member/topup/mock/confirm` | POST | PUBLIC+HUMAN_VERIFICATION | not runtime-tested |
| `/api/menu/member/topup` | POST | PUBLIC+HUMAN_VERIFICATION | not runtime-tested |
| `/api/menu/member/topup/status` | GET | PUBLIC/OTHER | none:400, admin:400 |
| `/api/menu/member/transactions` | GET | PUBLIC/OTHER | none:403, admin:403 |
| `/api/menu/member/verify-otp` | POST | PUBLIC+HUMAN_VERIFICATION | not runtime-tested |
| `/api/menu/orders/:code/status` | GET | PUBLIC/OTHER | none:401, admin:401 |
| `/api/menu/session/clear` | POST | PUBLIC/OTHER | not runtime-tested |
| `/api/orders/:id/status` | PATCH | CASHIER,KITCHEN,MANAGER,OWNER | not runtime-tested |
| `/api/orders/qr` | POST | PUBLIC+HUMAN_VERIFICATION | not runtime-tested |
| `/api/orders` | GET | CASHIER,KITCHEN,MANAGER,OWNER | none:401, admin:200 |
| `/api/outlets/current` | GET | MANAGER,OWNER | none:401, admin:200 |
| `/api/outlets/current/settings` | PATCH | MANAGER,OWNER | not runtime-tested |
| `/api/payments/mock/confirm` | POST | PUBLIC/OTHER | not runtime-tested |
| `/api/payments/mock/status` | GET | PUBLIC/OTHER | none:400, admin:400 |
| `/api/pos/checkout` | POST | CASHIER,MANAGER,OWNER | not runtime-tested |
| `/api/pos/order` | POST | CASHIER,MANAGER,OWNER | not runtime-tested |
| `/api/products/:id` | PATCH | MANAGER,OWNER | not runtime-tested |
| `/api/products/:id` | DELETE | MANAGER,OWNER | not runtime-tested |
| `/api/products` | GET | CASHIER,MANAGER,OWNER | none:401, admin:200 |
| `/api/products` | POST | MANAGER,OWNER | not runtime-tested |
| `/api/reports/daily-sales` | GET | MANAGER,OWNER | none:401, admin:200 |
| `/api/reports/hourly-orders` | GET | MANAGER,OWNER | none:401, admin:200 |
| `/api/reports/payment-methods` | GET | MANAGER,OWNER | none:401, admin:200 |
| `/api/reports/summary` | GET | MANAGER,OWNER | none:401, admin:200 |
| `/api/reports/top-products` | GET | MANAGER,OWNER | none:401, admin:200 |
| `/api/staff/:id/2fa/reset` | POST | MANAGER,OWNER | not runtime-tested |
| `/api/staff/:id/face/register` | POST | MANAGER,OWNER | not runtime-tested |
| `/api/staff/:id` | PATCH | MANAGER,OWNER | not runtime-tested |
| `/api/staff/:id` | DELETE | MANAGER,OWNER | not runtime-tested |
| `/api/staff/attendance` | GET | MANAGER,OWNER | none:401, admin:200 |
| `/api/staff` | GET | MANAGER,OWNER | none:401, admin:200 |
| `/api/staff` | POST | MANAGER,OWNER | not runtime-tested |
| `/api/subscription/current` | GET | MANAGER,OWNER | none:401, admin:200 |
| `/api/tables/:id/qr` | GET | MANAGER,OWNER | none:401, admin:404 |
| `/api/tables/:id/regenerate-token` | POST | MANAGER,OWNER | not runtime-tested |
| `/api/tables/:id` | PATCH | MANAGER,OWNER | not runtime-tested |
| `/api/tables/:id` | DELETE | MANAGER,OWNER | not runtime-tested |
| `/api/tables` | GET | CASHIER,MANAGER,OWNER | none:401, admin:200 |
| `/api/tables` | POST | MANAGER,OWNER | not runtime-tested |
| `/api/transactions/:id` | GET | CASHIER,MANAGER,OWNER | none:401, admin:404 |
| `/api/transactions/:id/void` | POST | MANAGER,OWNER | not runtime-tested |
| `/api/transactions` | GET | CASHIER,MANAGER,OWNER | none:401, admin:200 |

## Findings

### [INFO] Full vertical role matrix could not be runtime-tested without extra 2FA setup flow

- **Endpoint:** Multiple protected APIs
- **Method:** GET/POST/PATCH/DELETE
- **Role attacker:** CASHIER/KITCHEN/STAFF/MANAGER permutations not fully available
- **Expected:** Roles outside the allowlist should receive `403` or `401`.
- **Actual:** Source matrix shows expected role allowlists, and unauthenticated/admin GET smoke tests behaved correctly. Runtime tests for invalid logged-in roles were not completed because the DB had only one active `ADMIN` user. Creating staff accounts through the app would make them `twoFactorRequired: true` and `twoFactorEnabled: false`, so their API sessions would be blocked by 2FA setup rather than exercising role-specific RBAC.
- **POC curl:** Not applicable without usable lower-role authenticated sessions.
- **Severity:** Info
- **Fix suggestion:** Prepare disposable role accounts with completed 2FA in a sandbox DB, then rerun `/tmp/rbac-test.ts` with per-role cookies and mutation tests disabled/enabled per scenario.

### [INFO] Cross-outlet horizontal privilege tests were blocked by single-outlet DB state

- **Endpoint:** Resource-scoped APIs such as products, tables, expenses, transactions, staff, attendance
- **Method:** GET/PATCH/DELETE depending on resource
- **Role attacker:** OWNER/ADMIN from outlet A
- **Expected:** Resource IDs from outlet B should return `404` or `403`.
- **Actual:** Read-only inventory found only one outlet (`Kopi Senja`) and resources only under that outlet. No outlet creation/admin endpoint was identified in `src/app/api`, so no second outlet was created for this read-only audit phase.
- **POC curl:** Not applicable because no outlet B resource exists.
- **Severity:** Info
- **Fix suggestion:** Seed or provision a second sandbox outlet with known product/table/transaction IDs and rerun cross-outlet checks. Keep report outputs redacted.

## Cross-outlet Tests

| Test | Expected | Actual | Verdict |
|---|---|---|---|
| OWNER/ADMIN outlet A reads product/table/expense/transaction from outlet B | 404/403 | Skipped: only one outlet exists in DB | SKIP |
| OWNER/ADMIN outlet A mutates resource from outlet B | 404/403, no mutation | Skipped: only one outlet exists in DB and mutating tests are disabled | SKIP |

## Notes

- No vertical privilege escalation was confirmed in source review or in non-mutating runtime tests.
- No unauthenticated internal dashboard data disclosure was observed in runtime GET checks.
- Public/customer endpoints under `/api/menu`, `/api/orders/qr`, `/api/payments/mock`, and `/api/human-verification` are intentionally outside staff RBAC and rely on menu/member/payment/human-verification tokens or token validation.
- Mutating endpoint calls were intentionally skipped in this phase to avoid DB writes.
- Dev server on port `3000` was stopped after the phase.
