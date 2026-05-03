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
    console.info(
      "AUDIT_LOG_FALLBACK",
      JSON.stringify({
        ...input,
        createdAt: new Date().toISOString()
      })
    );
    console.warn("Audit log failed:", error);
  }
}
