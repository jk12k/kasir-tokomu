import { apiSuccess, databaseInactiveMessage, isDatabaseUnavailableError, jsonError } from "@/lib/api-utils";
import { createMenuAccessToken } from "@/lib/menu-access-token";
import { prisma } from "@/lib/prisma";
import { serializeCategory, serializeOutlet, serializeProduct, serializeTable } from "@/lib/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ outletSlug: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  const { outletSlug } = await context.params;
  const { searchParams } = new URL(request.url);
  const tableToken = searchParams.get("tableToken")?.trim();

  try {
    const outlet = await prisma.outlet.findUnique({
      where: { slug: outletSlug },
      include: {
        categories: {
          where: { isActive: true },
          orderBy: { sortOrder: "asc" }
        },
        products: {
          where: {
            isActive: true,
            availability: { not: "HIDDEN" }
          },
          orderBy: [{ categoryId: "asc" }, { name: "asc" }],
          include: {
            options: {
              orderBy: { sortOrder: "asc" },
              include: { values: { orderBy: { sortOrder: "asc" } } }
            }
          }
        }
      }
    });

    if (!outlet) {
      return jsonError("Outlet tidak ditemukan.", 404);
    }

    if (!tableToken) {
      return jsonError("QR tidak valid atau meja sudah dinonaktifkan. Silakan panggil staff.", 400);
    }

    const table = await prisma.outletTable.findFirst({
      where: {
        outletId: outlet.id,
        token: tableToken,
        isActive: true
      }
    });

    if (!table) {
      return jsonError("QR tidak valid atau meja sudah dinonaktifkan. Silakan panggil staff.", 404);
    }

    const menuAccess = createMenuAccessToken({
      outletId: outlet.id,
      tableId: table.id,
      tableToken: table.token
    });

    return apiSuccess({
      outlet: {
        ...serializeOutlet(outlet),
        plan: "business-custom",
        tables: [serializeTable(table)]
      },
      table: serializeTable(table),
      categories: outlet.categories.map(serializeCategory),
      products: outlet.products.map((product) => serializeProduct(product)),
      menuAccessToken: menuAccess.token,
      menuAccessExpiresAt: menuAccess.expiresAt.toISOString()
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return jsonError(databaseInactiveMessage, 503);
    }

    return jsonError("Gagal memuat menu outlet.", 500);
  }
}
