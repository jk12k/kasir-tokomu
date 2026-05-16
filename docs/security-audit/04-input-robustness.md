# Fase 4 — Input Validation Robustness Test

**Tanggal:** 2026-05-10  
**Commit audit:** `ed3f6f9`  
**Script:** `/tmp/input-robustness-test.ts`  
**Raw log:** `/tmp/input-robustness-result.json`

## Summary

Total runtime cases: 168 across 21 endpoint-method combinations and 8 payload categories.

| Result bucket | Count |
|---|---:|
| PASS validation 400/422 | 71 |
| PASS auth/guard 401/403 | 35 |
| PASS safe reject 404/405/409/429 | 61 |
| FAIL accepted 2xx | 0 |
| FAIL crash 5xx | 1 |
| Script/runtime error | 0 |

Legend: `PASS 400` means rejected by validation, `PASS 401/403` means expected auth/guard short-circuit, `PASS 404/405` means safe non-2xx reject, and `FAIL 500` means user-controlled input reached an internal error.

| Endpoint | Missing | Extra | Type | Size | Numeric | String | Path | Prototype |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| POST `/api/products` | PASS 400 | PASS 404 | PASS 400 | PASS 400 | PASS 400 | PASS 404 | PASS 400 | PASS 404 |
| PATCH `/api/products/[id]` | PASS 404 | PASS 404 | PASS 400 | PASS 400 | PASS 400 | PASS 404 | PASS 400 | PASS 404 |
| DELETE `/api/products/[id]` | PASS 401 | PASS 401 | PASS 401 | PASS 401 | PASS 401 | PASS 401 | PASS 401 | PASS 401 |
| POST `/api/expenses` | PASS 400 | PASS 400 | PASS 400 | PASS 400 | PASS 400 | PASS 400 | PASS 400 | PASS 400 |
| PATCH `/api/expenses/[id]` | PASS 404 | PASS 404 | PASS 400 | PASS 400 | PASS 400 | PASS 404 | PASS 400 | PASS 404 |
| DELETE `/api/expenses/[id]` | PASS 404 | PASS 404 | PASS 404 | PASS 404 | PASS 404 | PASS 404 | PASS 404 | PASS 404 |
| POST `/api/orders/qr` | PASS 400 | PASS 403 | PASS 400 | PASS 400 | PASS 400 | PASS 403 | PASS 403 | PASS 403 |
| POST `/api/payments/mock/confirm` | PASS 400 | PASS 404 | PASS 400 | PASS 400 | PASS 400 | FAIL 500 | PASS 400 | PASS 404 |
| POST `/api/members` | PASS 405 | PASS 405 | PASS 405 | PASS 405 | PASS 405 | PASS 405 | PASS 405 | PASS 405 |
| PATCH `/api/members/[id]` | PASS 405 | PASS 405 | PASS 405 | PASS 405 | PASS 405 | PASS 405 | PASS 405 | PASS 405 |
| DELETE `/api/members/[id]` | PASS 404 | PASS 404 | PASS 404 | PASS 404 | PASS 404 | PASS 404 | PASS 404 | PASS 404 |
| POST `/api/staff` | PASS 400 | PASS 400 | PASS 400 | PASS 400 | PASS 400 | PASS 400 | PASS 400 | PASS 400 |
| PATCH `/api/staff/[id]` | PASS 404 | PASS 404 | PASS 400 | PASS 400 | PASS 400 | PASS 404 | PASS 400 | PASS 404 |
| DELETE `/api/staff/[id]` | PASS 404 | PASS 404 | PASS 404 | PASS 404 | PASS 404 | PASS 404 | PASS 404 | PASS 404 |
| POST `/api/transactions/[id]/void` | PASS 401 | PASS 401 | PASS 401 | PASS 401 | PASS 401 | PASS 401 | PASS 401 | PASS 401 |
| PATCH `/api/outlets/current/settings` | PASS 400 | PASS 400 | PASS 400 | PASS 400 | PASS 400 | PASS 400 | PASS 400 | PASS 400 |
| PATCH `/api/attendance/[id]/verify` | PASS 400 | PASS 404 | PASS 400 | PASS 400 | PASS 400 | PASS 404 | PASS 404 | PASS 404 |
| POST `/api/auth/reauth` | PASS 400 | PASS 400 | PASS 400 | PASS 400 | PASS 400 | PASS 400 | PASS 400 | PASS 400 |
| POST `/api/auth/2fa/verify` | PASS 401 | PASS 401 | PASS 401 | PASS 401 | PASS 401 | PASS 401 | PASS 401 | PASS 401 |
| POST `/api/menu/member/topup` | PASS 400 | PASS 403 | PASS 400 | PASS 400 | PASS 400 | PASS 403 | PASS 403 | PASS 403 |
| POST `/api/menu/member/send-otp` | PASS 400 | PASS 403 | PASS 400 | PASS 400 | PASS 400 | PASS 400 | PASS 403 | PASS 403 |

