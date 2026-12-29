import { describe, expect, it } from "vitest";
import { hmacSha256Hex } from "@/server/auth/crypto";
import {
  verifyRazorpayCheckoutSignature,
  verifyRazorpayWebhookSignature,
} from "@/server/razorpay/client";

describe("Razorpay Checkout & Webhook Security", () => {
  it("verifies Razorpay payment signature server-side", () => {
    const secret = "rzp_test_secret_example_123456";
    const orderId = "order_QTest123";
    const paymentId = "pay_QTest456";
    const validSig = hmacSha256Hex(`${orderId}|${paymentId}`, secret);

    expect(
      verifyRazorpayCheckoutSignature({
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: validSig,
        secretOverride: secret,
      })
    ).toBe(true);

    expect(
      verifyRazorpayCheckoutSignature({
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: "0".repeat(64),
        secretOverride: secret,
      })
    ).toBe(false);
  });

  it("verifies raw-body Razorpay webhook signature", () => {
    const webhookSecret = "whsec_test_999888";
    const rawBody = JSON.stringify({
      event: "payment.captured",
      payload: { payment: { entity: { id: "pay_1", order_id: "order_1" } } },
    });
    const validSig = hmacSha256Hex(rawBody, webhookSecret);

    expect(
      verifyRazorpayWebhookSignature({
        rawBody,
        signatureHeader: validSig,
        secretOverride: webhookSecret,
      })
    ).toBe(true);

    // Tampered body must fail
    expect(
      verifyRazorpayWebhookSignature({
        rawBody: rawBody.replace("pay_1", "pay_2"),
        signatureHeader: validSig,
        secretOverride: webhookSecret,
      })
    ).toBe(false);
  });
});
