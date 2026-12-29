import { NextResponse } from "next/server";
import { prisma } from "@/server/db/prisma";
import { assertSameOrigin, requireRole } from "@/server/rbac/guards";
import { validateAndStorePrivateFile } from "@/server/storage/vault";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireRole(["SELLER"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const product = await prisma.product.findFirst({
    where: { id, deletedAt: null },
    include: { store: { select: { ownerId: true } } },
  });

  if (!product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }
  if (product.store.ownerId !== auth.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Expected multipart/form-data" }, { status: 400 });
  }

  const file = formData.get("file");
  const isPreview = formData.get("isPreview") === "true";
  const maxDownloads = Math.max(1, Math.min(50, Number(formData.get("maxDownloads") || 5)));

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "File field is required" }, { status: 400 });
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  try {
    const stored = await validateAndStorePrivateFile({
      buffer,
      originalFilename: file.name,
      claimedMimeType: file.type,
    });

    const record = await prisma.productFile.create({
      data: {
        productId: product.id,
        storageKey: stored.storageKey,
        originalFilename: stored.originalFilename,
        mimeType: stored.mimeType,
        detectedExtension: stored.detectedExtension,
        fileSizeBytes: stored.fileSizeBytes,
        sha256Checksum: stored.sha256Checksum,
        isPreview,
        maxDownloads,
        scanStatus: "CLEAN",
      },
      select: {
        id: true,
        originalFilename: true,
        detectedExtension: true,
        fileSizeBytes: true,
        sha256Checksum: true,
        isPreview: true,
        maxDownloads: true,
        scanStatus: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ file: record }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "File validation failed" },
      { status: 400 }
    );
  }
}
