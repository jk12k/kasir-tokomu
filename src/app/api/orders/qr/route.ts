import { PaymentStatus } from "@prisma/client";
import {
  apiSuccess,
  databaseInactiveMessage,
  isDatabaseUnavailableError,
  jsonError,
  makeBackendOrderCode,
  validateJsonBody
} from "@/lib/api-utils";
import { qrOrderSchema } from "@/lib/api-validation";
import {
  OrderCalculationError,
  calculateOrderItems,
  calculateTotals,
  buildOrderItemCreateInput,
  jsonOrderCalculationError
} from "@/lib/order-calculation";
import {
  buildMockPaymentConfirmUrl,
  createMockPaymentExpiresAt,
  generateUniqueMockPaymentToken
} from "@/lib/mock-payment";
import { verifyMenuAccessToken } from "@/lib/menu-access-token";
import { prisma } from "@/lib/prisma";
import { generateQrPngDataUrl } from "@/lib/qr";
import { checkRateLimit, getClientIp, rateLimitKey } from "@/lib/rate-limit";
import { serializeOrder } from "@/lib/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const orderInclude = {
  table: true,
  items: {
    orderBy: { createdAt: "asc" as const },
    include: { modifiers: true }
  }
};

export async function POST(request: Request) {
  const limited = checkRateLimit({
    key: rateLimitKey("qr-order", getClientIp(request)),
    limit: 30,
    windowMs: 60 * 1000
  });
  if (limited) return limited;

  const parsed = await validateJsonBody(request, qrOrderSchema);
  if (!parsed.ok) return parsed.response;

  const { outletSlug, tableToken, menuAccessToken, customerName, note, items } = parsed.data;

  try {
    const outlet = await prisma.outlet.findUnique({ where: { slug: outletSlug } });
    if (!outlet) return jsonError("Outlet tidak ditemukan.", 404);

    const table = await prisma.outletTable.findFirst({
      where: { outletId: outlet.id, token: tableToken, isActive: true }
    });
    if (!table) return jsonError("QR tidak valid atau meja sudah dinonaktifkan. Silakan panggil staff.", 404);

    const access = verifyMenuAccessToken({
      token: menuAccessToken,
      outletId: outlet.id,
      tableId: table.id,
      tableToken: table.token
    });
    if (!access.ok) return jsonError(access.message, 403);

    const calculatedItems = await calculateOrderItems(outlet.id, items);
    const totals = calculateTotals({
      items: calculatedItems,
      taxRate: outlet.taxRate,
      serviceRate: outlet.serviceRate
    });
    const now = new Date();
    const mockPaymentToken = await generateUniqueMockPaymentToken();
    const mockPaymentExpiresAt = createMockPaymentExpiresAt(now);
    const mockPaymentUrl = buildMockPaymentConfirmUrl(request.url, mockPaymentToken);
    const mockPaymentQrDataUrl = await generateQrPngDataUrl(mockPaymentUrl);

    const order = await prisma.order.create({
      data: {
        outlet: { connect: { id: outlet.id } },
        table: { connect: { id: table.id } },
        code: makeBackendOrderCode("QR"),
        source: "QR_TABLE",
        customerName,
        notes: note || undefined,
        subtotal: totals.subtotal,
        serviceCharge: totals.serviceCharge,
        tax: totals.tax,
        total: totals.total,
        status: "WAITING",
        paymentStatus: PaymentStatus.UNPAID,
        paymentMethod: "QRIS",
        mockPaymentToken,
        mockPaymentExpiresAt,
        estimatedReadyAt: new Date(now.getTime() + outlet.averagePrepTimeMinutes * 60 * 1000),
        items: { create: buildOrderItemCreateInput(calculatedItems) }
      },
      include: orderInclude
    });

    return apiSuccess(
      {
        order: serializeOrder(order),
        mockPaymentToken,
        mockPaymentUrl,
        mockPaymentQrDataUrl,
        mockPaymentExpiresAt: mockPaymentExpiresAt.toISOString()
      },
      201
    );
  } catch (error) {
    if (error instanceof OrderCalculationError) {
      return jsonOrderCalculationError(error);
    }

    if (isDatabaseUnavailableError(error)) {
      return jsonError(databaseInactiveMessage, 503);
    }

    console.error("QR order failed:", error);
    return jsonError("Order tidak valid.");
  }
}
