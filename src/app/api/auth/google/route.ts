import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { generateOpaqueToken } from "@/server/auth/crypto";

export async function GET(request: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const appUrl = process.env.APP_URL || "http://localhost:3000";

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      new URL("/login?error=google_oauth_not_configured", request.url)
    );
  }

  const state = generateOpaqueToken(24);
  const { searchParams } = new URL(request.url);
  const nextPath = searchParams.get("next") || "/account";
  const safeNext = nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/account";

  const cookieStore = await cookies();
  cookieStore.set("vaultora_oauth_state", JSON.stringify({ state, next: safeNext }), {
    httpOnly: true,
    sameSite: "lax",
    secure: appUrl.startsWith("https://"),
    path: "/",
    maxAge: 600,
  });

  const redirectUri = `${appUrl}/api/auth/google/callback`;
  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("prompt", "select_account");

  return NextResponse.redirect(authUrl.toString());
}
