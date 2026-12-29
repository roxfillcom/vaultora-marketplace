import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { RoleType } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { sha256Hex } from "@/server/auth/crypto";
import { SESSION_COOKIE_NAME } from "@/server/auth/session";

export type AuthenticatedUser = {
  id: string;
  name: string;
  email: string;
  emailVerifiedAt: Date | null;
  status: string;
  mfaEnabled: boolean;
  preferredCurrency: string;
  preferredLanguage: string;
  roles: RoleType[];
  sessionId: string;
  mfaVerifiedAt: Date | null;
  store: {
    id: string;
    name: string;
    slug: string;
    status: string;
  } | null;
  affiliate: {
    id: string;
    affiliateCode: string;
    status: string;
  } | null;
};

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const session = await prisma.userSession.findUnique({
    where: { tokenHash: sha256Hex(rawToken) },
    include: {
      user: {
        include: {
          roles: true,
          store: { select: { id: true, name: true, slug: true, status: true } },
          affiliate: { select: { id: true, affiliateCode: true, status: true } },
        },
      },
    },
  });

  if (!session) return null;
  if (session.revokedAt || session.expiresAt <= new Date()) return null;
  if (session.user.status !== "ACTIVE" || session.user.deletedAt) return null;

  // Opportunistic lastSeen update without blocking render
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
  if (session.lastSeenAt < fiveMinutesAgo) {
    prisma.userSession
      .update({
        where: { id: session.id },
        data: { lastSeenAt: new Date() },
      })
      .catch(() => {});
  }

  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    emailVerifiedAt: session.user.emailVerifiedAt,
    status: session.user.status,
    mfaEnabled: session.user.mfaEnabled,
    preferredCurrency: session.user.preferredCurrency,
    preferredLanguage: session.user.preferredLanguage,
    roles: session.user.roles.map((r) => r.role),
    sessionId: session.id,
    mfaVerifiedAt: session.mfaVerifiedAt,
    store: session.user.store,
    affiliate: session.user.affiliate,
  };
}

export function getCapabilities(user: AuthenticatedUser | null) {
  if (!user) {
    return {
      isAuthenticated: false,
      isBuyer: false,
      isSeller: false,
      isAffiliate: false,
      isAdmin: false,
      isSuperAdmin: false,
    };
  }
  return {
    isAuthenticated: true,
    isBuyer: user.roles.includes("BUYER"),
    isSeller: user.roles.includes("SELLER") && Boolean(user.store),
    isAffiliate: user.roles.includes("AFFILIATE") && Boolean(user.affiliate),
    isAdmin: user.roles.includes("ADMIN") || user.roles.includes("SUPER_ADMIN"),
    isSuperAdmin: user.roles.includes("SUPER_ADMIN"),
  };
}

export async function requireAuth(): Promise<
  { user: AuthenticatedUser; error?: never } | { user?: never; error: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: NextResponse.json({ error: "Authentication required" }, { status: 401 }) };
  }
  return { user };
}

export async function requireRole(
  allowedRoles: RoleType[]
): Promise<{ user: AuthenticatedUser; error?: never } | { user?: never; error: NextResponse }> {
  const auth = await requireAuth();
  if (auth.error) return auth;
  const hasRole = allowedRoles.some((r) => auth.user.roles.includes(r));
  if (!hasRole) {
    return { error: NextResponse.json({ error: "Forbidden: insufficient role permissions" }, { status: 403 }) };
  }
  return { user: auth.user };
}

export async function requireAdminMfa(): Promise<
  { user: AuthenticatedUser; error?: never } | { user?: never; error: NextResponse }
> {
  const auth = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  if (auth.error) return auth;
  if (!auth.user.mfaEnabled || !auth.user.mfaVerifiedAt) {
    return {
      error: NextResponse.json(
        { error: "Mandatory administrator MFA verification required", mfaRequired: true },
        { status: 403 }
      ),
    };
  }
  return { user: auth.user };
}

export function assertSameOrigin(request: Request): NextResponse | null {
  const origin = request.headers.get("origin");
  if (!origin) return null; // Non-browser API/CLI calls without Origin header still require authenticated cookie/token
  const host = request.headers.get("host");
  try {
    const parsedOrigin = new URL(origin);
    if (host && parsedOrigin.host !== host) {
      return NextResponse.json({ error: "Invalid request origin (CSRF blocked)" }, { status: 403 });
    }
  } catch {
    return NextResponse.json({ error: "Malformed Origin header" }, { status: 403 });
  }
  return null;
}
