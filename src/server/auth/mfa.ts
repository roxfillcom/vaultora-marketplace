import * as OTPAuth from "otpauth";
import QRCode from "qrcode";
import { generateOpaqueToken, sha256Hex } from "@/server/auth/crypto";

export async function generateMfaEnrollment(email: string) {
  const secret = new OTPAuth.Secret({ size: 20 });
  const totp = new OTPAuth.TOTP({
    issuer: "Vaultora",
    label: email,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret,
  });

  const otpauthUri = totp.toString();
  const qrDataUrl = await QRCode.toDataURL(otpauthUri, {
    width: 220,
    margin: 2,
    color: { dark: "#070B14", light: "#FFFFFF" },
  });

  const recoveryCodes: string[] = [];
  for (let i = 0; i < 8; i++) {
    recoveryCodes.push(generateOpaqueToken(6).toUpperCase().slice(0, 10));
  }
  const recoveryHashes = recoveryCodes.map((c) => sha256Hex(c));

  return {
    secretBase32: secret.base32,
    otpauthUri,
    qrDataUrl,
    recoveryCodes,
    recoveryHashes,
  };
}

export function verifyTotpCode(secretBase32: string, code: string): boolean {
  const normalized = code.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(normalized)) return false;

  const totp = new OTPAuth.TOTP({
    issuer: "Vaultora",
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secretBase32),
  });

  const delta = totp.validate({ token: normalized, window: 1 });
  return delta !== null;
}
