import { describe, expect, it } from "vitest";
import {
  isValidJpegSignature,
  MAX_PHOTO_BYTES,
  validateJpegBuffer,
} from "@/lib/jpeg";

describe("isValidJpegSignature", () => {
  it("returns true for valid JPEG signature FF D8 FF", () => {
    expect(isValidJpegSignature(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(
      true
    );
    expect(isValidJpegSignature(new Uint8Array([0xff, 0xd8, 0xff]))).toBe(true);
  });

  it("returns false for PNG signature", () => {
    expect(
      isValidJpegSignature(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]))
    ).toBe(false);
  });

  it("returns false for empty buffer", () => {
    expect(isValidJpegSignature(new Uint8Array([]))).toBe(false);
  });

  it("returns false for tiny buffer (< 3 bytes)", () => {
    expect(isValidJpegSignature(new Uint8Array([0xff, 0xd8]))).toBe(false);
    expect(isValidJpegSignature(new Uint8Array([0xff]))).toBe(false);
  });
});

describe("validateJpegBuffer", () => {
  it("accepts a valid JPEG within size limit", () => {
    const buf = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00]);
    expect(validateJpegBuffer(buf)).toEqual({ ok: true });
  });

  it("rejects non-JPEG with 400", () => {
    const buf = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
    expect(validateJpegBuffer(buf)).toEqual({
      ok: false,
      status: 400,
      error: "invalid_jpeg",
    });
  });

  it("rejects oversized buffer (> 300 KB) with 413", () => {
    const buf = new Uint8Array(MAX_PHOTO_BYTES + 1);
    buf[0] = 0xff;
    buf[1] = 0xd8;
    buf[2] = 0xff;
    expect(validateJpegBuffer(buf)).toEqual({
      ok: false,
      status: 413,
      error: "photo_too_large",
    });
  });
});
