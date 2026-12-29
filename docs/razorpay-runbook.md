# Razorpay Test Mode & Webhook Runbook

## 1. Environment Variables
Set in `.env` (server-side only, never exposed to client bundles except `RAZORPAY_KEY_ID`):
- `RAZORPAY_KEY_ID=rzp_test_...`
- `RAZORPAY_KEY_SECRET=...`
- `RAZORPAY_WEBHOOK_SECRET=...`

## 2. Webhook Endpoint
Configure Razorpay Dashboard -> Webhooks to POST to:
`https://<your-domain>/api/webhooks/razorpay`

Subscribe to events:
- `payment.authorized`
- `payment.captured`
- `payment.failed`
- `order.paid`
- `refund.created`
- `refund.processed`
- `refund.failed`

## 3. Verification & Idempotency Guarantees
- Every webhook verifies `X-Razorpay-Signature` against the **raw request body** via HMAC-SHA256 (`crypto.timingSafeEqual`).
- Events are persisted in `PaymentWebhookEvent` keyed by unique `eventId` so duplicate retries do not duplicate entitlements or `LedgerEntry` rows.
- Checkout callbacks verify `razorpay_order_id + "|" + razorpay_payment_id` and re-fetch authoritative payment state from Razorpay's server API before fulfillment.
