import { describe, expect, it } from "vitest";
import { verifyDeviceSecret } from "@/lib/auth";

describe("verifyDeviceSecret", () => {
  const expected = "a-very-long-device-secret-24plus-chars";

  it("returns true for matching secret", () => {
    expect(verifyDeviceSecret(expected, expected)).toBe(true);
  });

  it("returns false for wrong secret of same length", () => {
    const wrong = "b-very-long-device-secret-24plus-chars";
    expect(verifyDeviceSecret(wrong, expected)).toBe(false);
  });

  it("returns false for wrong secret of different length", () => {
    expect(verifyDeviceSecret("short", expected)).toBe(false);
    expect(verifyDeviceSecret(expected + "-extra", expected)).toBe(false);
  });

  it("returns false for missing or empty secret", () => {
    expect(verifyDeviceSecret(null, expected)).toBe(false);
    expect(verifyDeviceSecret(undefined, expected)).toBe(false);
    expect(verifyDeviceSecret("", expected)).toBe(false);
  });

  it("returns false if expected secret is empty", () => {
    expect(verifyDeviceSecret(expected, "")).toBe(false);
  });
});
