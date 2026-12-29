import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/server/auth/session";
import { assertSameOrigin } from "@/server/rbac/guards";

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
