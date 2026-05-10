"use client";

export const REAUTH_TOKEN_KEY = "poskasir.reauthToken";
export const REAUTH_UNTIL_KEY = "poskasir.reauthUntil";

export function getStoredReauthToken() {
  if (typeof window === "undefined") return "";
  return window.sessionStorage.getItem(REAUTH_TOKEN_KEY) ?? "";
}

export function getStoredReauthUntil() {
  if (typeof window === "undefined") return 0;
  return Number(window.sessionStorage.getItem(REAUTH_UNTIL_KEY) ?? 0) || 0;
}

export function hasFreshReauth() {
  return Boolean(getStoredReauthToken() && getStoredReauthUntil() > Date.now());
}

export function storeReauthSession(token: string, reauthUntil: string) {
  if (typeof window === "undefined") return;
  const expiresAt = new Date(reauthUntil).getTime();
  window.sessionStorage.setItem(REAUTH_TOKEN_KEY, token);
  window.sessionStorage.setItem(REAUTH_UNTIL_KEY, String(expiresAt));
}

export function clearReauthSession() {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(REAUTH_TOKEN_KEY);
  window.sessionStorage.removeItem(REAUTH_UNTIL_KEY);
}

export function withReauthHeader(headers: HeadersInit = {}) {
  const token = getStoredReauthToken();
  return token ? { ...headers, "x-reauth-token": token } : headers;
}

export const LAST_ACTIVITY_KEY = "poskasir.lastActivityAt";

export function getStoredLastActivity() {
  if (typeof window === "undefined") return 0;
  const raw = window.localStorage.getItem(LAST_ACTIVITY_KEY);
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function setStoredLastActivity(timestamp = Date.now()) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LAST_ACTIVITY_KEY, String(timestamp));
}

export function clearStoredLastActivity() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(LAST_ACTIVITY_KEY);
}
