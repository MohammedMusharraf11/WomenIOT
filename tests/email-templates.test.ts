import { describe, expect, it } from "vitest";
import { buildAlertEmail, buildLocationEmail } from "@/lib/email-templates";

describe("buildAlertEmail", () => {
  const fixedDate = new Date("2026-01-15T10:30:00.000Z");

  it("builds alert email with photos", () => {
    const email = buildAlertEmail({
      alertId: "alert-1234",
      wearerName: "Asha",
      photoCount: 3,
      timestamp: fixedDate,
    });

    expect(email.subject).toBe("SOS ALERT [alert-1234]");
    expect(email.text).toContain("SOS: Asha pressed the safety device");
    expect(email.text).toContain("Photos attached: 3");
    expect(email.text).toContain("alert-1234");
    expect(email.html).toContain("SOS: Asha pressed the safety device");
    expect(email.html).toContain("Photos attached: 3");
    expect(email.html).toContain("Alert ID: alert-1234");
  });

  it("builds alert email without photos", () => {
    const email = buildAlertEmail({
      alertId: "alert-0000",
      wearerName: "the device owner",
      photoCount: 0,
      timestamp: fixedDate,
    });

    expect(email.subject).toBe("SOS ALERT [alert-0000]");
    expect(email.text).toContain("No photos were captured.");
    expect(email.html).toContain("No photos were captured.");
  });
});

describe("buildLocationEmail", () => {
  const fixedDate = new Date("2026-01-15T10:31:00.000Z");

  it("builds location email with GPS fix", () => {
    const email = buildLocationEmail({
      alertId: "alert-1234",
      wearerName: "Asha",
      fix: true,
      lat: 12.9716,
      lng: 77.5946,
      satellites: 7,
      fixAgeSec: 3,
      timestamp: fixedDate,
    });

    expect(email.subject).toBe("SOS ALERT [alert-1234]");
    expect(email.text).toContain("12.9716, 77.5946");
    expect(email.text).toContain("https://www.google.com/maps?q=12.9716,77.5946");
    expect(email.text).toContain("Satellites: 7");
    expect(email.text).toContain("Fix age: 3s");
    expect(email.html).toContain(
      "https://www.google.com/maps?q=12.9716,77.5946"
    );
  });

  it("builds location email without GPS fix", () => {
    const email = buildLocationEmail({
      alertId: "alert-1234",
      wearerName: "Asha",
      fix: false,
      timestamp: fixedDate,
    });

    expect(email.subject).toBe("SOS ALERT [alert-1234]");
    expect(email.text).toContain("Location unavailable");
    expect(email.text).toContain("call the wearer");
    expect(email.html).toContain("Location unavailable");
  });
});
