import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { sha256Hex } from "@/server/auth/crypto";
import { checkRateLimit, extractClientIp, recordSecurityEvent } from "@/server/auth/rate-limit";
import { getCurrentUser } from "@/server/rbac/guards";

const schema = z.object({
  productId: z.string().min(1),
  refCode: z.string().trim().min(2).max(64),
});

export async function POST(request: Request) {
  const ip = extractClientIp(request.headers);
  const rl = checkRateLimit(`affclick:${ip}`, 60, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ ok: false, reason: "Rate limited" }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const affiliate = await prisma.affiliate.findFirst({
    where: {
      OR: [
        { affiliateCode: parsed.data.refCode },
        { products: { some: { trackingCode: parsed.data.refCode, status: "ACTIVE" } } },
      ],
      status: "ACTIVE",
    },
    select: { id: true, userId: true },
  });

  if (!affiliate) {
    return NextResponse.json({ ok: false, reason: "Affiliate code inactive" });
  }

  const product = await prisma.product.findFirst({
    where: { id: parsed.data.productId, status: "PUBLISHED", affiliateEnabled: true },
    include: { store: { select: { ownerId: true } } },
  });
  if (!product) {
    return NextResponse.json({ ok: false });
  }

  const enrolled = await prisma.affiliateProduct.findUnique({
    where: {
      affiliateId_productId: {
        affiliateId: affiliate.id,
        productId: product.id,
      },
    },
  });
  if (!enrolled || enrolled.status !== "ACTIVE") {
    return NextResponse.json({ ok: false, reason: "Affiliate not enrolled in this product" });
  }

  // Self-referral protection
  const viewer = await getCurrentUser();
  if (viewer && (viewer.id === affiliate.userId || viewer.id === product.store.ownerId)) {
    await recordSecurityEvent({
      userId: viewer.id,
      eventType: "AFFILIATE_SELF_REFERRAL_BLOCKED",
      severity: "WARN",
      ip,
      details: { affiliateId: affiliate.id, productId: product.id },
    });
    return NextResponse.json({ ok: false, blocked: "self_referral" });
  }

  const ua = request.headers.get("user-agent") || "unknown";
  const ipHash = sha256Hex(ip).slice(0, 24);
  const uaHash = sha256Hex(ua).slice(0, 24);
  const visitorHash = sha256Hex(`${ip}:${ua}`).slice(0, 32);

  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000);

  const [priorUnique, rapidCount] = await Promise.all([
    prisma.affiliateClick.findFirst({
      where: {
        affiliateId: affiliate.id,
        productId: product.id,
        visitorHash,
        createdAt: { gte: dayAgo },
      },
      select: { id: true },
    }),
    prisma.affiliateClick.count({
      where: {
        affiliateId: affiliate.id,
        ipHash,
        createdAt: { gte: tenMinAgo },
      },
    }),
  ]);

  const isSuspicious = rapidCount >= 10;

  await prisma.affiliateClick.create({
    data: {
      affiliateId: affiliate.id,
      productId: product.id,
      visitorHash,
      ipHash,
      userAgentHash: uaHash,
      referer: request.headers.get("referer")?.slice(0, 250) || null,
      isUnique: !priorUnique,
      isSuspicious,
      fraudReason: isSuspicious ? "High click velocity from single IP" : null,
    },
  });

  if (isSuspicious) {
    await recordSecurityEvent({
      eventType: "AFFILIATE_CLICK_VELOCITY_FLAG",
      severity: "WARN",
      ip,
      details: { affiliateId: affiliate.id, productId: product.id, rapidCount },
    });
    return NextResponse.json({ ok: true, flagged: true });
  }

  const settings = await prisma.platformSettings.findUnique({ where: { id: "singleton" } });
  const days = settings?.affiliateAttributionDays ?? 30;

  const cookieStore = await cookies();
  cookieStore.set("vaultora_aff", affiliate.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: (process.env.APP_URL || "").startsWith("https://"),
    path: "/",
    maxAge: days * 24 * 60 * 60,
  });

  return NextResponse.json({ ok: true, attributed: true });
}
