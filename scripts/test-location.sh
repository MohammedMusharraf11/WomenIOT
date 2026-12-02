#!/usr/bin/env bash
set -euo pipefail

: "${BASE_URL:?Set BASE_URL (e.g. http://localhost:3000)}"
: "${DEVICE_SECRET:?Set DEVICE_SECRET}"

echo "==> 1. Location with a GPS fix"
curl -i -X POST "$BASE_URL/api/location" \
  -H "X-Device-Secret: $DEVICE_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"alertId":"test-alert-0001","fix":true,"lat":12.9716,"lng":77.5946,"satellites":7,"fixAgeSec":3}'
echo

echo "==> 2. Location without a GPS fix"
curl -i -X POST "$BASE_URL/api/location" \
  -H "X-Device-Secret: $DEVICE_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"alertId":"test-alert-0001","fix":false}'
echo
