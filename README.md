# Safety Alert Relay

**Safety Alert Relay** is a lightweight, stateless Next.js backend deployed on Vercel for an ESP32-CAM wearable safety device. When triggered, the device uploads up to 3 JPEG photos to `/api/alert` and later posts its GPS coordinates (or a no-fix status) to `/api/location`. The server authenticates requests using a shared secret in constant time and relays high-priority emails via Gmail SMTP to 1–3 emergency contacts. No photos, coordinates, or user data are stored.

## 1. Gmail Setup

1. Create a dedicated Gmail account (recommended) or choose the Gmail account that will send alerts.
2. Enable **2-Step Verification** on the Google Account.
3. Go to Google Account **Security -> App passwords**, create a new App Password (for "Mail"), and copy the 16-character password.
4. Put that 16-character password into `GMAIL_APP_PASSWORD` (spaces are accepted and stripped automatically).

## 2. Local Setup & Run

1. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Fill in `DEVICE_SECRET` (at least 24 characters), `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `CONTACT_EMAILS` (1–3 comma-separated emails), and optionally `WEARER_NAME`.
3. Install dependencies and start the dev server:
   ```bash
   npm install
   npm run dev
   ```

## 3. Manual Test Commands

Set `BASE_URL` and `DEVICE_SECRET` in your shell, or run `scripts/test-alert.sh` and `scripts/test-location.sh`:

```bash
export BASE_URL="http://localhost:3000"
export DEVICE_SECRET="your-24-plus-character-secret"
```

### Alert with 3 photos
```bash
curl -i -X POST "$BASE_URL/api/alert" \
  -H "X-Device-Secret: $DEVICE_SECRET" \
  -F "alertId=test-alert-0001" \
  -F "photo1=@sample1.jpg;type=image/jpeg" \
  -F "photo2=@sample2.jpg;type=image/jpeg" \
  -F "photo3=@sample3.jpg;type=image/jpeg"
```
**Expected email:** High-importance email with subject `SOS ALERT [test-alert-0001]`, headline `SOS: <WEARER_NAME> pressed the safety device`, IST timestamp, `Photos attached: 3`, and `photo-1.jpg`, `photo-2.jpg`, `photo-3.jpg` attached.

### Alert with zero photos
```bash
curl -i -X POST "$BASE_URL/api/alert" \
  -H "X-Device-Secret: $DEVICE_SECRET" \
  -F "alertId=test-alert-0002"
```
**Expected email:** High-importance email with subject `SOS ALERT [test-alert-0002]` stating `No photos were captured.`

### Location with a GPS fix
```bash
curl -i -X POST "$BASE_URL/api/location" \
  -H "X-Device-Secret: $DEVICE_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"alertId":"test-alert-0001","fix":true,"lat":12.9716,"lng":77.5946,"satellites":7,"fixAgeSec":3}'
```
**Expected email:** Follow-up email in the same Gmail thread (`SOS ALERT [test-alert-0001]`) containing the coordinates, a working Google Maps link, satellite count, and fix age.

### Location without a GPS fix
```bash
curl -i -X POST "$BASE_URL/api/location" \
  -H "X-Device-Secret: $DEVICE_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"alertId":"test-alert-0001","fix":false}'
```
**Expected email:** Follow-up email in the same Gmail thread (`SOS ALERT [test-alert-0001]`) stating that location was unavailable and contacts should try to call the wearer.

### Missing secret (401)
```bash
curl -i -X POST "$BASE_URL/api/alert" -F "alertId=test-alert-0003"
```
**Expected response:** `401 Unauthorized` with `{"ok":false,"error":"unauthorized"}` and no email sent.

## 4. Vercel Deployment

1. Push this repository to GitHub.
2. Import the project in Vercel.
3. Add all environment variables (`DEVICE_SECRET`, `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `CONTACT_EMAILS`, and optionally `WEARER_NAME`) under **Project Settings -> Environment Variables** for **Production** (and Preview if desired).
4. **Check Vercel Plan Limits:** Both `/api/alert` and `/api/location` set `maxDuration = 30` (seconds). Confirm your Vercel plan supports a 30-second serverless function duration (Hobby plans may have lower defaults/limits depending on current Vercel settings).
5. **Confirm Public Reachability:** Ensure the production URL the ESP32-CAM device calls is reachable **without a Vercel login** (check **Deployment Protection** settings in Vercel and use the **production domain**, not a protected preview URL).
6. Run the `curl` tests above against your production `BASE_URL` to verify live delivery.

## 5. API Contract (for Firmware Developers)

All `POST` endpoints require the `X-Device-Secret` header. All responses are JSON. No cookies, redirects, or CORS headers are used.

### `GET /api/health`
- **Auth:** None.
- **Response:** `200 {"ok": true, "time": "<ISO timestamp>"}`

### `POST /api/alert`
- **Headers:** `X-Device-Secret: <secret>`, `Content-Type: multipart/form-data`
- **Form fields:**
  - `alertId` (text, required): 8–64 characters matching `^[A-Za-z0-9_-]{8,64}$`
  - `photo1`, `photo2`, `photo3` (file, optional): JPEG images (`FF D8 FF` signature, max 300 KB each)
  - `photos` (file, optional, repeatable): alternative field name for JPEG images
  - Total photos: 0 to 3. Total request body `Content-Length` max 2 MB.
- **Responses:**
  - `200 {"ok": true, "alertId": "...", "photos": <count>}`
  - `400 {"ok": false, "error": "..."}` (invalid form data, `alertId`, non-JPEG, or >3 photos)
  - `401 {"ok": false, "error": "unauthorized"}`
  - `413 {"ok": false, "error": "payload_too_large" | "photo_too_large"}`
  - `502 {"ok": false, "error": "email_failed"}` (device should retry on any non-2xx)

### `POST /api/location`
- **Headers:** `X-Device-Secret: <secret>`, `Content-Type: application/json`
- **JSON body:**
  - `alertId` (string, required): 8–64 characters matching `^[A-Za-z0-9_-]{8,64}$`
  - `fix` (boolean, required)
  - When `fix` is `true`: `lat` (-90 to 90), `lng` (-180 to 180), optional `satellites` (int 0–50), optional `fixAgeSec` (number >= 0).
  - When `fix` is `false`: no coordinates needed.
- **Responses:**
  - `200 {"ok": true, "alertId": "..."}`
  - `400 {"ok": false, "error": "..."}`
  - `401 {"ok": false, "error": "unauthorized"}`
  - `502 {"ok": false, "error": "email_failed"}`
