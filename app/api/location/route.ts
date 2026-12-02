import { NextResponse } from "next/server";
import { verifyDeviceSecret } from "@/lib/auth";
import { getConfig } from "@/lib/config";
import { sendLocationEmail } from "@/lib/mailer";
import { locationPayloadSchema } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

function logLocationRequest(
  alertId: string | null,
  status: number,
  startTime: number
) {
  const durationMs = Date.now() - startTime;
  console.log(
    JSON.stringify({
      route: "/api/location",
      alertId: alertId ?? "unknown",
      photos: 0,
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
    logLocationRequest(null, 401, startTime);
    return errorResponse(401, "unauthorized");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    logLocationRequest(null, 400, startTime);
    return errorResponse(400, "invalid_json");
  }

  const parsed = locationPayloadSchema.safeParse(body);
  if (!parsed.success) {
    logLocationRequest(null, 400, startTime);
    return errorResponse(400, "invalid_payload");
  }

  const payload = parsed.data;

  try {
    await sendLocationEmail(payload);
  } catch {
    logLocationRequest(payload.alertId, 502, startTime);
    return errorResponse(502, "email_failed");
  }

  logLocationRequest(payload.alertId, 200, startTime);
  return NextResponse.json(
    {
      ok: true,
      alertId: payload.alertId,
    },
    { status: 200 }
  );
}
