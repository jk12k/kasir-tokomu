import { prisma } from "@/lib/prisma";
import { generateTableToken } from "@/lib/table-token";
import { ZodError, type ZodSchema } from "zod";

export function apiSuccess<T extends Record<string, unknown>>(data: T, status = 200) {
  return Response.json({ ok: true, data, ...data }, { status });
}

export function apiError(message: string, status = 400, details?: unknown) {
  return Response.json(
    {
      ok: false,
      message,
      error: message,
      ...(details !== undefined ? { details } : {})
    },
    { status }
  );
}

export function jsonError(message: string, status = 400, details?: unknown) {
  return apiError(message, status, details);
}

export const databaseInactiveMessage =
  "Database belum aktif. Jalankan PostgreSQL, migration, dan seed terlebih dahulu.";

export async function parseJsonBodySafe(request: Request) {
  try {
    return (await request.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export const readJson = parseJsonBodySafe;

export async function validateJsonBody<T>(request: Request, schema: ZodSchema<T>) {
  const body = await parseJsonBodySafe(request);
  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    const details = formatZodError(parsed.error);

    if (process.env.NODE_ENV !== "production") {
      console.error("API validation failed:", details);
    }

    return {
      ok: false as const,
      response: apiError("Input tidak valid.", 400, process.env.NODE_ENV !== "production" ? details : undefined)
    };
  }

  return {
    ok: true as const,
    data: parsed.data
  };
}

export function formatZodError(error: ZodError) {
  return error.issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message
  }));
}

export function stringValue(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function enumValue<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T;
export function enumValue<T extends string>(value: unknown, allowed: readonly T[]): T | undefined;
export function enumValue<T extends string>(value: unknown, allowed: readonly T[], fallback?: T) {
  if (typeof value !== "string") return fallback;
  const normalized = value.trim().replaceAll("-", "_").toUpperCase() as T;
  return allowed.includes(normalized) ? normalized : fallback;
}

export function makeBackendOrderCode(prefix = "PK") {
  const now = new Date();
  const hours = now.getHours().toString().padStart(2, "0");
  const minutes = now.getMinutes().toString().padStart(2, "0");
  const random = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${hours}${minutes}-${random}`;
}

export async function generateUniqueTableToken() {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const token = generateTableToken();
    const existing = await prisma.outletTable.findUnique({ where: { token } });
    if (!existing) return token;
  }

  throw new Error("Gagal membuat token meja unik.");
}

export function isDatabaseUnavailableError(error: unknown) {
  if (!(error instanceof Error)) return false;
  return (
    error.message.includes("Can't reach database server") ||
    error.message.includes("Connection refused") ||
    error.message.includes("ECONNREFUSED") ||
    error.message.includes("P1001")
  );
}

export function slugifyFilePart(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
