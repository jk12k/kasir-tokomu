import { Role } from "@prisma/client";
import {
  apiSuccess,
  databaseInactiveMessage,
  isDatabaseUnavailableError,
  jsonError,
  validateJsonBody
} from "@/lib/api-utils";
import { tablePatchSchema } from "@/lib/api-validation";
import { requireAuth } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { buildTableMenuUrl } from "@/lib/qr";
import { serializeTable } from "@/lib/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireAuth([Role.OWNER, Role.MANAGER]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const parsed = await validateJsonBody(request, tablePatchSchema);
  if (!parsed.ok) return parsed.response;

  const body = parsed.data;

  try {
    const existing = await prisma.outletTable.findFirst({
      where: { id, outletId: auth.user.outletId }
    });

    if (!existing) return jsonError("Meja tidak ditemukan.", 404);

    const table = await prisma.outletTable.update({
      where: { id: existing.id },
      data: {
        ...(body.number !== undefined ? { number: body.number } : {}),
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.capacity !== undefined ? { capacity: body.capacity } : {}),
        ...(body.area !== undefined ? { area: body.area } : {}),
        ...(typeof body.isActive === "boolean" ? { isActive: body.isActive } : {})
      }
    });

    return apiSuccess({
      table: {
        ...serializeTable(table),
        qrLink: buildTableMenuUrl(auth.user.outletSlug, table.token)
      }
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return jsonError(databaseInactiveMessage, 503);
    }

    return jsonError("Gagal menyimpan perubahan meja.", 500);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const auth = await requireAuth([Role.OWNER, Role.MANAGER]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  try {
    const existing = await prisma.outletTable.findFirst({
      where: { id, outletId: auth.user.outletId }
    });

    if (!existing) return jsonError("Meja tidak ditemukan.", 404);

    await prisma.outletTable.delete({ where: { id: existing.id } });

    return apiSuccess({});
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return jsonError(databaseInactiveMessage, 503);
    }

    return jsonError("Gagal menghapus meja.", 500);
  }
}
