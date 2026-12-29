import { cookies, headers } from "next/headers";
import { prisma } from "@/server/db/prisma";
import {
  generateOpaqueToken,
  hashIp,
  hmacSha256Hex,
  sha256Hex,
  timingSafeEqualHex,
} from "@/server/auth/crypto";
import { extractClientIp } from "@/server/auth/rate-limit";

export const SESSION_COOKIE_NAME = "vaultora_session";
export const MFA_CHALLENGE_COOKIE = "vaultora_mfa_challenge";

const STANDARD_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const PRIVILEGED_TTL_MS = 4 * 60 * 60 * 1000;

function parseDeviceLabel(ua: string | null): string {
  if (!ua) return "Unknown Device";
  if (/iPhone|iPad|iOS/i.test(ua)) return "Apple iOS Device";
  if (/Android/i.test(ua)) return "Android Device";
  if (/Macintosh|Mac OS X/i.test(ua)) return "macOS Browser";
  if (/Windows/i.test(ua)) return "Windows Browser";
  if (/Linux/i.test(ua)) return "Linux Browser";
  return "Web Browser";
}

function getSessionSecret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) {
    throw new Error("SESSION_SECRET must be configured with >= 32 chars");
  }
  return s;
}

export async function createUserSession(params: {
  userId: string;
  isPrivileged: boolean;
  mfaVerified?: boolean;
}) {
  const rawToken = generateOpaqueToken(32);
  const tokenHash = sha256Hex(rawToken);
  const ttlMs = params.isPrivileged ? PRIVILEGED_TTL_MS : STANDARD_TTL_MS;
  const expiresAt = new Date(Date.now() + ttlMs);

  const h = await headers();
  const ua = h.get("user-agent") ?? null;
  const ip = extractClientIp(h);

  const session = await prisma.userSession.create({
    data: {
      userId: params.userId,
      tokenHash,
      userAgent: ua?.slice(0, 240) ?? null,
      deviceLabel: parseDeviceLabel(ua),
      ipHash: hashIp(ip),
      mfaVerifiedAt: params.mfaVerified ? new Date() : null,
      expiresAt,
    },
  });

  const isHttps =
    (process.env.APP_URL || "").startsWith("https://") ||
    h.get("x-forwarded-proto") === "https";

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    expires: expiresAt,
  });

  return session;
}

export async function rotateUserSession(params: {
  currentSessionId?: string;
  userId: string;
  isPrivileged: boolean;
  mfaVerified?: boolean;
}) {
  if (params.currentSessionId) {
    await prisma.userSession.updateMany({
      where: { id: params.currentSessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  return createUserSession({
    userId: params.userId,
    isPrivileged: params.isPrivileged,
    mfaVerified: params.mfaVerified,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  const existing = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (existing) {
    await prisma.userSession.updateMany({
      where: { tokenHash: sha256Hex(existing), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function setPendingMfaChallenge(userId: string) {
  const expires = Date.now() + 5 * 60 * 1000;
  const payload = `${userId}.${expires}`;
  const sig = hmacSha256Hex(payload, getSessionSecret());
  const isHttps = (process.env.APP_URL || "").startsWith("https://");
  const cookieStore = await cookies();
  cookieStore.set(MFA_CHALLENGE_COOKIE, `${payload}.${sig}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 300,
  });
}

export async function readPendingMfaChallenge(): Promise<string | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(MFA_CHALLENGE_COOKIE)?.value;
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length !== 3) return null;
  const [userId, expStr, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Date.now()) return null;
  const expectedSig = hmacSha256Hex(`${userId}.${expStr}`, getSessionSecret());
  if (!timingSafeEqualHex(sig, expectedSig)) return null;
  return userId;
}

export async function clearPendingMfaChallenge() {
  const cookieStore = await cookies();
  cookieStore.delete(MFA_CHALLENGE_COOKIE);
}
