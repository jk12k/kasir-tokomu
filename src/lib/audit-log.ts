import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

type AuditLogInput = {
  outletId: string;
  userId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  message?: string;
  metadata?: Prisma.InputJsonValue;
};

export async function writeAuditLog(input: AuditLogInput) {
  try {
    await prisma.auditLog.create({
      data: {
        outletId: input.outletId,
        userId: input.userId,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        message: input.message,
        metadata: input.metadata
      }
    });
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("Audit log failed:", error);
    }
  }
}
