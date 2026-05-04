import bcrypt from "bcryptjs";
import { randomInt } from "node:crypto";

export const MEMBER_REGISTER_OTP_PURPOSE = "MEMBER_REGISTER";
export const MEMBER_REGISTER_OTP_TTL_MS = 10 * 60 * 1000;
export const MEMBER_REGISTER_OTP_MAX_ATTEMPTS = 5;

export function createMemberOtpCode() {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function getMemberOtpExpiresAt(now = new Date()) {
  return new Date(now.getTime() + MEMBER_REGISTER_OTP_TTL_MS);
}

export function getMemberOtpTtlSeconds() {
  return Math.floor(MEMBER_REGISTER_OTP_TTL_MS / 1000);
}

export async function hashMemberOtpCode(code: string) {
  return bcrypt.hash(code, 12);
}

export async function verifyMemberOtpCode(code: string, hash: string) {
  return bcrypt.compare(code, hash);
}

export function createMemberOtpEmail({
  code,
  outletName
}: {
  code: string;
  outletName: string;
}) {
  const subject = `Kode OTP member ${outletName}`;
  const text = [
    `Kode OTP daftar member ${outletName}: ${code}`,
    "",
    "Kode ini berlaku 10 menit.",
    "Abaikan email ini jika Anda tidak meminta kode."
  ].join("\n");
  const html = [
    `<p>Kode OTP daftar member <strong>${escapeHtml(outletName)}</strong>:</p>`,
    `<p style="font-size:24px;font-weight:700;letter-spacing:4px">${code}</p>`,
    "<p>Kode ini berlaku 10 menit.</p>",
    "<p>Abaikan email ini jika Anda tidak meminta kode.</p>"
  ].join("");

  return { subject, text, html };
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#39;";
      default:
        return character;
    }
  });
}
