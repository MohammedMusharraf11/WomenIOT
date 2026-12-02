export const MAX_ALERT_BODY_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_PHOTO_BYTES = 300 * 1024; // 300 KB
export const MAX_PHOTOS = 3;

export function isValidJpegSignature(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  );
}

export type PhotoValidationResult =
  | { ok: true }
  | { ok: false; status: 400 | 413; error: string };

export function validateJpegBuffer(bytes: Uint8Array): PhotoValidationResult {
  if (bytes.byteLength > MAX_PHOTO_BYTES) {
    return { ok: false, status: 413, error: "photo_too_large" };
  }

  if (!isValidJpegSignature(bytes)) {
    return { ok: false, status: 400, error: "invalid_jpeg" };
  }

  return { ok: true };
}
