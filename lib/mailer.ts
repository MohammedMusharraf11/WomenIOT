import nodemailer, { type Transporter } from "nodemailer";
import { getConfig } from "./config";
import { buildAlertEmail, buildLocationEmail } from "./email-templates";
import type { LocationPayload } from "./validate";

let transporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (!transporter) {
    const config = getConfig();
    transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: {
        user: config.GMAIL_USER,
        pass: config.GMAIL_APP_PASSWORD,
      },
    });
  }
  return transporter;
}

export async function sendAlertEmail(
  alertId: string,
  photos: Buffer[]
): Promise<void> {
  const config = getConfig();
  const content = buildAlertEmail({
    alertId,
    wearerName: config.WEARER_NAME,
    photoCount: photos.length,
  });

  await getTransporter().sendMail({
    from: `Safety Alert <${config.GMAIL_USER}>`,
    to: config.CONTACT_EMAILS,
    subject: content.subject,
    text: content.text,
    html: content.html,
    priority: "high",
    attachments: photos.map((buffer, index) => ({
      filename: `photo-${index + 1}.jpg`,
      content: buffer,
      contentType: "image/jpeg",
      contentDisposition: "attachment",
    })),
  });
}

export async function sendLocationEmail(
  payload: LocationPayload
): Promise<void> {
  const config = getConfig();
  const content = buildLocationEmail(
    payload.fix
      ? {
          alertId: payload.alertId,
          wearerName: config.WEARER_NAME,
          fix: true,
          lat: payload.lat,
          lng: payload.lng,
          satellites: payload.satellites,
          fixAgeSec: payload.fixAgeSec,
        }
      : {
          alertId: payload.alertId,
          wearerName: config.WEARER_NAME,
          fix: false,
        }
  );

  await getTransporter().sendMail({
    from: `Safety Alert <${config.GMAIL_USER}>`,
    to: config.CONTACT_EMAILS,
    subject: content.subject,
    text: content.text,
    html: content.html,
    priority: "high",
  });
}
