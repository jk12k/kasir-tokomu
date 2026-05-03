import {
  apiSuccess,
  databaseInactiveMessage,
  isDatabaseUnavailableError,
  jsonError
} from "@/lib/api-utils";
import { requireIdentitySession } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import {
  createTwoFactorOtpAuthUrl,
  createTwoFactorQrDataUrl,
  generateTwoFactorSecret
} from "@/lib/two-factor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const auth = await requireIdentitySession();
  if (!auth.ok) return auth.response;

  try {
    const user = await prisma.user.findUnique({
      where: { id: auth.user.id },
      select: {
        email: true,
        isActive: true,
        twoFactorEnabled: true
      }
    });

    if (!user || !user.isActive) return jsonError("Session tidak valid. Silakan login ulang.", 401);
    if (user.twoFactorEnabled) return jsonError("2FA sudah aktif. Silakan verifikasi kode 2FA.", 409);

    const secret = generateTwoFactorSecret();
    const otpauthUrl = createTwoFactorOtpAuthUrl(user.email, secret);
    const qrDataUrl = await createTwoFactorQrDataUrl(otpauthUrl);

    // TODO: encrypt twoFactorSecret with an app encryption key before production multi-tenant rollout.
    await prisma.user.update({
      where: { id: auth.user.id },
      data: {
        twoFactorRequired: true,
        twoFactorEnabled: false,
        twoFactorSecret: secret,
        twoFactorConfirmedAt: null
      }
    });

    return apiSuccess({
      qrDataUrl,
      otpauthUrl
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return jsonError(databaseInactiveMessage, 503);
    }

    return jsonError("Gagal memulai setup 2FA.", 500);
  }
}
