import { Role, TransactionStatus } from "@prisma/client";
import { apiSuccess, databaseInactiveMessage, isDatabaseUnavailableError, jsonError } from "@/lib/api-utils";
import { requireAuth } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { getReportRange } from "@/lib/report-date";
import { serializeTransaction } from "@/lib/serializers";
import { DEFAULT_TIMEZONE } from "@/lib/timezones";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const transactionInclude = {
  order: {
    include: {
      table: true,
      items: {
        orderBy: { createdAt: "asc" as const },
        include: { modifiers: true }
      }
    }
  }
};

export async function GET(request: Request) {
  const auth = await requireAuth([Role.OWNER, Role.MANAGER, Role.CASHIER]);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim();
  const status = parseTransactionStatus(searchParams.get("status")) ?? TransactionStatus.SUCCESS;
  const page = Math.max(1, Number(searchParams.get("page") ?? 1) || 1);
  const pageSize = Math.min(100, Math.max(10, Number(searchParams.get("pageSize") ?? 30) || 30));

  try {
    const outlet = await prisma.outlet.findUnique({
      where: { id: auth.user.outletId },
      select: { timezone: true }
    });
    const timezone = outlet?.timezone ?? DEFAULT_TIMEZONE;
    const { start, end } = getReportRange(request, timezone);
    const cashierIds = q
      ? (
          await prisma.user.findMany({
            where: {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { email: { contains: q, mode: "insensitive" } }
              ]
            },
            select: { id: true }
          })
        ).map((user) => user.id)
      : [];

    const where = {
      outletId: auth.user.outletId,
      paidAt: { gte: start, lt: end },
      ...(status ? { status } : {}),
      ...(q
        ? {
            OR: [
              { id: { contains: q, mode: "insensitive" as const } },
              { order: { code: { contains: q, mode: "insensitive" as const } } },
              { order: { customerName: { contains: q, mode: "insensitive" as const } } },
              ...(cashierIds.length ? [{ cashierId: { in: cashierIds } }] : [])
            ]
          }
        : {})
    };

    const [transactions, totalCount] = await Promise.all([
      prisma.transaction.findMany({
        where,
        orderBy: { paidAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: transactionInclude
      }),
      prisma.transaction.count({ where })
    ]);

    const users = await prisma.user.findMany({
      where: { id: { in: transactions.map((transaction) => transaction.cashierId).filter(Boolean) as string[] } },
      select: { id: true, name: true, email: true }
    });
    const userById = new Map(users.map((user) => [user.id, user]));

    return apiSuccess({
      transactions: transactions.map((transaction) => serializeTransaction(transaction, transaction.cashierId ? userById.get(transaction.cashierId) : null)),
      outletTimezone: timezone,
      page,
      pageSize,
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize))
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return jsonError(databaseInactiveMessage, 503);
    }

    if (process.env.NODE_ENV !== "production") {
      console.error("Transactions list failed:", error);
    }
    return jsonError("Gagal memuat transaksi.", 500);
  }
}

function parseTransactionStatus(value: string | null) {
  if (!value) return undefined;
  const normalized = value.trim().replaceAll("-", "_").toUpperCase();
  return Object.values(TransactionStatus).includes(normalized as TransactionStatus)
    ? (normalized as TransactionStatus)
    : undefined;
}
