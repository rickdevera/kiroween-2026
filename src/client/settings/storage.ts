/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
/**
 * Settings persistence (R8.25). Stores only the settings the user changed, under one key, as
 * JSON. Never a domain or any traffic data: only the names below are written, and each must have
 * the right type. A setting that is absent keeps following its default or the browser preference.
 * Every storage call is in a try/catch, so unavailable storage means defaults and nothing else.
 */
export const STORAGE_KEY = "zwacs.settings";
export interface StoredSettings {
  autoDefense?: boolean;
  highContrast?: boolean;
  reducedMotion?: boolean;
  muted?: boolean;
  /** Master volume in [0,1]. */
  volume?: number;
  hum?: boolean;
  autoDetonationSound?: boolean;
  /** Halloween mode (R9.7). A `halloween` URL parameter overrides it. */
  halloween?: boolean;
}
export type SettingName = keyof StoredSettings;
const BOOLEAN_SETTINGS = [
  "autoDefense",
  "highContrast",
  "reducedMotion",
  "muted",
  "hum",
  "autoDetonationSound",
  "halloween",
] as const;
/** The storage calls used. `window.localStorage` fits; tests pass a fake. */
export type SettingsStorage = Pick<Storage, "getItem" | "setItem">;
/** Keep only known settings with the right type. Anything else is dropped. */
export function sanitizeSettings(value: unknown): StoredSettings {
  const out: StoredSettings = {};
  if (typeof value !== "object" || value === null || Array.isArray(value)) return out;
  const v = value as Record<string, unknown>;
  for (const name of BOOLEAN_SETTINGS) {
    const x = v[name];
    if (typeof x === "boolean") out[name] = x;
  }
  const vol = v["volume"];
  if (typeof vol === "number" && Number.isFinite(vol)) out.volume = Math.min(1, Math.max(0, vol));
  return out;
}
/** Read stored settings. Missing, unreadable or invalid storage gives {} (all defaults). */
export function loadSettings(storage: SettingsStorage | undefined): StoredSettings {
  if (!storage) return {};
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw === null) return {};
    return sanitizeSettings(JSON.parse(raw));
  } catch {
    return {};
  }
}
/**
 * Record one setting the user changed and write the result. Returns the new stored set. A write
 * that fails (storage full, blocked, private mode) is ignored; the app keeps working.
 */
export function saveSetting<K extends SettingName>(
  storage: SettingsStorage | undefined,
  current: StoredSettings,
  name: K,
  value: NonNullable<StoredSettings[K]>,
): StoredSettings {
  const next = sanitizeSettings({ ...current, [name]: value });
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage unavailable: keep the value in memory only.
    }
  }
  return next;
}
/** The browser's localStorage, or undefined when reading it throws (blocked, sandboxed). */
export function browserStorage(): SettingsStorage | undefined {
  try {
    return typeof localStorage === "undefined" ? undefined : localStorage;
  } catch {
    return undefined;
  }
}
