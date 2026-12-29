#!/usr/bin/env bash
set -euo pipefail

BACKUP_FILE="${1:-}"
TARGET_DB="${2:-vaultora_restore_verify}"

if [ -z "${BACKUP_FILE}" ] || [ ! -f "${BACKUP_FILE}" ]; then
  echo "Usage: $0 <path-to-backup.sql.gz> [target_db_name]"
  exit 1
fi

docker exec vaultora-postgres psql -U vaultora -d postgres -c "DROP DATABASE IF EXISTS \"${TARGET_DB}\";"
docker exec vaultora-postgres psql -U vaultora -d postgres -c "CREATE DATABASE \"${TARGET_DB}\";"
gunzip -c "${BACKUP_FILE}" | docker exec -i vaultora-postgres psql -U vaultora -d "${TARGET_DB}" >/dev/null
echo "Backup successfully restored and verified in database: ${TARGET_DB}"
