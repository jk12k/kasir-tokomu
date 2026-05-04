import {
  apiSuccess,
  databaseInactiveMessage,
  isDatabaseUnavailableError,
  jsonError,
  validateJsonBody
} from "@/lib/api-utils";
import { menuMemberSendOtpSchema } from "@/lib/api-validation";
import { sendEmail } from "@/lib/email";
import {
  createMemberOtpCode,
  createMemberOtpEmail,
  getMemberOtpExpiresAt,
  getMemberOtpTtlSeconds,
  hashMemberOtpCode,
  MEMBER_REGISTER_OTP_PURPOSE
} from "@/lib/member-otp";
import { getMenuSessionTokenFromRequest, menuSessionJsonError, validateMenuSession } from "@/lib/menu-session";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp, rateLimitKey } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const clientIp = getClientIp(request);
  const ipLimited = checkRateLimit({
    key: rateLimitKey("menu-member-otp-send-ip", clientIp),
    limit: 20,
    windowMs: 60 * 1000
  });
  if (ipLimited) return ipLimited;

  const parsed = await validateJsonBody(request, menuMemberSendOtpSchema);
  if (!parsed.ok) return parsed.response;

  const sessionToken = getMenuSessionTokenFromRequest(request);

  try {
    const sessionResult = await validateMenuSession({
      token: sessionToken,
      outletSlug: parsed.data.outletSlug
    });
    if (!sessionResult.ok) return menuSessionJsonError(sessionResult.code);

    const { outlet } = sessionResult.session;
    const email = parsed.data.email;
    const phone = parsed.data.phone ?? null;

    const sessionLimited = checkRateLimit({
      key: rateLimitKey("menu-member-otp-send-session", sessionResult.session.id, email, clientIp),
      limit: 1,
      windowMs: 60 * 1000,
      message: "Tunggu 60 detik sebelum mengirim kode OTP lagi."
    });
    if (sessionLimited) return sessionLimited;

    const emailLimited = checkRateLimit({
      key: rateLimitKey("menu-member-otp-send-email", outlet.id, email),
      limit: 5,
      windowMs: 60 * 60 * 1000
    });
    if (emailLimited) return emailLimited;

    const existingByEmail = await prisma.customerMember.findFirst({
      where: {
        outletId: outlet.id,
        email,
        isActive: true
      },
      select: { id: true }
    });

    if (existingByEmail) {
      return jsonError("Email sudah terdaftar sebagai member outlet ini.", 409);
    }

    if (phone) {
      const existingByPhone = await prisma.customerMember.findUnique({
        where: {
          outletId_phone: {
            outletId: outlet.id,
            phone
          }
        },
        select: { id: true, isActive: true }
      });

      if (existingByPhone?.isActive) {
        return jsonError("Nomor WhatsApp sudah terdaftar sebagai member outlet ini.", 409);
      }
    }

    const code = createMemberOtpCode();
    const codeHash = await hashMemberOtpCode(code);
    const expiresAt = getMemberOtpExpiresAt();
    const otp = await prisma.customerEmailOtp.create({
      data: {
        email,
        codeHash,
        purpose: MEMBER_REGISTER_OTP_PURPOSE,
        outletId: outlet.id,
        menuSessionId: sessionResult.session.id,
        expiresAt
      },
      select: { id: true }
    });

    if (process.env.NODE_ENV !== "production") {
      console.info(`[DEV OTP] Member registration OTP for ${email}: ${code}`);
    }

    try {
      const emailContent = createMemberOtpEmail({ code, outletName: outlet.name });
      await sendEmail({
        to: email,
        subject: emailContent.subject,
        text: emailContent.text,
        html: emailContent.html
      });
    } catch (error) {
      await prisma.customerEmailOtp.update({
        where: { id: otp.id },
        data: { consumedAt: new Date() }
      });

      if (process.env.NODE_ENV !== "production") {
        console.error("Member OTP email failed:", error);
      }

      return jsonError("Kode OTP belum bisa dikirim. Coba lagi nanti.", 503);
    }

    return apiSuccess({
      success: true,
      expiresInSeconds: getMemberOtpTtlSeconds(),
      message: "Kode OTP dikirim ke email."
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return jsonError(databaseInactiveMessage, 503);
    }

    if (process.env.NODE_ENV !== "production") {
      console.error("Member OTP send failed:", error);
    }

    return jsonError("Kode OTP belum bisa dikirim. Coba lagi nanti.");
  }
}
