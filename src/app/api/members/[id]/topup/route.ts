import { MemberBalanceLedgerType, Role } from "@prisma/client";
import {
  apiSuccess,
  databaseInactiveMessage,
  isDatabaseUnavailableError,
  jsonError,
  validateJsonBody
} from "@/lib/api-utils";
import { memberTopupSchema } from "@/lib/api-validation";
import { requireAuth } from "@/lib/auth-guard";
import { serializeMemberBalanceLedger, serializeMemberProfile } from "@/lib/member-access";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  const auth = await requireAuth([Role.OWNER, Role.MANAGER, Role.CASHIER]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const parsed = await validateJsonBody(request, memberTopupSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const member = await tx.customerMember.findFirst({
        where: {
          id,
          outletId: auth.user.outletId,
          isActive: true,
          role: Role.MEMBER
        },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          role: true,
          balance: true,
          createdAt: true,
          updatedAt: true
        }
      });

      if (!member) {
        throw new MemberTopupError("Member tidak ditemukan di outlet ini.", 404);
      }

      const balanceBefore = member.balance;
      const balanceAfter = balanceBefore + parsed.data.amount;
      const updatedMember = await tx.customerMember.update({
        where: { id: member.id },
        data: { balance: balanceAfter },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          role: true,
          balance: true,
          createdAt: true,
          updatedAt: true
        }
      });

      const ledger = await tx.customerMemberBalanceLedger.create({
        data: {
          memberId: member.id,
          outletId: auth.user.outletId,
          type: MemberBalanceLedgerType.TOPUP,
          amount: parsed.data.amount,
          balanceBefore,
          balanceAfter,
          note: parsed.data.note
        }
      });

      await tx.auditLog.create({
        data: {
          outletId: auth.user.outletId,
          userId: auth.user.id,
          action: "MEMBER_BALANCE_TOPUP",
          entityType: "CustomerMember",
          entityId: member.id,
          message: "Top up saldo member manual.",
          metadata: {
            memberId: member.id,
            amount: parsed.data.amount,
            balanceBefore,
            balanceAfter,
            note: parsed.data.note
          }
        }
      });

      return { member: updatedMember, ledger };
    });

    return apiSuccess({
      member: serializeMemberProfile(result.member),
      ledger: serializeMemberBalanceLedger(result.ledger)
    });
  } catch (error) {
    if (error instanceof MemberTopupError) {
      return jsonError(error.message, error.status);
    }

    if (isDatabaseUnavailableError(error)) {
      return jsonError(databaseInactiveMessage, 503);
    }

    if (process.env.NODE_ENV !== "production") {
      console.error("Member top up failed:", error);
    }

    return jsonError("Top up saldo member belum bisa diproses.", 500);
  }
}

class MemberTopupError extends Error {
  constructor(
    message: string,
    public status = 400
  ) {
    super(message);
  }
}