## Findings

### [HIGH] Null byte in mock payment token causes 500 instead of safe 400/404

- **Endpoint:** `POST /api/payments/mock/confirm`
- **Category:** String sanitization
- **Source:** `src/lib/api-validation.ts:219`, `src/app/api/payments/mock/confirm/route.ts:23`, `src/lib/mock-payment.ts:58`
- **Request snippet:** `{"token":"<script>alert(1)</script>\u0000RTL\u202Etxt"}`
- **Response status:** `500`
- **Response body:** `{"ok":false,"code":"INTERNAL_ERROR","message":"Konfirmasi pembayaran demo gagal.","error":"Konfirmasi pembayaran demo gagal."}`
- **Verdict:** Robustness issue. The schema only checks token length, so a token containing a null byte passes Zod and reaches `prisma.order.findUnique`. PostgreSQL rejects the null byte with `invalid byte sequence for encoding "UTF8": 0x00`, causing an internal error.
- **Impact:** Low-cost malformed requests can generate server errors and noisy logs on a public payment-confirm endpoint. This is not data exfiltration, but it is a robustness and potential DoS signal.
- **POC command:**

```bash
curl -i -sS -X POST http://127.0.0.1:3000/api/payments/mock/confirm \
  -H 'Content-Type: application/json' \
  --data-binary '{"token":"<script>alert(1)</script>\u0000RTL\u202Etxt"}'
```

- **Fix suggestion:** Tighten `mockPaymentConfirmSchema.token` to an allowlist matching generated token format, for example base64url characters only with bounded length, and reject control characters before any Prisma query.
- **False positive?** Tidak. Runtime returned 500 and dev server logged the Prisma/Postgres null-byte error.

## Observasi

- No tested payload returned `2xx`, so this run did not create dirty product, expense, staff, member, order, top-up, or settings data.
- Most mutating dashboard endpoints are schema-first through `validateJsonBody` and returned structured `400` for malformed body shapes.
- Some rows show `404` because the test intentionally used fake resource IDs or fake category/session references to avoid changing real records.
- `DELETE /api/products/[id]` and `POST /api/transactions/[id]/void` are reauth-gated before payload validation. They returned `401` without a reauth token, which is acceptable for this phase but does not fully exercise their schemas.
- `POST /api/orders/qr`, `POST /api/menu/member/topup`, and `POST /api/menu/member/send-otp` may short-circuit on human-verification/menu/member-session guards before full business validation. In this dev environment Turnstile was bypassed because keys are not configured, but menu/member session checks still rejected safely.
- `POST /api/members` and `PATCH /api/members/[id]` returned `405` because the current route files do not implement those methods.
- `POST /api/auth/2fa/verify` was tested unauthenticated on purpose to avoid mutating 2FA failure/lockout counters on the admin account. Full authenticated 2FA negative testing should use a disposable account with 2FA enabled.

## Rekomendasi Prioritas Fix

1. Add strict character validation for mock payment tokens before Prisma lookup.
2. For future audit reruns, provision disposable authenticated sessions for reauth and 2FA so those guarded branches can be fuzzed without touching the real admin account.
3. Consider making unknown-field behavior explicit with `.strict()` or documented stripping on schemas where hidden client fields should never be accepted.
