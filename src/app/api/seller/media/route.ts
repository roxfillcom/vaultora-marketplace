import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { fileTypeFromBuffer } from "file-type";
import { assertSameOrigin, requireRole } from "@/server/rbac/guards";

const ALLOWED_IMAGE_EXT = new Set(["png", "jpg", "jpeg", "webp"]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireRole(["SELLER"]);
  if (auth.error) return auth.error;

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Expected multipart/form-data" }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Image file is required" }, { status: 400 });
  }
  if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
    return NextResponse.json({ error: "Image must be between 1 byte and 5 MB" }, { status: 400 });
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const detected = await fileTypeFromBuffer(buf);
  const ext = detected?.ext?.toLowerCase();

  if (!ext || !ALLOWED_IMAGE_EXT.has(ext)) {
    return NextResponse.json(
      { error: "Only PNG, JPG, and WEBP image signatures are allowed" },
      { status: 400 }
    );
  }

  const mediaDir = path.resolve(
    /*turbopackIgnore: true*/ process.cwd(),
    process.env.LOCAL_PRIVATE_STORAGE_DIR || ".private-storage",
    "public-media"
  );
  fs.mkdirSync(mediaDir, { recursive: true });

  const key = `${crypto.randomUUID()}.${ext}`;
  const outPath = path.resolve(/*turbopackIgnore: true*/ mediaDir, key);
  if (!outPath.startsWith(mediaDir + path.sep)) {
    return NextResponse.json({ error: "Invalid path" }, { status: 400 });
  }

  await fsp.writeFile(outPath, buf);

  return NextResponse.json({
    url: `/api/media/${key}`,
    key,
    mimeType: detected?.mime || "image/png",
  });
}
