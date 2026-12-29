import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileTypeFromBuffer } from "file-type";
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { hmacSha256Hex, timingSafeEqualHex } from "@/server/auth/crypto";

const MAX_UPLOAD_BYTES = 100 * 1024 * 1024; // 100 MB

const ALLOWED_EXTENSIONS = new Set([
  "pdf",
  "zip",
  "epub",
  "mp4",
  "webm",
  "mp3",
  "wav",
  "flac",
  "ogg",
  "png",
  "jpg",
  "jpeg",
  "webp",
  "txt",
  "md",
  "json",
  "csv",
]);

const BLOCKED_EXECUTABLE_SIGNATURES = new Set([
  "exe",
  "dll",
  "msi",
  "elf",
  "macho",
  "sh",
  "bat",
  "cmd",
  "ps1",
  "php",
  "jsp",
  "html",
  "htm",
  "svg",
]);

function getStorageDir(): string {
  const dir = path.resolve(
    /*turbopackIgnore: true*/ process.cwd(),
    process.env.LOCAL_PRIVATE_STORAGE_DIR || ".private-storage"
  );
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function getSigningSecret(): string {
  const secret = process.env.STORAGE_SIGNING_SECRET || process.env.SESSION_SECRET || "";
  if (secret.length < 32) {
    throw new Error("STORAGE_SIGNING_SECRET must be at least 32 characters");
  }
  return secret;
}

function sanitizeBasename(filename: string): string {
  const base = path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, "_");
  return base.slice(0, 120) || "digital-asset.bin";
}

function getS3Client(): S3Client | null {
  if (
    process.env.STORAGE_DRIVER !== "s3" ||
    !process.env.S3_BUCKET ||
    !process.env.S3_ACCESS_KEY_ID ||
    !process.env.S3_SECRET_ACCESS_KEY
  ) {
    return null;
  }
  return new S3Client({
    region: process.env.S3_REGION || "ap-south-1",
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: Boolean(process.env.S3_ENDPOINT),
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
    },
  });
}

export async function validateAndStorePrivateFile(params: {
  buffer: Buffer;
  originalFilename: string;
  claimedMimeType?: string;
}): Promise<{
  storageKey: string;
  originalFilename: string;
  mimeType: string;
  detectedExtension: string;
  fileSizeBytes: number;
  sha256Checksum: string;
}> {
  if (params.buffer.byteLength === 0) {
    throw new Error("Uploaded file is empty");
  }
  if (params.buffer.byteLength > MAX_UPLOAD_BYTES) {
    throw new Error("File exceeds maximum allowed 100 MB upload size");
  }

  const sanitizedName = sanitizeBasename(params.originalFilename);
  const extFromName = path.extname(sanitizedName).replace(".", "").toLowerCase();

  if (BLOCKED_EXECUTABLE_SIGNATURES.has(extFromName)) {
    throw new Error("Executable or active web script file types are blocked for security");
  }

  const detected = await fileTypeFromBuffer(params.buffer);
  const finalExt = detected?.ext?.toLowerCase() || extFromName;
  let finalMime = detected?.mime || params.claimedMimeType || "application/octet-stream";

  if (detected && BLOCKED_EXECUTABLE_SIGNATURES.has(detected.ext.toLowerCase())) {
    throw new Error("Detected binary executable signature is forbidden");
  }

  // Allow pure UTF-8 text documents (txt, md, json, csv) when fileTypeFromBuffer returns undefined
  if (!detected) {
    if (!["txt", "md", "json", "csv"].includes(extFromName)) {
      throw new Error(
        "Unsupported or unrecognized file signature. Allowed formats: PDF, ZIP, EPUB, MP4, MP3, WAV, PNG, JPG, WEBP, TXT, MD, JSON, CSV"
      );
    }
    const sample = params.buffer.subarray(0, Math.min(params.buffer.byteLength, 4096));
    if (sample.includes(0)) {
      throw new Error("Binary bytes detected in plain-text upload");
    }
    finalMime =
      extFromName === "json"
        ? "application/json"
        : extFromName === "csv"
          ? "text/csv"
          : "text/plain";
  }

  if (!ALLOWED_EXTENSIONS.has(finalExt)) {
    throw new Error(`File format '.${finalExt}' is not permitted`);
  }

  const sha256Checksum = crypto.createHash("sha256").update(params.buffer).digest("hex");
  const storageKey = `${crypto.randomUUID()}.${finalExt}`;

  const s3 = getS3Client();
  if (s3 && process.env.S3_BUCKET) {
    await s3.send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET,
        Key: storageKey,
        Body: params.buffer,
        ContentType: finalMime,
        ContentDisposition: `attachment; filename="${sanitizedName}"`,
      })
    );
  } else {
    const dir = getStorageDir();
    const targetPath = path.resolve(/*turbopackIgnore: true*/ dir, storageKey);
    if (!targetPath.startsWith(dir + path.sep)) {
      throw new Error("Invalid storage path");
    }
    await fsp.writeFile(targetPath, params.buffer);
  }

  return {
    storageKey,
    originalFilename: sanitizedName,
    mimeType: finalMime,
    detectedExtension: finalExt,
    fileSizeBytes: params.buffer.byteLength,
    sha256Checksum,
  };
}

