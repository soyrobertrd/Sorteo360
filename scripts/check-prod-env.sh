#!/usr/bin/env bash
# Falla si .env.prod conserva la clave de los usuarios demo del realm (ejemplo o de desarrollo).
# Uso: scripts/check-prod-env.sh [ruta/.env.prod]   (por defecto ./.env.prod)
set -euo pipefail
f="${1:-.env.prod}"
[ -f "$f" ] || { echo "No existe $f" >&2; exit 2; }
v="$(grep -E '^DEMO_USER_PASSWORD=' "$f" | tail -n1 | cut -d= -f2- | tr -d '"'"'" || true)"
ejemplo="$(grep -E '^DEMO_USER_PASSWORD=' "$(dirname "$0")/../.env.prod.example" | cut -d= -f2-)"
if [ -z "$v" ] || [ "$v" = "$ejemplo" ] || [ "$v" = "localdev-2026" ] || [ "$v" = "localdev" ]; then
  echo "DEMO_USER_PASSWORD sigue con el valor de ejemplo o de desarrollo en $f" >&2
  exit 1
fi
echo "OK: DEMO_USER_PASSWORD distinta del ejemplo (recordá borrar igual los usuarios demo, §6.1)"
