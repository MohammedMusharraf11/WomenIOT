import crypto from "node:crypto";

function sha256(value: string): Buffer {
  return crypto.createHash("sha256").update(value, "utf8").digest();
}

export function verifyDeviceSecret(
  providedSecret: string | null | undefined,
  expectedSecret: string
): boolean {
  if (!providedSecret || !expectedSecret) {
    return false;
  }

  const providedHash = sha256(providedSecret);
  const expectedHash = sha256(expectedSecret);

  return crypto.timingSafeEqual(providedHash, expectedHash);
}
