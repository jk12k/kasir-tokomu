import { PaymentStatus, Role } from "@prisma/client";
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
import {
  getMenuSessionTokenFromRequest,
  INVALID_MENU_SESSION_CODE,
  menuSessionJsonError,
  validateMenuSession
} from "@/lib/menu-session";
import { getMemberSessionTokenFromRequest, verifyMemberSessionToken } from "@/lib/member-session";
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

  const { outletSlug, customerName, customerMemberId, note, items } = parsed.data;
  const sessionToken = getMenuSessionTokenFromRequest(request);

  try {
    const sessionResult = await validateMenuSession({
      token: sessionToken,
      outletSlug
    });
    if (!sessionResult.ok) return menuSessionJsonError(sessionResult.code);

    const { outlet, table } = sessionResult.session;
    if (!table) return menuSessionJsonError(INVALID_MENU_SESSION_CODE);

    const memberSession = customerMemberId ? verifyMemberSessionToken(getMemberSessionTokenFromRequest(request)) : null;

    if (
      customerMemberId &&
      (!memberSession ||
        memberSession.memberId !== customerMemberId ||
        memberSession.outletId !== outlet.id ||
        memberSession.menuSessionId !== sessionResult.session.id)
    ) {
      return jsonError("Member tidak valid untuk outlet ini.", 403);
    }

    const customerMember = memberSession
      ? await prisma.customerMember.findFirst({
          where: {
            id: memberSession.memberId,
            outletId: outlet.id,
            isActive: true,
            role: Role.MEMBER
          },
          select: { id: true }
        })
      : null;

    if (customerMemberId && !customerMember) {
      return jsonError("Member tidak valid untuk outlet ini.", 403);
    }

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
        ...(customerMember ? { customerMember: { connect: { id: customerMember.id } } } : {}),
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

    if (process.env.NODE_ENV !== "production") {
      console.error("QR order failed:", error);
    }
    return jsonError("Order tidak valid.");
  }
}
