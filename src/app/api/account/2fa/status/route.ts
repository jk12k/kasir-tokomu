import { apiSuccess, databaseInactiveMessage, isDatabaseUnavailableError, jsonError } from "@/lib/api-utils";
import { requireIdentitySession } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireIdentitySession();
  if (!auth.ok) return auth.response;

  try {
    const user = await prisma.user.findUnique({
      where: { id: auth.user.id },
      select: {
        twoFactorRequired: true,
        twoFactorEnabled: true,
        twoFactorConfirmedAt: true
      }
    });

    if (!user) return jsonError("Session tidak valid. Silakan login ulang.", 401);

    return apiSuccess({
      twoFactor: {
        required: user.twoFactorRequired,
        enabled: user.twoFactorEnabled,
        confirmedAt: user.twoFactorConfirmedAt?.toISOString() ?? null
      }
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return jsonError(databaseInactiveMessage, 503);
    }

    return jsonError("Gagal memuat status 2FA.", 500);
  }
}
