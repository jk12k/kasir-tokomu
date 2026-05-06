import { apiSuccess, databaseInactiveMessage, isDatabaseUnavailableError, jsonError } from "@/lib/api-utils";
import { requireMemberAccess, serializeMemberBalanceLedger } from "@/lib/member-access";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const outletSlug = url.searchParams.get("outletSlug")?.trim();

  try {
    const access = await requireMemberAccess(request, outletSlug);
    if (!access.ok) return access.response;

    const ledger = await prisma.customerMemberBalanceLedger.findMany({
      where: {
        memberId: access.member.id,
        outletId: access.member.outletId
      },
      orderBy: { createdAt: "desc" },
      take: 100
    });

    return apiSuccess({
      ledger: ledger.map(serializeMemberBalanceLedger)
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return jsonError(databaseInactiveMessage, 503);
    }

    if (process.env.NODE_ENV !== "production") {
      console.error("Member balance ledger failed:", error);
    }

    return jsonError("Riwayat saldo member belum bisa dimuat.", 500);
  }
}
