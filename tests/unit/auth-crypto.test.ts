import { describe, expect, it } from "vitest";
import {
  decryptSensitive,
  encryptSensitive,
  hashPassword,
  hmacSha256Hex,
  sha256Hex,
  timingSafeEqualHex,
  verifyPassword,
} from "@/server/auth/crypto";
import { generateMfaEnrollment, verifyTotpCode } from "@/server/auth/mfa";
import * as OTPAuth from "otpauth";

describe("Auth Crypto & MFA Foundation", () => {
  it("hashes and verifies passwords with Argon2id", async () => {
    const hash = await hashPassword("VaultoraTest#2026");
    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword(hash, "VaultoraTest#2026")).toBe(true);
    expect(await verifyPassword(hash, "WrongPass123")).toBe(false);
  });

  it("encrypts and decrypts MFA secrets via AES-256-GCM", () => {
    process.env.MFA_ENCRYPTION_KEY = "0123456789abcdef0123456789abcdef";
    const secret = "JBSWY3DPEHPK3PXP";
    const cipher = encryptSensitive(secret);
    expect(cipher).not.toContain(secret);
    expect(decryptSensitive(cipher)).toBe(secret);
  });

  it("generates and validates TOTP codes", async () => {
    const enrollment = await generateMfaEnrollment("buyer@vaultora.local");
    expect(enrollment.recoveryCodes).toHaveLength(8);
    expect(enrollment.qrDataUrl.startsWith("data:image/png;base64,")).toBe(true);

    const totp = new OTPAuth.TOTP({
      issuer: "Vaultora",
      algorithm: "SHA1",
      digits: 6,
      period: 30,
      secret: OTPAuth.Secret.fromBase32(enrollment.secretBase32),
    });
    const token = totp.generate();
    expect(verifyTotpCode(enrollment.secretBase32, token)).toBe(true);
    expect(verifyTotpCode(enrollment.secretBase32, "000000")).toBe(false);
  });

  it("performs timing-safe HMAC-SHA256 verification", () => {
    const sig = hmacSha256Hex("order_123|pay_456", "test_secret_key");
    expect(timingSafeEqualHex(sig, sig)).toBe(true);
    expect(timingSafeEqualHex(sig, sha256Hex("other"))).toBe(false);
  });
});
