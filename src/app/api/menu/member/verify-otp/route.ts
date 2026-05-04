import { Prisma, Role } from "@prisma/client";
import {
  apiSuccess,
  databaseInactiveMessage,
  isDatabaseUnavailableError,
  jsonError,
  validateJsonBody
} from "@/lib/api-utils";
import { menuMemberVerifyOtpSchema } from "@/lib/api-validation";
import {
  MEMBER_REGISTER_OTP_MAX_ATTEMPTS,
  MEMBER_REGISTER_OTP_PURPOSE,
  verifyMemberOtpCode
} from "@/lib/member-otp";
import { getMenuSessionTokenFromRequest, menuSessionJsonError, validateMenuSession } from "@/lib/menu-session";
import { appendMemberSessionCookies, createMemberSessionToken } from "@/lib/member-session";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp, rateLimitKey } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const clientIp = getClientIp(request);
  const limited = checkRateLimit({
    key: rateLimitKey("menu-member-otp-verify", clientIp),
    limit: 20,
    windowMs: 10 * 60 * 1000
  });
  if (limited) return limited;

  const parsed = await validateJsonBody(request, menuMemberVerifyOtpSchema);
  if (!parsed.ok) return parsed.response;

  const sessionToken = getMenuSessionTokenFromRequest(request);

  try {
    const sessionResult = await validateMenuSession({
      token: sessionToken,
      outletSlug: parsed.data.outletSlug
    });
    if (!sessionResult.ok) return menuSessionJsonError(sessionResult.code);

    const { outlet } = sessionResult.session;
    const { name, email, code } = parsed.data;
    const phone = parsed.data.phone ?? null;

    const emailLimited = checkRateLimit({
      key: rateLimitKey("menu-member-otp-verify-email", outlet.id, email),
      limit: 12,
      windowMs: 10 * 60 * 1000
    });
    if (emailLimited) return emailLimited;

    const otp = await prisma.customerEmailOtp.findFirst({
      where: {
        outletId: outlet.id,
        email,
        purpose: MEMBER_REGISTER_OTP_PURPOSE,
        consumedAt: null
      },
      orderBy: { createdAt: "desc" }
    });

    if (!otp) {
      return jsonError("Kode OTP tidak valid.", 400);
    }

    if (otp.expiresAt.getTime() <= Date.now()) {
      return jsonError("Kode OTP sudah kedaluwarsa. Kirim ulang kode.", 400);
    }

    if (otp.attempts >= MEMBER_REGISTER_OTP_MAX_ATTEMPTS) {
      return jsonError("Terlalu banyak percobaan kode OTP. Kirim ulang kode.", 429);
    }

    const validCode = await verifyMemberOtpCode(code, otp.codeHash);
    if (!validCode) {
      await prisma.customerEmailOtp.update({
        where: { id: otp.id },
        data: { attempts: { increment: 1 } }
      });
      return jsonError("Kode OTP tidak valid.", 400);
    }

    const member = await prisma.$transaction(async (tx) => {
      const existingByEmail = await tx.customerMember.findFirst({
        where: {
          outletId: outlet.id,
          email
        },
        select: { id: true }
      });

      if (existingByEmail) {
        throw new MemberRegistrationConflictError("Email sudah terdaftar sebagai member outlet ini.");
      }

      if (phone) {
        const existingByPhone = await tx.customerMember.findUnique({
          where: {
            outletId_phone: {
              outletId: outlet.id,
              phone
            }
          },
          select: { id: true }
        });

        if (existingByPhone) {
          throw new MemberRegistrationConflictError("Nomor WhatsApp sudah terdaftar sebagai member outlet ini.");
        }
      }

      await tx.customerEmailOtp.update({
        where: { id: otp.id },
        data: { consumedAt: new Date() }
      });

      return tx.customerMember.create({
        data: {
          outletId: outlet.id,
          name,
          phone,
          email,
          emailVerifiedAt: new Date(),
          role: Role.MEMBER
        },
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          role: true
        }
      });
    });

    const response = apiSuccess(
      {
        success: true,
        member: {
          id: member.id,
          name: member.name,
          phone: member.phone ?? undefined,
          email: member.email ?? undefined,
          role: member.role
        }
      },
      201
    );
    const memberSessionToken = createMemberSessionToken({
      memberId: member.id,
      outletId: outlet.id,
      menuSessionId: sessionResult.session.id,
      expiresAt: sessionResult.session.expiresAt
    });

    appendMemberSessionCookies(response, memberSessionToken, sessionResult.session.expiresAt);
    return response;
  } catch (error) {
    if (error instanceof MemberRegistrationConflictError) {
      return jsonError(error.message, 409);
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return jsonError("Email atau nomor WhatsApp sudah terdaftar sebagai member outlet ini.", 409);
    }

    if (isDatabaseUnavailableError(error)) {
      return jsonError(databaseInactiveMessage, 503);
    }

    if (process.env.NODE_ENV !== "production") {
      console.error("Member OTP verify failed:", error);
    }

    return jsonError("Verifikasi OTP belum bisa diproses.");
  }
}

class MemberRegistrationConflictError extends Error {}
