import { NextResponse } from "next/server";
import { verifyDeviceSecret } from "@/lib/auth";
import { getConfig } from "@/lib/config";
import {
  MAX_ALERT_BODY_BYTES,
  MAX_PHOTO_BYTES,
  MAX_PHOTOS,
  validateJpegBuffer,
} from "@/lib/jpeg";
import { sendAlertEmail } from "@/lib/mailer";
import { alertIdSchema } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

function logAlertRequest(
  alertId: string | null,
  photoCount: number,
  status: number,
  startTime: number
) {
  const durationMs = Date.now() - startTime;
  console.log(
    JSON.stringify({
      route: "/api/alert",
      alertId: alertId ?? "unknown",
      photos: photoCount,
      status,
      durationMs,
    })
  );
}

function errorResponse(status: number, error: string) {
  return NextResponse.json({ ok: false, error }, { status });
}

export async function POST(request: Request) {
  const startTime = Date.now();
  const config = getConfig();

  const providedSecret = request.headers.get("x-device-secret");
  if (!verifyDeviceSecret(providedSecret, config.DEVICE_SECRET)) {
    logAlertRequest(null, 0, 401, startTime);
    return errorResponse(401, "unauthorized");
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader !== null) {
    const contentLength = Number(contentLengthHeader);
    if (Number.isFinite(contentLength) && contentLength > MAX_ALERT_BODY_BYTES) {
      logAlertRequest(null, 0, 413, startTime);
      return errorResponse(413, "payload_too_large");
    }
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    logAlertRequest(null, 0, 400, startTime);
    return errorResponse(400, "invalid_form_data");
  }

  const rawAlertId = formData.get("alertId");
  const parsedAlertId = alertIdSchema.safeParse(
    typeof rawAlertId === "string" ? rawAlertId : undefined
  );
  if (!parsedAlertId.success) {
    logAlertRequest(null, 0, 400, startTime);
    return errorResponse(400, "invalid_alert_id");
  }
  const alertId = parsedAlertId.data;

  // FUTURE COOLDOWN HOOK: Check here to ignore a second alert within N seconds.

  const photoEntries: Blob[] = [];
  for (const fieldName of ["photo1", "photo2", "photo3"] as const) {
    const entry = formData.get(fieldName);
    if (entry !== null) {
      if (!(entry instanceof Blob)) {
        logAlertRequest(alertId, 0, 400, startTime);
        return errorResponse(400, "invalid_photo_field");
      }
      photoEntries.push(entry);
    }
  }

  for (const entry of formData.getAll("photos")) {
    if (!(entry instanceof Blob)) {
      logAlertRequest(alertId, 0, 400, startTime);
      return errorResponse(400, "invalid_photo_field");
    }
    photoEntries.push(entry);
  }

  if (photoEntries.length > MAX_PHOTOS) {
    logAlertRequest(alertId, photoEntries.length, 400, startTime);
    return errorResponse(400, "too_many_photos");
  }

  const photoBuffers: Buffer[] = [];
  for (const file of photoEntries) {
    if (file.size > MAX_PHOTO_BYTES) {
      logAlertRequest(alertId, photoBuffers.length, 413, startTime);
      return errorResponse(413, "photo_too_large");
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const validation = validateJpegBuffer(buffer);
    if (!validation.ok) {
      logAlertRequest(alertId, photoBuffers.length, validation.status, startTime);
      return errorResponse(validation.status, validation.error);
    }

    photoBuffers.push(buffer);
  }

  try {
    await sendAlertEmail(alertId, photoBuffers);
  } catch {
    logAlertRequest(alertId, photoBuffers.length, 502, startTime);
    return errorResponse(502, "email_failed");
  }

  logAlertRequest(alertId, photoBuffers.length, 200, startTime);
  return NextResponse.json(
    {
      ok: true,
      alertId,
      photos: photoBuffers.length,
    },
    { status: 200 }
  );
}
