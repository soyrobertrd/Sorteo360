#!/usr/bin/env bash
# Aplica al Keycloak de producción ya en marcha lo que el realm JSON solo trae en el primer import
# (ADR-0016). Se puede correr más de una vez: cada paso deja el mismo resultado.
#
#   1. Roles nuevos `users:manage` (panel de Usuarios) y `events:delete` (borrar eventos y sorteos),
#      dentro de `central_admin` y `account_admin`.
#   2. `account_admin` sin los roles de convocatorias y check-in (auditoría 2026-11, pendiente 1:
#      convocatorias-service no separa cuentas).
#   3. La cuenta de servicio de events-service con `manage-users` (crear y desactivar usuarios).
#   4. El cliente `sorteo360-app` sin `localhost` y con PKCE S256 obligatorio.
#
# Uso, en el servidor, desde la raíz del repo:
#   bash scripts/keycloak-endurecer.sh            # lee .env.prod
#   ENV_FILE=.env bash scripts/keycloak-endurecer.sh
set -euo pipefail
# Git Bash en Windows reescribe las rutas de `docker exec`; en Linux no hace nada.
export MSYS_NO_PATHCONV=1

ENV_FILE="${ENV_FILE:-.env.prod}"
COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.prod.yml}"
REALM="sorteo360"

[[ -f "$ENV_FILE" ]] || { echo "No encuentro $ENV_FILE" >&2; exit 1; }
# shellcheck disable=SC1090
set -a; source "$ENV_FILE"; set +a
: "${APP_DOMAIN:?Falta APP_DOMAIN en $ENV_FILE}"
: "${KEYCLOAK_ADMIN_PASSWORD:?Falta KEYCLOAK_ADMIN_PASSWORD en $ENV_FILE}"

kc() {
  docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" exec -T keycloak /opt/keycloak/bin/kcadm.sh "$@"
}

echo "-> sesión de administración"
kc config credentials --server http://localhost:8080 --realm master \
  --user "${KEYCLOAK_ADMIN_USER:-admin}" --password "$KEYCLOAK_ADMIN_PASSWORD" >/dev/null

echo "-> roles users:manage y events:delete"
kc create roles -r "$REALM" -s name=users:manage \
  -s 'description=Administrar los usuarios de la propia cuenta' 2>/dev/null || true
kc create roles -r "$REALM" -s name=events:delete \
  -s 'description=Borrar eventos y sorteos en cualquier estado (soft-delete)' 2>/dev/null || true
for composite in central_admin account_admin; do
  kc add-roles -r "$REALM" --rname "$composite" --rolename users:manage --rolename events:delete
done

echo "-> account_admin sin convocatorias ni check-in"
for role in campaigns:write campaigns:launch convocatorias:read check-in:write check-in:read; do
  kc remove-roles -r "$REALM" --rname account_admin --rolename "$role" 2>/dev/null || true
done

echo "-> manage-users para la cuenta de servicio de events-service"
kc add-roles -r "$REALM" --uusername service-account-events-service \
  --cclientid realm-management --rolename manage-users

echo "-> sorteo360-app: solo https://$APP_DOMAIN y PKCE S256"
client_id="$(kc get clients -r "$REALM" -q clientId=sorteo360-app --fields id --format csv --noquotes | tr -d '\r')"
[[ -n "$client_id" ]] || { echo "No encuentro el cliente sorteo360-app" >&2; exit 1; }
kc update "clients/$client_id" -r "$REALM" \
  -s "redirectUris=[\"https://$APP_DOMAIN/*\"]" \
  -s "webOrigins=[\"https://$APP_DOMAIN\"]" \
  -s 'attributes."pkce.code.challenge.method"=S256' \
  -s "attributes.\"post.logout.redirect.uris\"=https://$APP_DOMAIN/*"

echo "Listo. Los usuarios toman los roles nuevos al volver a iniciar sesión."
