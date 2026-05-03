import { Role } from "@prisma/client";
import { apiSuccess, databaseInactiveMessage, isDatabaseUnavailableError, jsonError } from "@/lib/api-utils";
import { requireAuth } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { getReportRange } from "@/lib/report-date";
import { buildPaidSuccessTransactionWhere } from "@/lib/report-transactions";
import { DEFAULT_TIMEZONE } from "@/lib/timezones";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireAuth([Role.OWNER, Role.MANAGER]);
  if (!auth.ok) return auth.response;

  try {
    const outlet = await prisma.outlet.findUnique({
      where: { id: auth.user.outletId },
      select: { timezone: true }
    });
    const timezone = outlet?.timezone ?? DEFAULT_TIMEZONE;
    const { start, end } = getReportRange(request, timezone);

    const transactions = await prisma.transaction.findMany({
      where: buildPaidSuccessTransactionWhere({ outletId: auth.user.outletId, start, end }),
      include: {
        order: {
          include: { items: true }
        }
      }
    });

    const rows = new Map<string, { productId: string; name: string; quantity: number; revenue: number }>();
    transactions.forEach((transaction) => {
      transaction.order.items.forEach((item) => {
        const key = item.productId ?? item.productName;
        const current = rows.get(key) ?? {
          productId: item.productId ?? "",
          name: item.productName,
          quantity: 0,
          revenue: 0
        };
        current.quantity += item.quantity;
        current.revenue += item.totalPrice * item.quantity;
        rows.set(key, current);
      });
    });

    return apiSuccess({
      rows: [...rows.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 10)
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return jsonError(databaseInactiveMessage, 503);
    }

    return jsonError("Gagal memuat produk terlaris.", 500);
  }
}
