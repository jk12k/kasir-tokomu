import { apiSuccess } from "@/lib/api-utils";
import { appendClearMemberSessionCookies } from "@/lib/member-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const response = apiSuccess({
    success: true,
    member: null
  });
  appendClearMemberSessionCookies(response);
  return response;
}
