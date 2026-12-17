#!/usr/bin/env bash
set -euo pipefail

engine=${CONTAINER_ENGINE:-docker}
network="phddz-preview-$$"
admin=http://127.0.0.1:4183
student=http://127.0.0.1:4332

cleanup() {
  for service in student admin api db; do
    "$engine" rm -fv "$network-$service" >/dev/null 2>&1 || true
  done
  "$engine" network rm "$network" >/dev/null
}

for service in api admin student; do
  "$engine" build -q -f "Dockerfile.$service" -t "localhost/phddz-pdf-$service" .
done

"$engine" network create "$network"
trap cleanup EXIT
"$engine" run -d --network "$network" --name "$network-db" --network-alias db \
  -e POSTGRES_PASSWORD=pdf-ci docker.io/library/postgres:17-alpine
"$engine" exec "$network-db" timeout 30 sh -c \
  'until pg_isready -q -h 127.0.0.1 -U postgres; do sleep 1; done'
"$engine" run -d --network "$network" --name "$network-api" --network-alias api \
  -e AUTO_MIGRATE=true -e DATABASE_URL=postgresql://postgres:pdf-ci@db:5432/postgres -e STORAGE_ROOT=/app/storage \
  -e BETTER_AUTH_URL="$admin" -e ALLOWED_ORIGINS="$admin,$student" \
  -e BETTER_AUTH_SECRET="isolated_preview_test_only_secret_for_ci" localhost/phddz-pdf-api
"$engine" run -d --network "$network" --name "$network-admin" \
  -p 127.0.0.1:4183:8080 localhost/phddz-pdf-admin
"$engine" run -d --network "$network" --name "$network-student" \
  -p 127.0.0.1:4332:4321 -e API_INTERNAL_URL=http://api:4000 -e PUBLIC_SITE_URL="$student" \
  localhost/phddz-pdf-student

for url in "$admin/api/health" "$student/robots.txt"; do
  if ! curl --silent --fail --retry 12 --retry-delay 1 --retry-all-errors --max-time 5 "$url" >/dev/null; then
    for service in api admin student; do "$engine" logs "$network-$service"; done
    exit 1
  fi
done
"$engine" exec "$network-admin" nginx -t
PDF_PRODUCTION=1 pnpm test:pdf --project=chromium --output=test-results/production
