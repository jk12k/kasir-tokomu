import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";

export const MENU_SESSION_DURATION_MS = 2 * 60 * 60 * 1000;
export const INVALID_MENU_SESSION_CODE = "INVALID_MENU_SESSION";
export const MENU_SESSION_EXPIRED_CODE = "MENU_SESSION_EXPIRED";

export type MenuSessionFailureCode = typeof INVALID_MENU_SESSION_CODE | typeof MENU_SESSION_EXPIRED_CODE;

export type MenuSessionFailure = {
  ok: false;
  code: MenuSessionFailureCode;
  message: string;
};

export type MenuSessionSuccess = {
  ok: true;
  session: NonNullable<Awaited<ReturnType<typeof findMenuSessionByToken>>>;
};

export function createMenuSessionToken() {
  return crypto.randomBytes(32).toString("base64url");
}

export function getMenuSessionMessage(code: MenuSessionFailureCode) {
  if (code === MENU_SESSION_EXPIRED_CODE) {
    return "Sesi menu sudah habis. Silakan scan QR ulang.";
  }

  return "Sesi menu tidak valid. Silakan scan QR ulang.";
}

export function menuSessionJsonError(code: MenuSessionFailureCode) {
  return Response.json(
    {
      code,
      message: getMenuSessionMessage(code)
    },
    { status: 403 }
  );
}

export async function createMenuSessionForTableToken(tableToken: string) {
  const normalizedToken = tableToken.trim();
  if (!normalizedToken) {
    return invalidSession();
  }

  const table = await prisma.outletTable.findUnique({
    where: { token: normalizedToken },
    include: { outlet: true }
  });

  if (!table || !table.isActive) {
    return invalidSession();
  }

  const token = createMenuSessionToken();
  const expiresAt = new Date(Date.now() + MENU_SESSION_DURATION_MS);
  const session = await prisma.menuSession.create({
    data: {
      token,
      outletId: table.outletId,
      tableId: table.id,
      expiresAt
    }
  });

  return {
    ok: true as const,
    token: session.token,
    expiresAt: session.expiresAt,
    outletSlug: table.outlet.slug
  };
}

export async function validateMenuSession({
  token,
  outletSlug
}: {
  token?: string | null;
  outletSlug: string;
}): Promise<MenuSessionFailure | MenuSessionSuccess> {
  const normalizedToken = token?.trim();
  if (!normalizedToken) {
    return invalidSession();
  }

  const session = await findMenuSessionByToken(normalizedToken);
  if (!session || session.isRevoked || session.outlet.slug !== outletSlug) {
    return invalidSession();
  }

  if (session.expiresAt.getTime() <= Date.now()) {
    return expiredSession();
  }

  if (!session.table || !session.table.isActive || session.table.outletId !== session.outletId) {
    return invalidSession();
  }

  return { ok: true, session };
}

async function findMenuSessionByToken(token: string) {
  return prisma.menuSession.findUnique({
    where: { token },
    include: {
      outlet: true,
      table: true
    }
  });
}

function invalidSession(): MenuSessionFailure {
  return {
    ok: false,
    code: INVALID_MENU_SESSION_CODE,
    message: getMenuSessionMessage(INVALID_MENU_SESSION_CODE)
  };
}

function expiredSession(): MenuSessionFailure {
  return {
    ok: false,
    code: MENU_SESSION_EXPIRED_CODE,
    message: getMenuSessionMessage(MENU_SESSION_EXPIRED_CODE)
  };
}
