import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { checkRateLimit } from "@/server/auth/rate-limit";
import { assertSameOrigin, requireAuth } from "@/server/rbac/guards";
import { createSignedDownloadUrl } from "@/server/storage/vault";

const schema = z.object({
  downloadId: z.string().min(1),
  fileId: z.string().min(1),
});

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const rl = checkRateLimit(`dl:${auth.user.id}`, 30, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Download rate limit reached. Wait a few minutes." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid download request" }, { status: 400 });
  }

  const entitlement = await prisma.download.findUnique({
    where: { id: parsed.data.downloadId },
    include: {
      order: { select: { status: true, buyerId: true } },
      product: {
        include: {
          files: {
            where: { id: parsed.data.fileId, isPreview: false, scanStatus: "CLEAN" },
          },
        },
      },
    },
  });

  if (!entitlement || entitlement.userId !== auth.user.id || entitlement.order.buyerId !== auth.user.id) {
    return NextResponse.json({ error: "Forbidden: no valid purchase entitlement" }, { status: 403 });
  }

  if (entitlement.order.status !== "PAID" || entitlement.revokedAt) {
    return NextResponse.json({ error: "Download entitlement is inactive or refunded" }, { status: 403 });
  }

  if (entitlement.downloadCount >= entitlement.maxDownloads) {
    return NextResponse.json(
      { error: `Maximum download limit (${entitlement.maxDownloads}) reached for this order` },
      { status: 403 }
    );
  }

  const file = entitlement.product.files[0];
  if (!file) {
    return NextResponse.json({ error: "Digital file unavailable" }, { status: 404 });
  }

  const signed = await createSignedDownloadUrl({
    downloadId: entitlement.id,
    storageKey: file.storageKey,
    originalFilename: file.originalFilename,
    userId: auth.user.id,
    ttlSeconds: 60,
  });

  return NextResponse.json({
    downloadUrl: signed.url,
    expiresAt: signed.expiresAt.toISOString(),
  });
}
