import fsp from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

const MIME_MAP: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

export async function GET(
  _req: Request,
  context: { params: Promise<{ key: string }> }
) {
  const { key } = await context.params;
  if (!/^[a-f0-9-]+\.(png|jpg|jpeg|webp)$/i.test(key)) {
    return NextResponse.json({ error: "Invalid media key" }, { status: 400 });
  }

  const mediaDir = path.resolve(
    /*turbopackIgnore: true*/ process.cwd(),
    process.env.LOCAL_PRIVATE_STORAGE_DIR || ".private-storage",
    "public-media"
  );
  const fullPath = path.resolve(/*turbopackIgnore: true*/ mediaDir, key);
  if (!fullPath.startsWith(mediaDir + path.sep)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const bytes = await fsp.readFile(fullPath);
    const ext = key.split(".").pop()?.toLowerCase() || "png";
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": MIME_MAP[ext] || "image/png",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "Media not found" }, { status: 404 });
  }
}
