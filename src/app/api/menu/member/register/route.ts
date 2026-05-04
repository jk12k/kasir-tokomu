import { Role } from "@prisma/client";
import {
  apiSuccess,
  databaseInactiveMessage,
  isDatabaseUnavailableError,
  jsonError,
  validateJsonBody
} from "@/lib/api-utils";
import { menuMemberRegisterSchema } from "@/lib/api-validation";
import { getMenuSessionTokenFromRequest, menuSessionJsonError, validateMenuSession } from "@/lib/menu-session";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp, rateLimitKey } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const limited = checkRateLimit({
    key: rateLimitKey("menu-member-register", getClientIp(request)),
    limit: 8,
    windowMs: 60 * 1000
  });
  if (limited) return limited;

  const parsed = await validateJsonBody(request, menuMemberRegisterSchema);
  if (!parsed.ok) return parsed.response;

  const sessionToken = getMenuSessionTokenFromRequest(request);

  try {
    const sessionResult = await validateMenuSession({
      token: sessionToken,
      outletSlug: parsed.data.outletSlug
    });
    if (!sessionResult.ok) return menuSessionJsonError(sessionResult.code);

    const outletId = sessionResult.session.outletId;
    const email = parsed.data.email ?? null;

    const existingByPhone = await prisma.customerMember.findUnique({
      where: {
        outletId_phone: {
          outletId,
          phone: parsed.data.phone
        }
      },
      select: { id: true }
    });

    if (existingByPhone) {
      return jsonError("Nomor WhatsApp sudah terdaftar sebagai member outlet ini.", 409);
    }

    if (email) {
      const existingByEmail = await prisma.customerMember.findFirst({
        where: {
          outletId,
          email
        },
        select: { id: true }
      });

      if (existingByEmail) {
        return jsonError("Email sudah terdaftar sebagai member outlet ini.", 409);
      }
    }

    const member = await prisma.customerMember.create({
      data: {
        outletId,
        name: parsed.data.name,
        phone: parsed.data.phone,
        email,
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

    return apiSuccess(
      {
        success: true,
        member: {
          id: member.id,
          name: member.name,
          phone: member.phone,
          email: member.email ?? undefined,
          role: member.role
        }
      },
      201
    );
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return jsonError(databaseInactiveMessage, 503);
    }

    if (process.env.NODE_ENV !== "production") {
      console.error("Menu member register failed:", error);
    }
    return jsonError("Pendaftaran member belum bisa diproses.");
  }
}
