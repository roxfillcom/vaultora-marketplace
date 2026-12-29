import { NextResponse } from "next/server";
import { prisma } from "@/server/db/prisma";
import { requireAuth } from "@/server/rbac/guards";
import {
  readLocalPrivateFile,
  verifySignedLocalDownloadToken,
} from "@/server/storage/vault";

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token");
  if (!token) {
    return NextResponse.json({ error: "Missing signed token" }, { status: 400 });
  }

  const verified = verifySignedLocalDownloadToken(token);
  if (!verified || verified.userId !== auth.user.id) {
    return NextResponse.json({ error: "Download token is invalid or expired" }, { status: 403 });
  }

  const entitlement = await prisma.download.findUnique({
    where: { id: verified.downloadId },
    include: { order: { select: { status: true, buyerId: true } } },
  });

  if (
    !entitlement ||
    entitlement.userId !== auth.user.id ||
    entitlement.order.buyerId !== auth.user.id ||
    entitlement.order.status !== "PAID" ||
    entitlement.revokedAt ||
    entitlement.downloadCount >= entitlement.maxDownloads
  ) {
    return NextResponse.json({ error: "Entitlement invalid or exhausted" }, { status: 403 });
  }

  const fileBytes = await readLocalPrivateFile(verified.storageKey);
  if (!fileBytes) {
    return NextResponse.json({ error: "Stored digital asset not found" }, { status: 404 });
  }

  await prisma.download.update({
    where: { id: entitlement.id },
    data: {
      downloadCount: { increment: 1 },
      lastDownloadedAt: new Date(),
    },
  });

  return new NextResponse(new Uint8Array(fileBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${verified.filename}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store, private",
    },
  });
}
