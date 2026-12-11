"use client";

import { useEffect, useState } from "react";
import { sendPhoneLocation } from "./actions";

const ALERT_PREFIX = "SOS_BTI";
const ALERT_ID_REGEX = /^[A-Za-z0-9_-]{8,64}$/;

interface GpsCoords {
  lat: number;
  lng: number;
  accuracy: number;
  capturedAt: number;
}

export default function PhoneGpsClient() {
  const [alertNumber, setAlertNumber] = useState("1");

  const [coords, setCoords] = useState<GpsCoords | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string>(
    "Requesting phone GPS..."
  );
  const [locating, setLocating] = useState(false);

  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  function requestPhoneGps() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsStatus("Geolocation is not supported by this browser.");
      return;
    }

    setLocating(true);
    setGpsStatus("Reading high-accuracy GPS from phone...");

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracy: Math.round(pos.coords.accuracy),
          capturedAt: pos.timestamp || Date.now(),
        });
        setGpsStatus("Phone GPS lock acquired.");
        setLocating(false);
      },
      (err) => {
        const reason =
          err.code === 1
            ? "Location permission denied. Allow location access in browser settings."
            : err.code === 2
              ? "Location unavailable. Turn on GPS/Location on your phone."
              : "GPS request timed out. Tap Refresh GPS to try again.";
        setGpsStatus(reason);
        setLocating(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const queryAlertId = params.get("alertId")?.trim();
    if (queryAlertId) {
      const stripped = queryAlertId.toUpperCase().startsWith(ALERT_PREFIX)
        ? queryAlertId.slice(ALERT_PREFIX.length)
        : queryAlertId;
      queueMicrotask(() => {
        if (stripped) setAlertNumber(stripped);
      });
    }

    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setCoords({
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
            accuracy: Math.round(pos.coords.accuracy),
            capturedAt: pos.timestamp || Date.now(),
          });
          setGpsStatus("Phone GPS lock acquired.");
        },
        () => {
          setGpsStatus("Tap 'Get Phone GPS' to read your phone's location.");
        },
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
        }
      );
    }
  }, []);

  function handleNumberChange(raw: string) {
    const trimmed = raw.trim();
    if (trimmed.toUpperCase().startsWith(ALERT_PREFIX)) {
      setAlertNumber(trimmed.slice(ALERT_PREFIX.length));
      return;
    }
    setAlertNumber(trimmed);
  }

  function stepNumber(delta: number) {
    const parsed = parseInt(alertNumber, 10);
    const current = Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
    const next = Math.max(1, current + delta);
    setAlertNumber(String(next));
  }

  const fullAlertId = `${ALERT_PREFIX}${alertNumber.trim()}`;

  async function handleSend() {
    setResult(null);

    if (!alertNumber.trim() || !ALERT_ID_REGEX.test(fullAlertId)) {
      setResult({
        ok: false,
        message: "Enter an alert number (e.g. 1 for SOS_BTI1).",
      });
      return;
    }

    if (!coords) {
      setResult({
        ok: false,
        message: "Tap 'Get Phone GPS' first so coordinates are ready.",
      });
      return;
    }

    const fixAgeSec = Math.max(
      0,
      Math.round((Date.now() - coords.capturedAt) / 1000)
    );

    setSending(true);
    try {
      const res = await sendPhoneLocation({
        alertId: fullAlertId,
        lat: coords.lat,
        lng: coords.lng,
        fixAgeSec,
      });

      if (res.ok) {
        setResult({
          ok: true,
          message: `Location email sent for ${fullAlertId}!`,
        });
      } else {
        setResult({
          ok: false,
          message: `Failed: ${res.error ?? "unknown_error"}`,
        });
      }
    } catch {
      setResult({
        ok: false,
        message: "Network error while sending location email.",
      });
    } finally {
      setSending(false);
    }
  }

  const mapsUrl = coords
    ? `https://www.google.com/maps?q=${coords.lat},${coords.lng}`
    : null;

  return (
    <main
      style={{
        minHeight: "100vh",
        backgroundColor: "#0f172a",
        color: "#f8fafc",
        fontFamily: "system-ui, -apple-system, sans-serif",
        padding: "20px 16px",
        boxSizing: "border-box",
      }}
    >
      <div style={{ maxWidth: 460, margin: "0 auto" }}>
        <h1 style={{ fontSize: 22, margin: "0 0 6px 0", color: "#34d399" }}>
          Phone GPS Relay
        </h1>
        <p style={{ fontSize: 14, color: "#94a3b8", margin: "0 0 18px 0" }}>
          Send your phone&apos;s live GPS coordinates for an active SOS alert.
        </p>

        <section
          style={{
            backgroundColor: "#1e293b",
            borderRadius: 12,
            padding: 16,
            marginBottom: 14,
          }}
        >
          <label
            htmlFor="alertNumber"
            style={{ display: "block", fontSize: 13, marginBottom: 8 }}
          >
            SOS Alert ID
          </label>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                flex: 1,
                backgroundColor: "#0f172a",
                border: "1px solid #334155",
                borderRadius: 8,
                overflow: "hidden",
              }}
            >
              <span
                style={{
                  padding: "12px 10px 12px 12px",
                  backgroundColor: "#0b1220",
                  color: "#34d399",
                  fontWeight: 700,
                  fontSize: 16,
                  borderRight: "1px solid #334155",
                  userSelect: "none",
                }}
              >
                {ALERT_PREFIX}
              </span>
              <input
                id="alertNumber"
                type="text"
                inputMode="numeric"
                value={alertNumber}
                onChange={(e) => handleNumberChange(e.target.value)}
                placeholder="1"
                autoCapitalize="off"
                autoCorrect="off"
                style={{
                  width: "100%",
                  padding: "12px",
                  border: "none",
                  outline: "none",
                  backgroundColor: "transparent",
                  color: "#f8fafc",
                  fontSize: 18,
                  fontWeight: 600,
                  boxSizing: "border-box",
                }}
              />
            </div>

            <button
              type="button"
              onClick={() => stepNumber(-1)}
              aria-label="Decrease alert number"
              style={{
                width: 44,
                height: 46,
                borderRadius: 8,
                border: "1px solid #334155",
                backgroundColor: "#0f172a",
                color: "#f8fafc",
                fontSize: 20,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              -
            </button>
            <button
              type="button"
              onClick={() => stepNumber(1)}
              aria-label="Increase alert number"
              style={{
                width: 44,
                height: 46,
                borderRadius: 8,
                border: "1px solid #334155",
                backgroundColor: "#0f172a",
                color: "#f8fafc",
                fontSize: 20,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              +
            </button>
          </div>
          <p style={{ fontSize: 12, color: "#94a3b8", margin: "8px 0 0 0" }}>
            Alert ID: <strong style={{ color: "#e2e8f0" }}>{fullAlertId}</strong>
          </p>
        </section>

        <section
          style={{
            backgroundColor: "#1e293b",
            borderRadius: 12,
            padding: 16,
            marginBottom: 14,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 10,
            }}
          >
            <strong style={{ fontSize: 15 }}>Phone Coordinates</strong>
            <button
              type="button"
              onClick={requestPhoneGps}
              disabled={locating}
              style={{
                padding: "9px 14px",
                borderRadius: 8,
                border: "none",
                backgroundColor: locating ? "#475569" : "#38bdf8",
                color: "#0f172a",
                fontWeight: 700,
                fontSize: 13,
                cursor: locating ? "wait" : "pointer",
              }}
            >
              {locating ? "Locating..." : coords ? "Refresh GPS" : "Get Phone GPS"}
            </button>
          </div>

          <p style={{ fontSize: 13, color: "#cbd5e1", margin: "0 0 10px 0" }}>
            {gpsStatus}
          </p>

          {coords && (
            <div
              style={{
                backgroundColor: "#0f172a",
                borderRadius: 8,
                padding: 12,
                fontSize: 14,
                lineHeight: 1.6,
              }}
            >
              <div>
                <strong>Latitude:</strong> {coords.lat}
              </div>
              <div>
                <strong>Longitude:</strong> {coords.lng}
              </div>
              <div>
                <strong>Accuracy:</strong> ~{coords.accuracy} m
              </div>
              {mapsUrl && (
                <div style={{ marginTop: 6 }}>
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: "#38bdf8" }}
                  >
                    Preview on Google Maps
                  </a>
                </div>
              )}
            </div>
          )}
        </section>

        <button
          type="button"
          onClick={handleSend}
          disabled={sending}
          style={{
            width: "100%",
            padding: "14px",
            borderRadius: 10,
            border: "none",
            backgroundColor: sending ? "#475569" : "#34d399",
            color: "#0f172a",
            fontWeight: 700,
            fontSize: 16,
            cursor: sending ? "wait" : "pointer",
          }}
        >
          {sending ? "Sending Location Email..." : "Send Location Email"}
        </button>

        {result && (
          <div
            style={{
              marginTop: 14,
              padding: 12,
              borderRadius: 8,
              backgroundColor: result.ok ? "#064e3b" : "#7f1d1d",
              color: "#f8fafc",
              fontSize: 14,
            }}
          >
            {result.message}
          </div>
        )}
      </div>
    </main>
  );
}
