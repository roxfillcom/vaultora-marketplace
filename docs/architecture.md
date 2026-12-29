# Vaultora Architecture Overview

## Stack
- **Framework:** Next.js 16 (App Router, React 19, TypeScript, Tailwind CSS v4)
- **Database & ORM:** PostgreSQL 16 (Docker `vaultora-postgres`) + Prisma ORM (`prisma/schema.prisma`)
- **Private Storage:** Local Private Vault (`.private-storage/` outside `public/` with HMAC-signed 60-second URLs and `file-type` magic-byte inspection) or S3-compatible bucket (`STORAGE_DRIVER=s3`)
- **Payments:** Exclusive Razorpay Checkout (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`)
- **Security:** Argon2id passwords, SHA-256 hashed DB sessions, TOTP MFA + recovery codes, mandatory admin MFA + step-up re-authentication, CSRF origin validation, sliding-window rate limits, append-only ledger & admin audit logs.

## Unified Multi-Role Model
- Single `User.id` holds `BUYER` (default), `SELLER`, `AFFILIATE`, `ADMIN`, `SUPER_ADMIN` in `UserRole`.
- Buyer-to-Seller conversion via `/seller/onboarding` retains all prior purchases and downloads.
- Privileged roles are granted solely via `npm run admin:grant -- --email=<email> --role=SUPER_ADMIN` or existing Super Admin TOTP-verified Control Center workflow.
