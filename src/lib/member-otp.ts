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

type EmailLogoTheme = "light" | "dark";

type EmailLogoVariant = {
  src: string;
  alt: string;
  width: number;
};

export function buildMemberOtpEmail({
  code,
  outletName
}: {
  code: string;
  outletName: string;
}) {
  const subject = "Kode OTP Member Outletmu";
  const escapedOutletName = escapeHtml(outletName);
  const escapedCode = escapeHtml(code);
  const logo = chooseEmailLogoVariant("light");
  const text = [
    "Outletmu",
    "",
    "Gunakan kode berikut untuk verifikasi pendaftaran member.",
    "",
    code,
    "",
    "Kode berlaku 10 menit.",
    "Abaikan email ini jika kamu tidak meminta kode ini.",
    "",
    `Outlet: ${outletName}`,
    "Email otomatis dari Outletmu."
  ].join("\n");
  const logoMarkup = logo
    ? `<img src="${escapeHtml(logo.src)}" width="${logo.width}" alt="${escapeHtml(logo.alt)}" style="display:block;border:0;outline:none;text-decoration:none;max-width:${logo.width}px;width:100%;height:auto;">`
    : `<div style="font-family:Arial,Helvetica,sans-serif;font-size:24px;line-height:30px;font-weight:800;color:#082f49;">Outlet<span style="color:#059669;">mu</span></div>`;
  const html = `<!doctype html>
<html lang="id">
  <head>
    <meta http-equiv="Content-Type" content="text/html; charset=utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="color-scheme" content="light dark">
    <meta name="supported-color-schemes" content="light dark">
    <title>${subject}</title>
  </head>
  <body style="margin:0;padding:0;background:#f3f6f5;font-family:Arial,Helvetica,sans-serif;color:#10201b;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">Gunakan kode OTP ini untuk verifikasi pendaftaran member Outletmu.</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;background:#f3f6f5;margin:0;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:560px;background:#ffffff;border:1px solid #dfe8e4;border-radius:20px;overflow:hidden;">
            <tr>
              <td style="padding:28px 32px 8px 32px;">
                ${logoMarkup}
              </td>
            </tr>
            <tr>
              <td style="padding:18px 32px 0 32px;">
                <h1 style="margin:0;color:#0f2f25;font-size:24px;line-height:32px;font-weight:800;">Kode OTP Member Outletmu</h1>
                <p style="margin:12px 0 0 0;color:#4c625b;font-size:15px;line-height:24px;">Gunakan kode berikut untuk verifikasi pendaftaran member.</p>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 32px 8px 32px;">
                <div style="background:#eefaf5;border:1px solid #bde8d6;border-radius:16px;padding:22px 18px;text-align:center;">
                  <div style="font-size:12px;line-height:18px;color:#047857;font-weight:700;text-transform:uppercase;">Kode Verifikasi</div>
                  <div style="font-size:36px;line-height:46px;color:#063b2b;font-weight:800;letter-spacing:10px;margin-top:8px;">${escapedCode}</div>
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:14px 32px 28px 32px;">
                <p style="margin:0;color:#33443f;font-size:14px;line-height:22px;">Kode berlaku 10 menit.</p>
                <p style="margin:8px 0 0 0;color:#667a73;font-size:14px;line-height:22px;">Abaikan email ini jika kamu tidak meminta kode ini.</p>
                <p style="margin:18px 0 0 0;color:#8a9b95;font-size:12px;line-height:18px;">Outlet: ${escapedOutletName}</p>
              </td>
            </tr>
            <tr>
              <td style="background:#0b2f47;padding:18px 32px;text-align:center;">
                <p style="margin:0;color:#d8ede7;font-size:12px;line-height:18px;">Email otomatis dari Outletmu.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}

export const createMemberOtpEmail = buildMemberOtpEmail;

export function getEmailAssetBaseUrl() {
  const configuredBaseUrl = process.env.EMAIL_ASSET_BASE_URL?.trim();
  const fallbackBaseUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();

  return normalizePublicAssetBaseUrl(configuredBaseUrl) ?? normalizePublicAssetBaseUrl(fallbackBaseUrl);
}

export function chooseEmailLogoVariant(theme: EmailLogoTheme = "light"): EmailLogoVariant | null {
  const baseUrl = getEmailAssetBaseUrl();
  if (!baseUrl) return null;

  // Email assets are expected in public/email-assets; use full logo when available.
  const fileName = theme === "dark" ? "outletmu-full-light.png" : "outletmu-full-dark.png";
  return {
    src: `${baseUrl}/email-assets/${fileName}`,
    alt: "Outletmu",
    width: 176
  };
}

function normalizePublicAssetBaseUrl(value?: string) {
  if (!value) return null;

  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol)) return null;
    if (isLocalhostAssetUrl(url)) return null;
    return url.toString().replace(/\/$/, "");
  } catch {
    return null;
  }
}

function isLocalhostAssetUrl(url: URL) {
  const hostname = url.hostname.toLowerCase();
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "0.0.0.0";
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
