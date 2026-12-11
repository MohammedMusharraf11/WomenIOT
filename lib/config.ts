import { z } from "zod";

const configSchema = z.object({
  DEVICE_SECRET: z
    .string({ required_error: "DEVICE_SECRET is required" })
    .min(24, "DEVICE_SECRET must be at least 24 characters"),
  GMAIL_USER: z
    .string({ required_error: "GMAIL_USER is required" })
    .trim()
    .email("GMAIL_USER must be a valid email address"),
  GMAIL_APP_PASSWORD: z
    .string({ required_error: "GMAIL_APP_PASSWORD is required" })
    .transform((val) => val.replace(/\s+/g, ""))
    .refine(
      (val) => val.length === 16,
      "GMAIL_APP_PASSWORD must be 16 characters (spaces are stripped)"
    ),
  CONTACT_EMAILS: z
    .string({ required_error: "CONTACT_EMAILS is required" })
    .transform((val) =>
      val
        .split(",")
        .map((email) => email.trim())
        .filter((email) => email.length > 0)
    )
    .refine(
      (emails) => emails.length >= 1 && emails.length <= 10,
      "CONTACT_EMAILS must contain 1 to 10 comma-separated email addresses"
    )
    .refine(
      (emails) =>
        emails.every((email) => z.string().email().safeParse(email).success),
      "CONTACT_EMAILS must contain only valid email addresses"
    ),
  WEARER_NAME: z
    .string()
    .optional()
    .transform((val) => {
      const trimmed = val?.trim();
      return trimmed && trimmed.length > 0 ? trimmed : "the device owner";
    }),
});

export type AppConfig = z.infer<typeof configSchema>;

export function parseConfig(
  env: Record<string, string | undefined> = process.env
): AppConfig {
  const result = configSchema.safeParse({
    DEVICE_SECRET: env.DEVICE_SECRET,
    GMAIL_USER: env.GMAIL_USER,
    GMAIL_APP_PASSWORD: env.GMAIL_APP_PASSWORD,
    CONTACT_EMAILS: env.CONTACT_EMAILS,
    WEARER_NAME: env.WEARER_NAME,
  });

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `- ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${details}`);
  }

  return result.data;
}

let cachedConfig: AppConfig | null = null;

export function getConfig(): AppConfig {
  if (!cachedConfig) {
    cachedConfig = parseConfig(process.env);
  }
  return cachedConfig;
}
