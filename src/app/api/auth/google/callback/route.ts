import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/server/db/prisma";
import { createUserSession, setPendingMfaChallenge } from "@/server/auth/session";
import { recordSecurityEvent } from "@/server/auth/rate-limit";

export async function GET(request: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const appUrl = process.env.APP_URL || "http://localhost:3000";

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL("/login?error=google_oauth_not_configured", appUrl));
  }

  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");

  const cookieStore = await cookies();
  const storedRaw = cookieStore.get("vaultora_oauth_state")?.value;
  cookieStore.delete("vaultora_oauth_state");

  if (!code || !state || !storedRaw) {
    return NextResponse.redirect(new URL("/login?error=oauth_state_invalid", appUrl));
  }

  let stored: { state: string; next: string };
  try {
    stored = JSON.parse(storedRaw);
  } catch {
    return NextResponse.redirect(new URL("/login?error=oauth_state_invalid", appUrl));
  }

  if (stored.state !== state) {
    return NextResponse.redirect(new URL("/login?error=oauth_state_mismatch", appUrl));
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: `${appUrl}/api/auth/google/callback`,
      grant_type: "authorization_code",
    }),
  });

  if (!tokenRes.ok) {
    return NextResponse.redirect(new URL("/login?error=oauth_token_exchange_failed", appUrl));
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string };
  if (!tokenData.access_token) {
    return NextResponse.redirect(new URL("/login?error=oauth_missing_access_token", appUrl));
  }

  const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });

  if (!userInfoRes.ok) {
    return NextResponse.redirect(new URL("/login?error=oauth_profile_failed", appUrl));
  }

  const profile = (await userInfoRes.json()) as {
    sub: string;
    email: string;
    email_verified?: boolean;
    name?: string;
  };

  if (!profile.email || !profile.email_verified) {
    return NextResponse.redirect(new URL("/login?error=oauth_email_unverified", appUrl));
  }

  const email = profile.email.toLowerCase();
  let user = await prisma.user.findUnique({
    where: { email },
    include: { roles: true },
  });

  if (!user) {
    user = await prisma.user.create({
      data: {
        name: profile.name || email.split("@")[0],
        email,
        emailVerifiedAt: new Date(),
        oauthProvider: "google",
        oauthSubject: profile.sub,
        termsAcceptedAt: new Date(),
        roles: { create: { role: "BUYER", grantedBy: "GOOGLE_OAUTH" } },
        notificationPref: { create: {} },
      },
      include: { roles: true },
    });
  } else if (user.status !== "ACTIVE" || user.deletedAt) {
    return NextResponse.redirect(new URL("/login?error=account_inactive", appUrl));
  }

  const roles = user.roles.map((r) => r.role);
  const isPrivileged = roles.includes("ADMIN") || roles.includes("SUPER_ADMIN");

  if (user.mfaEnabled) {
    await setPendingMfaChallenge(user.id);
    return NextResponse.redirect(new URL(`/login?mfa=1&next=${encodeURIComponent(stored.next)}`, appUrl));
  }

  await createUserSession({
    userId: user.id,
    isPrivileged,
    mfaVerified: false,
  });

  await recordSecurityEvent({
    userId: user.id,
    eventType: "GOOGLE_OAUTH_LOGIN",
    severity: "INFO",
  });

  return NextResponse.redirect(new URL(stored.next, appUrl));
}
