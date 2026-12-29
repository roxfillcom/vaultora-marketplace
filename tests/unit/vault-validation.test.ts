import { describe, expect, it } from "vitest";
import {
  createSignedDownloadUrl,
  validateAndStorePrivateFile,
  verifySignedLocalDownloadToken,
} from "@/server/storage/vault";

describe("Private Digital Storage & Magic-Byte Validation", () => {
  it("blocks dangerous executable uploads even if renamed", async () => {
    const fakeExe = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]); // MZ PE header
    await expect(
      validateAndStorePrivateFile({
        buffer: fakeExe,
        originalFilename: "innocent.pdf",
      })
    ).rejects.toThrow();

    await expect(
      validateAndStorePrivateFile({
        buffer: Buffer.from("echo hacked"),
        originalFilename: "script.sh",
      })
    ).rejects.toThrow();
  });

  it("stores valid UTF-8 text and PDF files outside public/ with checksums", async () => {
    const pdfMagic = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n");
    const stored = await validateAndStorePrivateFile({
      buffer: pdfMagic,
      originalFilename: "../../traversal/handbook.pdf",
    });

    expect(stored.detectedExtension).toBe("pdf");
    expect(stored.storageKey).not.toContain("..");
    expect(stored.storageKey).not.toContain("/");
    expect(stored.sha256Checksum).toHaveLength(64);
  });

  it("issues and verifies short-lived HMAC-signed download tokens", async () => {
    process.env.STORAGE_SIGNING_SECRET = "0123456789abcdef0123456789abcdef";
    const { url } = await createSignedDownloadUrl({
      downloadId: "dl_123",
      storageKey: "file_abc.pdf",
      originalFilename: "guide.pdf",
      userId: "user_999",
      ttlSeconds: 60,
    });
    const token = new URL(`http://localhost${url}`).searchParams.get("token")!;
    const verified = verifySignedLocalDownloadToken(token);
    expect(verified).toEqual({
      downloadId: "dl_123",
      storageKey: "file_abc.pdf",
      userId: "user_999",
      filename: "guide.pdf",
    });

    // Tampered token fails
    const tampered = `${token.slice(0, -4)}ffff`;
    expect(verifySignedLocalDownloadToken(tampered)).toBeNull();
  });
});
