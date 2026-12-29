#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${1:-./backups}"
mkdir -p "${BACKUP_DIR}"
STAMP="$(date -u +%Y%m%d_%H%M%S)"
OUT_FILE="${BACKUP_DIR}/vaultora_pg_${STAMP}.sql.gz"

docker exec vaultora-postgres pg_dump -U vaultora -d vaultora_marketplace --no-owner --no-acl | gzip > "${OUT_FILE}"
echo "Backup created: ${OUT_FILE}"
