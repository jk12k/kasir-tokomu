import { NextResponse } from "next/server";
import { getHumanVerificationStatus } from "@/lib/human-verification";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return NextResponse.json({
    ok: true,
    ...getHumanVerificationStatus(request)
  });
}
