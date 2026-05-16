# Audit Report — Ringkasan

**Tanggal:** 2026-05-10  
**Repo:** `/home/Jaki/kasir`  
**Commit audit:** `ed3f6f9`  
**Fase selesai:** 1, 2, 3, 4  
**Fase skip:** 5 (Business Logic) dan 6 (DAST) — dilakukan manual oleh user

## Executive Summary

| Severity | Total Finding |
|---|---:|
| Critical | 1 |
| High | 2 |
| Medium | 2 |
| Low | 4 |
| Info | 4 |

Audit otomatis Fase 1-4 menemukan 1 isu critical yang perlu ditangani segera, yaitu credential live-looking di file contoh environment. Temuan high berasal dari hardcoded seed credential dan robustness issue pada endpoint mock payment confirm saat menerima null byte. Coverage runtime untuk auth/RBAC cukup untuk smoke test, tetapi belum penuh karena environment saat audit hanya punya satu akun admin aktif dan satu outlet.

## Per Fase

### Fase 1 — Static Code Audit

Report: [01-static-code.md](./01-static-code.md)

Static audit menjalankan Semgrep, `npm audit`, secret scan fallback, dan Retire.js pada commit `ed3f6f9`. Temuan utama adalah `.env.example` berisi credential live-looking yang harus disanitasi dan dirotasi di service asal. Dependency advisories serta fallback secret dev/local juga dicatat, dengan severity diturunkan saat exploitability aktual rendah.

### Fase 2 — Auth & Session

Report: [02-auth-session.md](./02-auth-session.md)  
Manual checklist: [02-auth-session-manual.md](./02-auth-session-manual.md)

Runtime smoke test membuktikan server dev reachable, cookie NextAuth memakai flag aman, dan protected API menolak request unauthenticated. Source review menemukan gap medium pada password policy staff karena aturan saat ini terutama min/max length, belum menolak password umum atau email-as-password. Test manual yang masih harus dijalankan user: login lockout, idle reauth setelah fix, dan 2FA lockout sesuai template manual.

### Fase 3 — RBAC Matrix

Report: [03-rbac.md](./03-rbac.md)

Fase ini memetakan 66 route API dan 75 endpoint-method dari source, lalu menjalankan 64 runtime smoke check non-mutating. Tidak ada bypass RBAC yang terkonfirmasi dari subset aman yang dites; protected route menolak unauthenticated request dan admin GET smoke test behaved as expected. Limitation penting: runtime matrix role penuh dan cross-outlet horizontal privilege belum bisa diverifikasi karena hanya ada satu akun admin aktif dan satu outlet di DB audit.

### Fase 4 — Input Validation

Report: [04-input-robustness.md](./04-input-robustness.md)

Input robustness test menjalankan 168 case pada 21 endpoint-method dan 8 kategori payload. Tidak ada payload yang diterima sebagai `2xx` saat seharusnya invalid, sehingga tidak ada data kotor yang tercipta dari test. Satu finding high ditemukan: `POST /api/payments/mock/confirm` mengembalikan `500` untuk token dengan null byte karena schema belum membatasi karakter token sebelum query Prisma.

## Top Prioritas Fix

1. (Critical) Sanitize `.env.example` — ganti value live ke placeholder, rotate credential di service asal.
2. (High) `/api/payments/mock/confirm` NULL byte crash — add strict token format regex.
3. (High) `prisma/seed.mjs` fixed owner credentials — gate dengan env flag `ALLOW_DEMO_SEED`.
4. (Medium) Password policy staff — reject password = email, reject common passwords, require min complexity.
5. (Medium) Dependency advisories dari `npm audit`.
6. (Low) CSRF explicit guard untuk mutating endpoints non-NextAuth.

## Limitations Audit Run Ini

- Fase 3: hanya 1 akun admin dan 1 outlet → matrix role dan cross-outlet horizontal escalation tidak full runtime-verified.
- Fase 5 skip: domain rule test belum dijalankan runtime — tercatat sebagai manual task user.
- Fase 6 skip: DAST tidak dijalankan (Docker/setup).

## Rekomendasi Next Step

1. Apply fix prioritas 1-4 dalam 1-2 sprint.
2. Setup test users + outlet sandbox untuk re-run Fase 3 penuh nanti.
3. User run manual domain rule test dengan panduan terpisah.
