# Backup, Restoration & Disaster Recovery Runbook

## 1. Automated PostgreSQL Backup
Run `bash scripts/backup-db.sh ./backups` (or schedule via cron/systemd timer) to emit a gzipped logical snapshot via `pg_dump`.

- Backups include all tables, enums, constraints, and append-only `LedgerEntry` / `AdminAuditLog` records.
- Also back up `.private-storage/` (or S3 bucket versioning + cross-region replication in production) alongside the database snapshot.

## 2. Restoration & Verification Drill
To verify recoverability without overwriting the live primary database:
```bash
bash scripts/restore-db.sh ./backups/vaultora_pg_<TIMESTAMP>.sql.gz vaultora_restore_verify
```
Confirm row counts on critical tables (`User`, `Order`, `LedgerAccount`, `LedgerEntry`, `ProductFile`) before promoting a restored instance.

## 3. Production Security Checklist
1. Store `SESSION_SECRET`, `MFA_ENCRYPTION_KEY`, `STORAGE_SIGNING_SECRET`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` in a secrets manager—never commit `.env`.
2. Promote initial Super Admin exclusively via `npm run admin:grant -- --email=... --role=SUPER_ADMIN`, then immediately enroll TOTP MFA in `/account/settings`.
3. Enable HTTPS termination, database TLS (`sslmode=require`), and automated daily off-host encrypted backups before entering Razorpay Live Mode.
