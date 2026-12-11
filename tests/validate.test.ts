import { describe, expect, it } from "vitest";
import { alertIdSchema, locationPayloadSchema } from "@/lib/validate";

describe("alertIdSchema", () => {
  it("accepts valid 8-64 char alertIds", () => {
    expect(alertIdSchema.safeParse("12345678").success).toBe(true);
    expect(alertIdSchema.safeParse("SOS_BTI1").success).toBe(true);
    expect(alertIdSchema.safeParse("SOS_BTI12").success).toBe(true);
    expect(alertIdSchema.safeParse("A".repeat(64)).success).toBe(true);
    expect(alertIdSchema.safeParse("esp32_alert-0001").success).toBe(true);
  });

  it("rejects too short, too long, or invalid characters", () => {
    expect(alertIdSchema.safeParse("1234567").success).toBe(false);
    expect(alertIdSchema.safeParse("A".repeat(65)).success).toBe(false);
    expect(alertIdSchema.safeParse("alert id!").success).toBe(false);
    expect(alertIdSchema.safeParse("").success).toBe(false);
  });
});

describe("locationPayloadSchema", () => {
  it("accepts valid payload with fix=true and optional fields", () => {
    const res = locationPayloadSchema.safeParse({
      alertId: "test-alert-0001",
      fix: true,
      lat: 12.9716,
      lng: 77.5946,
      satellites: 7,
      fixAgeSec: 3,
    });
    expect(res.success).toBe(true);
  });

  it("accepts boundary coordinate and satellite values", () => {
    expect(
      locationPayloadSchema.safeParse({
        alertId: "test-alert-0001",
        fix: true,
        lat: -90,
        lng: 180,
        satellites: 0,
        fixAgeSec: 0,
      }).success
    ).toBe(true);

    expect(
      locationPayloadSchema.safeParse({
        alertId: "test-alert-0001",
        fix: true,
        lat: 90,
        lng: -180,
        satellites: 50,
      }).success
    ).toBe(true);
  });

  it("rejects out-of-range coordinates or invalid satellites/fixAgeSec", () => {
    expect(
      locationPayloadSchema.safeParse({
        alertId: "test-alert-0001",
        fix: true,
        lat: 90.1,
        lng: 77.5,
      }).success
    ).toBe(false);

    expect(
      locationPayloadSchema.safeParse({
        alertId: "test-alert-0001",
        fix: true,
        lat: 12.9,
        lng: -180.1,
      }).success
    ).toBe(false);

    expect(
      locationPayloadSchema.safeParse({
        alertId: "test-alert-0001",
        fix: true,
        lat: 12.9,
        lng: 77.5,
        satellites: 51,
      }).success
    ).toBe(false);

    expect(
      locationPayloadSchema.safeParse({
        alertId: "test-alert-0001",
        fix: true,
        lat: 12.9,
        lng: 77.5,
        satellites: 3.5,
      }).success
    ).toBe(false);

    expect(
      locationPayloadSchema.safeParse({
        alertId: "test-alert-0001",
        fix: true,
        lat: 12.9,
        lng: 77.5,
        fixAgeSec: -1,
      }).success
    ).toBe(false);
  });

  it("rejects fix=true without lat/lng", () => {
    expect(
      locationPayloadSchema.safeParse({
        alertId: "test-alert-0001",
        fix: true,
      }).success
    ).toBe(false);
  });

  it("accepts fix=false without coordinates", () => {
    expect(
      locationPayloadSchema.safeParse({
        alertId: "test-alert-0001",
        fix: false,
      }).success
    ).toBe(true);
  });
});
