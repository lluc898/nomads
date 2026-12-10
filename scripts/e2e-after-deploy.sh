#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ "${E2E_AFTER_DEPLOY:-1}" == "0" ]]; then
  echo "E2E posteriores al despliegue omitidos (E2E_AFTER_DEPLOY=0)."
  exit 0
fi

if ! command -v node >/dev/null 2>&1; then
  echo "No se pueden ejecutar los E2E: no se encontró node en PATH." >&2
  exit 1
fi

if ! command -v pnpm >/dev/null 2>&1; then
  echo "No se pueden ejecutar los E2E: no se encontró pnpm en PATH." >&2
  exit 1
fi

if ! command -v timeout >/dev/null 2>&1; then
  echo "No se pueden ejecutar los E2E: no se encontró timeout en PATH." >&2
  exit 1
fi

cd "$ROOT"
export E2E_BASE_URL="${E2E_BASE_URL:-http://127.0.0.1:3010}"

if ! pnpm --filter @viajeroshub/e2e exec playwright --version >/dev/null 2>&1; then
  echo "Faltan dependencias E2E; instalando solo @viajeroshub/e2e y sus dependencias..."
  timeout --kill-after=30s 10m pnpm install --frozen-lockfile --filter @viajeroshub/e2e...
fi

if ! timeout --kill-after=30s 10m pnpm e2e:install; then
  echo "La web se desplegó, pero no se pudo preparar Chromium para los E2E." >&2
  exit 1
fi

if ! timeout --kill-after=30s 5m pnpm e2e; then
  echo "La web se desplegó, pero los E2E fallan." >&2
  exit 1
fi

echo "E2E posteriores al despliegue: correctos."
