import { apiSuccess, databaseInactiveMessage, isDatabaseUnavailableError, jsonError } from "@/lib/api-utils";
import { getMenuData } from "@/lib/menu-data";
import { menuSessionJsonError } from "@/lib/menu-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ outletSlug: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  const { outletSlug } = await context.params;
  const { searchParams } = new URL(request.url);
  const session = searchParams.get("session")?.trim();

  try {
    const menuResult = await getMenuData(outletSlug, session);

    if (!menuResult.ok) {
      return menuSessionJsonError(menuResult.code);
    }

    return apiSuccess(menuResult.data);
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return jsonError(databaseInactiveMessage, 503);
    }

    return jsonError("Gagal memuat menu outlet.", 500);
  }
}
