import Razorpay from "razorpay";
import { hmacSha256Hex, timingSafeEqualHex } from "@/server/auth/crypto";

export function isRazorpayConfigured(): boolean {
  return Boolean(
    process.env.RAZORPAY_KEY_ID?.trim() && process.env.RAZORPAY_KEY_SECRET?.trim()
  );
}

export function getRazorpayPublicKeyId(): string | null {
  return process.env.RAZORPAY_KEY_ID?.trim() || null;
}

export function getRazorpayClient(): Razorpay {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) {
    throw new Error(
      "Razorpay Test/Live credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured"
    );
  }
  return new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
}

export function verifyRazorpayCheckoutSignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  secretOverride?: string;
}): boolean {
  const secret = params.secretOverride ?? process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!secret) return false;
  const expected = hmacSha256Hex(
    `${params.razorpayOrderId}|${params.razorpayPaymentId}`,
    secret
  );
  return timingSafeEqualHex(params.razorpaySignature, expected);
}

export function verifyRazorpayWebhookSignature(params: {
  rawBody: string;
  signatureHeader: string | null;
  secretOverride?: string;
}): boolean {
  const secret = params.secretOverride ?? process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!secret || !params.signatureHeader) return false;
  const expected = hmacSha256Hex(params.rawBody, secret);
  return timingSafeEqualHex(params.signatureHeader, expected);
}
