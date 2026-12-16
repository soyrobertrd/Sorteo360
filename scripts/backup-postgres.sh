#!/usr/bin/env bash
# ============================================================================
# Copia de seguridad comprimida de PostgreSQL (todas las bases de Sorteo360).
#
# Uso:
#   ./scripts/backup-postgres.sh [carpeta-destino] [dias-retencion]
# Ejemplo cron diario a las 03:00 AM:
#   0 3 * * * /ruta/al/repo/scripts/backup-postgres.sh /var/backups/sorteo360 14
#
# Requiere el stack de producción arriba (docker-compose.prod.yml) y `.env.prod`
# o variables POSTGRES_USER / COMPOSE_FILE exportadas.
# ============================================================================
set -euo pipefail
umask 077

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.prod.yml}"
ENV_FILE="${ENV_FILE:-.env.prod}"
BACKUP_DIR="${1:-./backups/postgres}"
RETENTION_DAYS="${2:-14}"

if [[ -f "$ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
fi

PG_USER="${POSTGRES_USER:-sorteo360}"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

OUT_FILE="${BACKUP_DIR}/sorteo360-pg-${TIMESTAMP}.sql.gz"

echo "Generando respaldo en ${OUT_FILE}..."
docker compose -f "$COMPOSE_FILE" exec -T postgres \
  pg_dumpall -U "$PG_USER" --clean --if-exists | gzip -9 > "$OUT_FILE"

if [[ ! -s "$OUT_FILE" ]]; then
  echo "Error: el respaldo quedó vacío (${OUT_FILE})." >&2
  rm -f "$OUT_FILE"
  exit 1
fi

echo "Eliminando respaldos con más de ${RETENTION_DAYS} días..."
find "$BACKUP_DIR" -name 'sorteo360-pg-*.sql.gz' -type f -mtime +"$RETENTION_DAYS" -delete

# Respaldo opcional de volúmenes de archivos y llaves DataProtection si existen en el host Docker.
BACKUP_VOLUMES="${BACKUP_VOLUMES:-true}"
if [[ "$BACKUP_VOLUMES" == "true" ]]; then
  for vol in events-files events-dataprotection; do
    VOL_FULL="$(docker volume ls --format '{{.Name}}' | grep -E "(^|_)${vol}$" | head -n 1 || true)"
    if [[ -n "$VOL_FULL" ]]; then
      VOL_OUT="${BACKUP_DIR}/sorteo360-${vol}-${TIMESTAMP}.tar.gz"
      echo "Respaldando volumen ${VOL_FULL} en ${VOL_OUT}..."
      docker run --rm -v "${VOL_FULL}:/data:ro" -v "${BACKUP_DIR}:/backup" alpine \
        tar -czf "/backup/$(basename "$VOL_OUT")" -C /data .
      find "$BACKUP_DIR" -name "sorteo360-${vol}-*.tar.gz" -type f -mtime +"$RETENTION_DAYS" -delete
    fi
  done
fi

echo "Respaldo completado: ${OUT_FILE}"

