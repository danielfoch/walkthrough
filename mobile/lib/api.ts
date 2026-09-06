import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";

/**
 * The app talks to the same Next.js backend as the web dashboard, with a
 * bearer token obtained by pairing (the dashboard shows a short code; the
 * app redeems it once for a long-lived token stored on the device).
 */
const TOKEN_KEY = "walkthrough.token";
const BASE_KEY = "walkthrough.baseUrl";

const DEFAULT_BASE =
  (Constants.expoConfig?.extra as { apiBaseUrl?: string } | undefined)?.apiBaseUrl ??
  "https://walkthrough-danielfoch-8525s-projects.vercel.app";

export async function getBaseUrl(): Promise<string> {
  return (await AsyncStorage.getItem(BASE_KEY)) ?? DEFAULT_BASE;
}
export async function setBaseUrl(url: string) {
  await AsyncStorage.setItem(BASE_KEY, url.replace(/\/+$/, ""));
}
export async function getToken(): Promise<string | null> {
  return AsyncStorage.getItem(TOKEN_KEY);
}
export async function clearToken() {
  await AsyncStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

async function call<T>(path: string, init: RequestInit = {}, auth = true): Promise<T> {
  const base = await getBaseUrl();
  const headers: Record<string, string> = { "content-type": "application/json", ...(init.headers as Record<string, string> | undefined) };
  if (auth) {
    const token = await getToken();
    if (!token) throw new ApiError("Not paired with the dashboard.", 401);
    headers.authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${base}${path}`, { ...init, headers });
  const text = await res.text();
  let body: unknown = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = { error: text }; }
  if (!res.ok) {
    const msg =
      (body as { error?: string } | null)?.error ??
      (res.status >= 500 ? "The Walkthrough server had a problem. Try again in a minute." : `Request failed (${res.status})`);
    throw new ApiError(msg, res.status);
  }
  return body as T;
}

/* ---------------------------------------------------------------------- */

export type Me = { user: { id: string; name: string | null; email: string | null; companyName: string | null }; checklistVersion: number };

export async function pair(code: string, deviceName: string): Promise<Me["user"]> {
  const r = await call<{ token: string; user: Me["user"] }>("/api/mobile/pair", { method: "POST", body: JSON.stringify({ code, deviceName }) }, false);
  await AsyncStorage.setItem(TOKEN_KEY, r.token);
  return r.user;
}

export function me(): Promise<Me> {
  return call<Me>("/api/mobile/me");
}

export type NewReport = {
  propertyAddress: string;
  propertyCity?: string;
  propertyRegion?: string;
  propertyPostal?: string;
  clientName?: string;
  clientEmail?: string;
  inspectionDate?: string;
};

export function createReport(input: NewReport): Promise<{ id: string }> {
  return call<{ id: string }>("/api/mobile/reports", { method: "POST", body: JSON.stringify(input) });
}

export type ClipTicket = { clipId: string; uploadUrl: string; pathname: string; method: "PUT"; headers: Record<string, string> };

export function requestClipUpload(reportId: string, clip: { stepKey: string; stepLabel: string; orderIndex: number; contentType: string; sizeBytes: number }): Promise<ClipTicket> {
  return call<ClipTicket>(`/api/mobile/reports/${reportId}/clips`, { method: "POST", body: JSON.stringify(clip) });
}

export function completeClip(reportId: string, clipId: string, durationSec: number | null): Promise<{ ok: true; url: string }> {
  return call(`/api/mobile/reports/${reportId}/clips/${clipId}/complete`, { method: "POST", body: JSON.stringify({ durationSec }) });
}

export function finishReport(reportId: string): Promise<{ ok: true; dashboardUrl: string }> {
  return call(`/api/mobile/reports/${reportId}/finish`, { method: "POST", body: "{}" });
}

export async function fetchChecklist(): Promise<unknown> {
  const base = await getBaseUrl();
  const res = await fetch(`${base}/api/checklist`);
  if (!res.ok) throw new ApiError("Could not refresh the checklist", res.status);
  return res.json();
}
