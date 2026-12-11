"use server";

import { getConfig } from "@/lib/config";
import { sendLocationEmail } from "@/lib/mailer";
import { locationPayloadSchema } from "@/lib/validate";

export interface SendPhoneLocationInput {
  alertId: string;
  lat: number;
  lng: number;
  fixAgeSec?: number;
}

export interface SendPhoneLocationResult {
  ok: boolean;
  alertId?: string;
  error?: string;
}

export async function sendPhoneLocation(
  input: SendPhoneLocationInput
): Promise<SendPhoneLocationResult> {
  // Ensure server env config (GMAIL_USER, GMAIL_APP_PASSWORD, CONTACT_EMAILS, DEVICE_SECRET) is valid
  getConfig();

  const parsed = locationPayloadSchema.safeParse({
    alertId: input.alertId,
    fix: true,
    lat: input.lat,
    lng: input.lng,
    fixAgeSec: input.fixAgeSec ?? 0,
  });

  if (!parsed.success) {
    return { ok: false, error: "invalid_payload" };
  }

  try {
    await sendLocationEmail(parsed.data);
    console.log(
      JSON.stringify({
        route: "/gps",
        alertId: parsed.data.alertId,
        photos: 0,
        status: 200,
      })
    );
    return { ok: true, alertId: parsed.data.alertId };
  } catch {
    console.log(
      JSON.stringify({
        route: "/gps",
        alertId: parsed.data.alertId,
        photos: 0,
        status: 502,
      })
    );
    return { ok: false, error: "email_failed" };
  }
}
