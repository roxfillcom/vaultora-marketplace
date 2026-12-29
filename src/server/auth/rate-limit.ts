import { prisma } from "@/server/db/prisma";
import { hashIp } from "@/server/auth/crypto";
import type { SecuritySeverity, Prisma } from "@prisma/client";

type WindowBucket = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, WindowBucket>();

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    const next = { count: 1, resetAt: now + windowMs };
    buckets.set(key, next);
    return { allowed: true, remaining: limit - 1, resetAt: next.resetAt };
  }
  if (existing.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt };
  }
  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.count),
    resetAt: existing.resetAt,
  };
}

export function resetRateLimitsForTest() {
  buckets.clear();
}

export function extractClientIp(headers: Headers): string {
  const fwd = headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  const realIp = headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "127.0.0.1";
}

export async function recordSecurityEvent(params: {
  userId?: string | null;
  eventType: string;
  severity?: SecuritySeverity;
  ip?: string | null;
  userAgent?: string | null;
  details?: Record<string, unknown>;
}) {
  try {
    await prisma.securityEvent.create({
      data: {
        userId: params.userId ?? null,
        eventType: params.eventType,
        severity: params.severity ?? "INFO",
        ipHash: hashIp(params.ip),
        userAgent: params.userAgent?.slice(0, 240) ?? null,
        detailsJson: (params.details ?? {}) as Prisma.InputJsonValue,
      },
    });
  } catch (err) {
    console.error("Failed to record security event:", err);
  }
}
