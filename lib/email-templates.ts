export interface EmailContent {
  subject: string;
  text: string;
  html: string;
}

export interface AlertEmailInput {
  alertId: string;
  wearerName: string;
  photoCount: number;
  timestamp?: Date;
}

export type LocationEmailInput =
  | {
      alertId: string;
      wearerName: string;
      fix: true;
      lat: number;
      lng: number;
      satellites?: number;
      fixAgeSec?: number;
      timestamp?: Date;
    }
  | {
      alertId: string;
      wearerName: string;
      fix: false;
      timestamp?: Date;
    };

export function formatIndiaTime(date: Date): string {
  return date.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "medium",
  });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildAlertSubject(alertId: string): string {
  return `SOS ALERT [${alertId}]`;
}

export function buildAlertEmail(input: AlertEmailInput): EmailContent {
  const { alertId, wearerName, photoCount, timestamp = new Date() } = input;
  const formattedTime = formatIndiaTime(timestamp);
  const subject = buildAlertSubject(alertId);
  const headline = `SOS: ${wearerName} pressed the safety device`;
  const photoLine =
    photoCount > 0
      ? `Photos attached: ${photoCount}`
      : "No photos were captured.";
  const followUpLine =
    "A location email will follow if the GPS gets a fix. Please try to call the wearer now.";

  const text = [
    headline,
    `Time (IST): ${formattedTime}`,
    photoLine,
    followUpLine,
    `Alert ID: ${alertId}`,
  ].join("\n\n");

  const html = `
<div style="font-family:Arial,sans-serif;color:#111;line-height:1.5;max-width:600px;">
  <h2 style="color:#b91c1c;margin:0 0 12px 0;">${escapeHtml(headline)}</h2>
  <p style="margin:0 0 8px 0;"><strong>Time (IST):</strong> ${escapeHtml(formattedTime)}</p>
  <p style="margin:0 0 8px 0;">${escapeHtml(photoLine)}</p>
  <p style="margin:0 0 16px 0;">${escapeHtml(followUpLine)}</p>
  <p style="font-size:12px;color:#666;margin:0;">Alert ID: ${escapeHtml(alertId)}</p>
</div>`.trim();

  return { subject, text, html };
}

export function buildLocationEmail(input: LocationEmailInput): EmailContent {
  const { alertId, wearerName, timestamp = new Date() } = input;
  const formattedTime = formatIndiaTime(timestamp);
  const subject = buildAlertSubject(alertId);
  const headline = `SOS: ${wearerName} pressed the safety device`;

  if (input.fix) {
    const mapsUrl = `https://www.google.com/maps?q=${input.lat},${input.lng}`;
    const coordsText = `Coordinates: ${input.lat}, ${input.lng}`;
    const metaParts: string[] = [];
    if (input.satellites !== undefined) {
      metaParts.push(`Satellites: ${input.satellites}`);
    }
    if (input.fixAgeSec !== undefined) {
      metaParts.push(`Fix age: ${input.fixAgeSec}s`);
    }
    const metaLine = metaParts.join(" | ");

    const textLines = [
      headline,
      `Location Update (IST): ${formattedTime}`,
      coordsText,
      `Google Maps: ${mapsUrl}`,
      ...(metaLine ? [metaLine] : []),
      `Alert ID: ${alertId}`,
    ];

    const html = `
<div style="font-family:Arial,sans-serif;color:#111;line-height:1.5;max-width:600px;">
  <h2 style="color:#b91c1c;margin:0 0 12px 0;">${escapeHtml(headline)}</h2>
  <p style="margin:0 0 8px 0;"><strong>Location Update (IST):</strong> ${escapeHtml(formattedTime)}</p>
  <p style="margin:0 0 8px 0;"><strong>${escapeHtml(coordsText)}</strong></p>
  <p style="margin:0 0 8px 0;"><a href="${escapeHtml(mapsUrl)}" style="color:#1d4ed8;">Open in Google Maps</a></p>
  ${metaLine ? `<p style="margin:0 0 8px 0;">${escapeHtml(metaLine)}</p>` : ""}
  <p style="font-size:12px;color:#666;margin:16px 0 0 0;">Alert ID: ${escapeHtml(alertId)}</p>
</div>`.trim();

    return {
      subject,
      text: textLines.join("\n\n"),
      html,
    };
  }

  const unavailableLine =
    "Location unavailable (GPS did not get a fix before timeout). Please try to call the wearer.";

  const text = [
    headline,
    `Location Update (IST): ${formattedTime}`,
    unavailableLine,
    `Alert ID: ${alertId}`,
  ].join("\n\n");

  const html = `
<div style="font-family:Arial,sans-serif;color:#111;line-height:1.5;max-width:600px;">
  <h2 style="color:#b91c1c;margin:0 0 12px 0;">${escapeHtml(headline)}</h2>
  <p style="margin:0 0 8px 0;"><strong>Location Update (IST):</strong> ${escapeHtml(formattedTime)}</p>
  <p style="margin:0 0 16px 0;">${escapeHtml(unavailableLine)}</p>
  <p style="font-size:12px;color:#666;margin:0;">Alert ID: ${escapeHtml(alertId)}</p>
</div>`.trim();

  return { subject, text, html };
}
