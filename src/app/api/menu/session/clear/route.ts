import { appendClearMenuSessionCookies } from "@/lib/menu-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const response = Response.json({ ok: true });
  return appendClearMenuSessionCookies(response);
}
