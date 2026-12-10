#!/usr/bin/env bash
# Despliega ViajerosHub en este servidor con Docker Compose.
#
# Uso: scripts/deploy.sh [web|mobile|all]   (por defecto: all)
#
# - web:    reconstruye la imagen, aplica migraciones (servicio `migrate`) y
#           reinicia `viajeroshub-web` (https://viajes.llucbosch.com).
# - mobile: reconstruye y reinicia Metro + túnel Expo (`mobile-dev`).
#           Expo Go: https://viajes.llucbosch.com/expo
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMPOSE=(docker compose -f "$ROOT/deploy/compose.yml" --env-file "$ROOT/deploy/.env")
TARGET="${1:-all}"
SITE="https://viajes.llucbosch.com"
# Este servidor no alcanza su propia IP pública (sin NAT loopback), así que la
# verificación pasa por el Nginx Proxy Manager local con el certificado real.
CURL=(curl --resolve "viajes.llucbosch.com:443:127.0.0.1" -m 20)

if [[ ! -f "$ROOT/deploy/.env" ]]; then
  echo "Falta deploy/.env (copia deploy/.env.example y rellénalo)." >&2
  exit 1
fi

wait_healthy() {
  local container="$1" tries=40 status
  echo "Esperando a que $container esté healthy..."
  for ((i = 0; i < tries; i++)); do
    status="$(docker inspect -f '{{.State.Health.Status}}' "$container" 2>/dev/null || echo missing)"
    if [[ "$status" == "healthy" ]]; then
      echo "$container: healthy"
      return 0
    fi
    sleep 5
  done
  echo "$container no llegó a healthy (estado: $status)." >&2
  docker logs --tail 50 "$container" >&2 || true
  return 1
}

deploy_web() {
  "${COMPOSE[@]}" build migrate web
  "${COMPOSE[@]}" up -d web
  wait_healthy viajeroshub-web
  "${CURL[@]}" -fsS -o /dev/null -w "Web: HTTP %{http_code}\n" "$SITE/"
}

deploy_mobile() {
  "${COMPOSE[@]}" --profile mobile up -d --build mobile-dev
  wait_healthy viajeroshub-mobile-dev
  "${CURL[@]}" -sS -o /dev/null -w "Expo: HTTP %{http_code} -> %{redirect_url}\n" "$SITE/expo"
}

case "$TARGET" in
  web) deploy_web; "$ROOT/scripts/e2e-after-deploy.sh" ;;
  mobile) deploy_mobile ;;
  all) deploy_web; deploy_mobile; "$ROOT/scripts/e2e-after-deploy.sh" ;;
  *)
    echo "Uso: $0 [web|mobile|all]" >&2
    exit 1
    ;;
esac