export async function createSignedDownloadUrl(params: {
  downloadId: string;
  storageKey: string;
  originalFilename: string;
  userId: string;
  ttlSeconds?: number;
}): Promise<{ url: string; expiresAt: Date }> {
  const ttl = params.ttlSeconds ?? 60;
  const expiresAt = new Date(Date.now() + ttl * 1000);

  const s3 = getS3Client();
  if (s3 && process.env.S3_BUCKET) {
    const command = new GetObjectCommand({
      Bucket: process.env.S3_BUCKET,
      Key: params.storageKey,
      ResponseContentDisposition: `attachment; filename="${sanitizeBasename(params.originalFilename)}"`,
    });
    const url = await getSignedUrl(s3, command, { expiresIn: ttl });
    return { url, expiresAt };
  }

  const payload = Buffer.from(
    JSON.stringify({
      downloadId: params.downloadId,
      storageKey: params.storageKey,
      userId: params.userId,
      filename: sanitizeBasename(params.originalFilename),
      exp: expiresAt.getTime(),
    }),
    "utf8"
  ).toString("base64url");

  const sig = hmacSha256Hex(payload, getSigningSecret());
  return {
    url: `/api/downloads/stream?token=${encodeURIComponent(`${payload}.${sig}`)}`,
    expiresAt,
  };
}

export function verifySignedLocalDownloadToken(token: string): {
  downloadId: string;
  storageKey: string;
  userId: string;
  filename: string;
} | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  const expectedSig = hmacSha256Hex(payloadB64, getSigningSecret());
  if (!timingSafeEqualHex(sig, expectedSig)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as {
      downloadId: string;
      storageKey: string;
      userId: string;
      filename: string;
      exp: number;
    };
    if (!decoded.exp || decoded.exp < Date.now()) return null;
    if (decoded.storageKey.includes("..") || decoded.storageKey.includes("/")) return null;
    return {
      downloadId: decoded.downloadId,
      storageKey: decoded.storageKey,
      userId: decoded.userId,
      filename: sanitizeBasename(decoded.filename),
    };
  } catch {
    return null;
  }
}

export async function readLocalPrivateFile(storageKey: string): Promise<Buffer | null> {
  if (storageKey.includes("..") || storageKey.includes("/") || storageKey.includes("\\")) {
    return null;
  }
  const dir = getStorageDir();
  const fullPath = path.resolve(/*turbopackIgnore: true*/ dir, storageKey);
  if (!fullPath.startsWith(dir + path.sep)) return null;
  try {
    return await fsp.readFile(fullPath);
  } catch {
    return null;
  }
}
