import { NextResponse } from "next/server";
import { prisma } from "@/server/db/prisma";
import { verifyPassword } from "@/server/auth/crypto";
import { createUserSession, setPendingMfaChallenge } from "@/server/auth/session";
import { checkRateLimit, extractClientIp, recordSecurityEvent } from "@/server/auth/rate-limit";
import { assertSameOrigin } from "@/server/rbac/guards";
import { formatZodError, loginSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const ip = extractClientIp(request.headers);
  const ipRl = checkRateLimit(`login:ip:${ip}`, 25, 15 * 60 * 1000);
  if (!ipRl.allowed) {
    await recordSecurityEvent({
      eventType: "LOGIN_RATE_LIMITED",
      severity: "WARN",
      ip,
      userAgent: request.headers.get("user-agent"),
    });
    return NextResponse.json(
      { error: "Too many login attempts. Please wait 15 minutes." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  }

  const { email, password } = parsed.data;
  const emailRl = checkRateLimit(`login:email:${email}`, 10, 15 * 60 * 1000);
  if (!emailRl.allowed) {
    return NextResponse.json(
      { error: "Too many attempts for this account. Please try again later." },
      { status: 429 }
    );
  }

  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      roles: true,
      store: { select: { id: true, slug: true, status: true } },
    },
  });

  if (!user || !user.passwordHash) {
    await recordSecurityEvent({
      eventType: "LOGIN_FAILED_UNKNOWN_OR_OAUTH",
      severity: "INFO",
      ip,
      userAgent: request.headers.get("user-agent"),
      details: { email },
    });
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
  }

  if (user.status !== "ACTIVE" || user.deletedAt) {
    return NextResponse.json(
      { error: `Account is currently ${user.status.toLowerCase()}. Contact support.` },
      { status: 403 }
    );
  }

  const valid = await verifyPassword(user.passwordHash, password);
  if (!valid) {
    await recordSecurityEvent({
      userId: user.id,
      eventType: "LOGIN_FAILED_BAD_PASSWORD",
      severity: "WARN",
      ip,
      userAgent: request.headers.get("user-agent"),
    });
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
  }

  const roleList = user.roles.map((r) => r.role);
  const isPrivileged = roleList.includes("ADMIN") || roleList.includes("SUPER_ADMIN");

  if (user.mfaEnabled) {
    await setPendingMfaChallenge(user.id);
    return NextResponse.json({
      mfaRequired: true,
      isPrivileged,
      message: "Enter your 6-digit authenticator code to complete sign in.",
    });
  }

  if (isPrivileged && !user.mfaEnabled) {
    // Allow initial sign-in ONLY to force MFA enrollment before /control-center access
    await createUserSession({ userId: user.id, isPrivileged: true, mfaVerified: false });
    await recordSecurityEvent({
      userId: user.id,
      eventType: "PRIVILEGED_LOGIN_WITHOUT_MFA_ENROLLED",
      severity: "HIGH",
      ip,
      userAgent: request.headers.get("user-agent"),
    });
    return NextResponse.json({
      mfaSetupRequired: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        roles: roleList,
        hasStore: Boolean(user.store),
      },
    });
  }

  await createUserSession({ userId: user.id, isPrivileged: false, mfaVerified: false });

  return NextResponse.json({
    mfaRequired: false,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      roles: roleList,
      hasStore: Boolean(user.store),
    },
  });
}
