#!/usr/bin/env bash
set -euo pipefail

: "${BASE_URL:?Set BASE_URL (e.g. http://localhost:3000)}"
: "${DEVICE_SECRET:?Set DEVICE_SECRET}"

echo "==> 1. Alert with 3 JPEG photos (requires sample1.jpg, sample2.jpg, sample3.jpg)"
if [[ -f sample1.jpg && -f sample2.jpg && -f sample3.jpg ]]; then
  curl -i -X POST "$BASE_URL/api/alert" \
    -H "X-Device-Secret: $DEVICE_SECRET" \
    -F "alertId=test-alert-0001" \
    -F "photo1=@sample1.jpg;type=image/jpeg" \
    -F "photo2=@sample2.jpg;type=image/jpeg" \
    -F "photo3=@sample3.jpg;type=image/jpeg"
  echo
else
  echo "Skipping 3-photo test: sample1.jpg, sample2.jpg, sample3.jpg not found in current directory."
fi

echo "==> 2. Alert with zero photos (must still send an email)"
curl -i -X POST "$BASE_URL/api/alert" \
  -H "X-Device-Secret: $DEVICE_SECRET" \
  -F "alertId=test-alert-0002"
echo

echo "==> 3. Alert without secret (must return 401)"
curl -i -X POST "$BASE_URL/api/alert" \
  -F "alertId=test-alert-0003"
echo
