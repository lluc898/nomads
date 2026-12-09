#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TAG="nomads-test-migrator:issue54"
BUILDER="nomads-issue54-$$"
TEMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/nomads-issue54.XXXXXX")"
IMAGE_CREATED=0
BUILDER_CREATED=0

cleanup() {
  set +e
  if [[ "$IMAGE_CREATED" == 1 ]]; then
    docker image rm "$TAG" >/dev/null
  fi
  if [[ "$BUILDER_CREATED" == 1 ]]; then
    docker buildx rm "$BUILDER" >/dev/null
  fi
  rm -rf "$TEMP_DIR"
}
trap cleanup EXIT

if docker image inspect "$TAG" >/dev/null 2>&1; then
  echo "Refusing to overwrite pre-existing test image tag: $TAG" >&2
  exit 1
fi

docker buildx create --name "$BUILDER" --driver docker-container --use >/dev/null
BUILDER_CREATED=1

write_fake_env_files() {
  local context="$1"
  mkdir -p "$context/deploy" "$context/nested/deeper"
  printf '%s\n' 'FAKE_ONLY_DO_NOT_USE_ROOT' > "$context/.env"
  printf '%s\n' 'FAKE_ONLY_DO_NOT_USE_ROOT_LOCAL' > "$context/.env.local"
  printf '%s\n' 'FAKE_ONLY_DO_NOT_USE_DEPLOY' > "$context/deploy/.env"
  printf '%s\n' 'FAKE_ONLY_DO_NOT_USE_NESTED' > "$context/nested/deeper/.env.production"
  printf '%s\n' 'FAKE_ONLY_EXAMPLE' > "$context/.env.example"
  printf '%s\n' 'FAKE_ONLY_NESTED_EXAMPLE' > "$context/nested/.env.example"
  printf '%s\n' 'FAKE_ONLY_DEPLOY_EXAMPLE' > "$context/deploy/.env.example"
}

has_forbidden_env_file() {
  docker run --rm --entrypoint sh "$TAG" -c \
    'find /app -type f ! -name .env.example \( -name .env -o -name ".env.*" \) -print -quit | grep -q .' \
    >/dev/null 2>&1
}

build_fixture() {
  local context="$1"
  docker buildx build --builder "$BUILDER" --load --tag "$TAG" "$context" >/dev/null
  IMAGE_CREATED=1
}

remove_test_image() {
  if [[ "$IMAGE_CREATED" == 1 ]]; then
    docker image rm "$TAG" >/dev/null
    IMAGE_CREATED=0
  fi
}

old_context="$TEMP_DIR/old-fixture"
mkdir -p "$old_context"
cat > "$old_context/.dockerignore" <<'EOF'
.env
.env.local
.env.*.local
EOF
cat > "$old_context/Dockerfile" <<'EOF'
FROM alpine AS builder
WORKDIR /app
COPY . .
FROM alpine AS migrator
WORKDIR /app
COPY --from=builder /app /app
EOF
write_fake_env_files "$old_context"
build_fixture "$old_context"
if ! has_forbidden_env_file; then
  echo "Old ignore/Dockerfile fixture did not reproduce the env-file leak." >&2
  exit 1
fi
echo "BEFORE: old ignore/Dockerfile fixture leaked a forbidden env filename (expected failure reproduced)."
remove_test_image

fixed_fixture="$TEMP_DIR/fixed-fixture"
mkdir -p "$fixed_fixture"
cp "$ROOT/.dockerignore" "$fixed_fixture/.dockerignore"
cat > "$fixed_fixture/Dockerfile" <<'EOF'
FROM alpine AS builder
WORKDIR /app
COPY . .
FROM alpine AS migrator
WORKDIR /app
COPY --from=builder /app /app
EOF
write_fake_env_files "$fixed_fixture"
build_fixture "$fixed_fixture"
if has_forbidden_env_file; then
  echo "Updated .dockerignore fixture still contains a forbidden env filename." >&2
  exit 1
fi
if ! docker run --rm --entrypoint sh "$TAG" -c \
  'test -f /app/.env.example && test -f /app/nested/.env.example' >/dev/null 2>&1; then
  echo "Updated .dockerignore fixture did not preserve .env.example files." >&2
  exit 1
fi
echo "AFTER: updated .dockerignore fixture contains no forbidden env files and preserves examples."
remove_test_image

mobile_fixture="$TEMP_DIR/mobile-fixture"
mkdir -p "$mobile_fixture"
cp "$ROOT/apps/mobile/Dockerfile.dev.dockerignore" "$mobile_fixture/.dockerignore"
cat > "$mobile_fixture/Dockerfile" <<'EOF'
FROM alpine AS builder
WORKDIR /app
COPY . .
FROM alpine AS migrator
WORKDIR /app
COPY --from=builder /app /app
EOF
write_fake_env_files "$mobile_fixture"
build_fixture "$mobile_fixture"
if has_forbidden_env_file; then
  echo "Mobile Dockerfile-specific ignore fixture still contains a forbidden env filename." >&2
  exit 1
fi
if ! docker run --rm --entrypoint sh "$TAG" -c \
  'test -f /app/.env.example && test -f /app/nested/.env.example' >/dev/null 2>&1; then
  echo "Mobile Dockerfile-specific ignore fixture did not preserve .env.example files." >&2
  exit 1
fi
echo "MOBILE: Dockerfile-specific ignore contains no forbidden env files and preserves examples."
remove_test_image

repo_context="$TEMP_DIR/repo-context"
mkdir -p "$repo_context"
while IFS= read -r -d '' path; do
  case "/$path" in
    */.env|*/.env.*) continue ;;
  esac
  mkdir -p "$repo_context/$(dirname "$path")"
  cp -p "$ROOT/$path" "$repo_context/$path"
done < <(git -C "$ROOT" ls-files -z)
write_fake_env_files "$repo_context"

docker buildx build --builder "$BUILDER" --load --tag "$TAG" \
  --file "$repo_context/apps/web/Dockerfile" --target migrator "$repo_context" >/dev/null
IMAGE_CREATED=1
if has_forbidden_env_file; then
  echo "Built migrator image contains a forbidden env filename." >&2
  exit 1
fi
echo "MIGRATOR: isolated build contains no forbidden env files."
