#!/usr/bin/env node
/**
 * Test script: scans nearby Wi-Fi BSSIDs (Windows `netsh` or Linux `nmcli`)
 * and queries Unwired Labs LocationAPI v2 for geolocation.
 *
 * Usage:
 *   node scripts/test-wifi-location.mjs
 *   node scripts/test-wifi-location.mjs --endpoint https://ap1.unwiredlabs.com/v2/process.php
 *   node scripts/test-wifi-location.mjs --bssid 00:17:c5:cd:ca:aa:-65 --bssid d8:97:ba:c2:f0:5a:-75
 */

import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;

  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex < 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

function signalPercentToDbm(percent) {
  // Windows reports quality 0-100%, mapped roughly to -100 dBm .. -50 dBm
  return Math.round(percent / 2) - 100;
}

function scanWindowsWifi() {
  const raw = execSync("netsh wlan show networks mode=bssid", {
    encoding: "utf8",
  });

  const aps = [];
  let currentSsid = "(hidden)";
  let currentAp = null;

  for (const line of raw.split(/\r?\n/)) {
    const ssidMatch = line.match(/^\s*SSID\s+\d+\s*:\s*(.*)$/i);
    if (ssidMatch) {
      currentSsid = ssidMatch[1].trim() || "(hidden)";
      continue;
    }

    const bssidMatch = line.match(
      /^\s*BSSID\s+\d+\s*:\s*([0-9a-fA-F:]{17})\s*$/i
    );
    if (bssidMatch) {
      if (currentAp) aps.push(currentAp);
      currentAp = {
        ssid: currentSsid,
        bssid: bssidMatch[1].toLowerCase(),
      };
      continue;
    }

    if (!currentAp) continue;

    const signalMatch = line.match(/^\s*Signal\s*:\s*(\d+)%/i);
    if (signalMatch) {
      currentAp.signal = signalPercentToDbm(Number(signalMatch[1]));
      continue;
    }

    const channelMatch = line.match(/^\s*Channel\s*:\s*(\d+)/i);
    if (channelMatch) {
      currentAp.channel = Number(channelMatch[1]);
    }
  }

  if (currentAp) aps.push(currentAp);
  return aps;
}

function scanLinuxWifi() {
  const raw = execSync("nmcli -t -f SSID,BSSID,SIGNAL,CHAN dev wifi list", {
    encoding: "utf8",
  });
  const aps = [];
  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim()) continue;
    // BSSID colons are escaped as \: in nmcli -t
    const normalized = line.replace(/\\:/g, ":");
    const match = normalized.match(
      /^(.*):([0-9a-fA-F:]{17}):(\d+):(\d+)$/
    );
    if (!match) continue;
    aps.push({
      ssid: match[1] || "(hidden)",
      bssid: match[2].toLowerCase(),
      signal: signalPercentToDbm(Number(match[3])),
      channel: Number(match[4]),
    });
  }
  return aps;
}

function scanNearbyWifi() {
  if (process.platform === "win32") return scanWindowsWifi();
  if (process.platform === "linux") return scanLinuxWifi();
  throw new Error(
    `Automatic Wi-Fi scanning is only implemented for Windows and Linux (got ${process.platform}). Pass --bssid <mac:signal> manually.`
  );
}

function parseArgs(argv) {
  let endpoint =
    process.env.UL_ENDPOINT || "https://us1.unwiredlabs.com/v2/process.php";
  const manualAps = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--endpoint" && argv[i + 1]) {
      endpoint = argv[++i];
    } else if (arg === "--bssid" && argv[i + 1]) {
      const val = argv[++i];
      const parts = val.split(":");
      if (parts.length === 7) {
        const bssid = parts.slice(0, 6).join(":").toLowerCase();
        const signal = Number(parts[6]);
        manualAps.push({
          ssid: "(manual)",
          bssid,
          ...(Number.isFinite(signal) ? { signal } : {}),
        });
      } else {
        manualAps.push({ ssid: "(manual)", bssid: val.toLowerCase() });
      }
    }
  }

  return { endpoint, manualAps };
}

async function main() {
  loadEnvLocal();

  const token = process.env.UL_ACCESS_TOKEN;
  if (!token) {
    console.error("Missing UL_ACCESS_TOKEN in .env.local or environment.");
    process.exit(1);
  }

  const { endpoint, manualAps } = parseArgs(process.argv.slice(2));
  const aps = manualAps.length > 0 ? manualAps : scanNearbyWifi();

  console.log(`Found ${aps.length} Wi-Fi access point(s):`);
  for (const ap of aps.slice(0, 12)) {
    console.log(
      `  - ${ap.bssid} | signal: ${ap.signal ?? "N/A"} dBm | ch: ${ap.channel ?? "-"} | ssid: ${ap.ssid}`
    );
  }

  if (aps.length === 0) {
    console.error("No Wi-Fi access points found.");
    process.exit(1);
  }

  if (aps.length < 2) {
    console.warn(
      "\nWarning: Only 1 Wi-Fi AP detected. Unwired Labs typically requires 2+ nearby routers for Wi-Fi triangulation."
    );
  }

  const payload = {
    token,
    address: 1,
    wifi: aps.slice(0, 12).map((ap) => ({
      bssid: ap.bssid,
      ...(ap.signal !== undefined ? { signal: ap.signal } : {}),
      ...(ap.channel !== undefined ? { channel: ap.channel } : {}),
    })),
  };

  console.log(`\nQuerying ${endpoint} ...`);
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  console.log(`\nHTTP ${res.status} response:`);
  console.log(JSON.stringify(data, null, 2));

  if (data.status === "ok" && data.lat !== undefined && data.lon !== undefined) {
    console.log(
      `\nGoogle Maps: https://www.google.com/maps?q=${data.lat},${data.lon}`
    );
  }
}

main().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});
