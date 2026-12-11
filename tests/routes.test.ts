import { beforeEach, describe, expect, it, vi } from "vitest";

const sendMailMock = vi.fn();

vi.mock("nodemailer", () => ({
  default: {
    createTransport: vi.fn(() => ({
      sendMail: sendMailMock,
    })),
  },
}));

import { GET as healthGet } from "@/app/api/health/route";
import { POST as alertPost } from "@/app/api/alert/route";
import { POST as locationPost } from "@/app/api/location/route";
import { sendPhoneLocation } from "@/app/gps/actions";

describe("API routes", () => {
  const secret = "test-device-secret-24-chars-long";

  beforeEach(() => {
    sendMailMock.mockReset();
    sendMailMock.mockResolvedValue({ messageId: "mock-id" });

    process.env.DEVICE_SECRET = secret;
    process.env.GMAIL_USER = "sender@example.com";
    process.env.GMAIL_APP_PASSWORD = "abcd efgh ijkl mnop";
    process.env.CONTACT_EMAILS = "c1@example.com, c2@example.com";
    process.env.WEARER_NAME = "Asha";
  });

  it("GET /api/health returns 200 ok and ISO timestamp", async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(typeof body.time).toBe("string");
    expect(Number.isNaN(Date.parse(body.time))).toBe(false);
  });

  it("POST /api/alert returns 401 when secret is missing or wrong", async () => {
    const form = new FormData();
    form.append("alertId", "test-alert-0001");

    const req = new Request("http://localhost/api/alert", {
      method: "POST",
      body: form,
    });

    const res = await alertPost(req);
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ ok: false, error: "unauthorized" });
    expect(sendMailMock).not.toHaveBeenCalled();
  });

  it("POST /api/alert accepts 0 photos and sends email", async () => {
    const form = new FormData();
    form.append("alertId", "test-alert-0002");

    const req = new Request("http://localhost/api/alert", {
      method: "POST",
      headers: { "X-Device-Secret": secret },
      body: form,
    });

    const res = await alertPost(req);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: true,
      alertId: "test-alert-0002",
      photos: 0,
    });
    expect(sendMailMock).toHaveBeenCalledTimes(1);
    expect(sendMailMock.mock.calls[0][0].attachments).toEqual([]);
  });

  it("POST /api/alert accepts up to 3 JPEGs and attaches them", async () => {
    const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00]);
    const form = new FormData();
    form.append("alertId", "test-alert-0001");
    form.append("photo1", new File([jpegBytes], "p1.jpg", { type: "image/jpeg" }));
    form.append("photo2", new File([jpegBytes], "p2.jpg", { type: "image/jpeg" }));
    form.append("photo3", new File([jpegBytes], "p3.jpg", { type: "image/jpeg" }));

    const req = new Request("http://localhost/api/alert", {
      method: "POST",
      headers: { "X-Device-Secret": secret },
      body: form,
    });

    const res = await alertPost(req);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: true,
      alertId: "test-alert-0001",
      photos: 3,
    });
    expect(sendMailMock).toHaveBeenCalledTimes(1);
    const mail = sendMailMock.mock.calls[0][0];
    expect(mail.attachments).toHaveLength(3);
    expect(mail.attachments.map((a: { filename: string }) => a.filename)).toEqual([
      "photo-1.jpg",
      "photo-2.jpg",
      "photo-3.jpg",
    ]);
  });

  it("POST /api/alert rejects non-JPEG file with 400", async () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
    const form = new FormData();
    form.append("alertId", "test-alert-0001");
    form.append("photo1", new File([pngBytes], "bad.jpg", { type: "image/jpeg" }));

    const req = new Request("http://localhost/api/alert", {
      method: "POST",
      headers: { "X-Device-Secret": secret },
      body: form,
    });

    const res = await alertPost(req);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ ok: false, error: "invalid_jpeg" });
    expect(sendMailMock).not.toHaveBeenCalled();
  });

  it("POST /api/alert rejects Content-Length > 2 MB with 413", async () => {
    const req = new Request("http://localhost/api/alert", {
      method: "POST",
      headers: {
        "X-Device-Secret": secret,
        "Content-Length": String(3 * 1024 * 1024),
      },
      body: "ignored",
    });

    const res = await alertPost(req);
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ ok: false, error: "payload_too_large" });
  });

  it("POST /api/alert returns 502 when SMTP fails", async () => {
    sendMailMock.mockRejectedValueOnce(new Error("SMTP down"));
    const form = new FormData();
    form.append("alertId", "test-alert-0002");

    const req = new Request("http://localhost/api/alert", {
      method: "POST",
      headers: { "X-Device-Secret": secret },
      body: form,
    });

    const res = await alertPost(req);
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ ok: false, error: "email_failed" });
  });

  it("POST /api/location sends email for fix=true and fix=false", async () => {
    const reqFix = new Request("http://localhost/api/location", {
      method: "POST",
      headers: {
        "X-Device-Secret": secret,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        alertId: "test-alert-0001",
        fix: true,
        lat: 12.9716,
        lng: 77.5946,
        satellites: 7,
        fixAgeSec: 3,
      }),
    });

    const resFix = await locationPost(reqFix);
    expect(resFix.status).toBe(200);
    expect(await resFix.json()).toEqual({
      ok: true,
      alertId: "test-alert-0001",
    });

    const reqNoFix = new Request("http://localhost/api/location", {
      method: "POST",
      headers: {
        "X-Device-Secret": secret,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        alertId: "test-alert-0001",
        fix: false,
      }),
    });

    const resNoFix = await locationPost(reqNoFix);
    expect(resNoFix.status).toBe(200);
    expect(sendMailMock).toHaveBeenCalledTimes(2);
  });

  it("sendPhoneLocation server action sends email for SOS_BTI1 without client secret", async () => {
    const res = await sendPhoneLocation({
      alertId: "SOS_BTI1",
      lat: 12.9716,
      lng: 77.5946,
      fixAgeSec: 1,
    });

    expect(res).toEqual({ ok: true, alertId: "SOS_BTI1" });
    expect(sendMailMock).toHaveBeenCalledTimes(1);
    expect(sendMailMock.mock.calls[0][0].subject).toBe("SOS ALERT [SOS_BTI1]");
  });
});
