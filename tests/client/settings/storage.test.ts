/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import {
  STORAGE_KEY,
  loadSettings,
  sanitizeSettings,
  saveSetting,
} from "../../../src/client/settings/storage.js";
import type { SettingsStorage, StoredSettings } from "../../../src/client/settings/storage.js";
import { DEFAULT_AUDIO_SETTINGS } from "../../../src/client/audio/audio.js";

const SETTING_NAMES = [
  "autoDefense",
  "highContrast",
  "reducedMotion",
  "muted",
  "volume",
  "hum",
  "autoDetonationSound",
];
function memoryStorage(): SettingsStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      data.set(k, v);
    },
  };
}
const throwing: SettingsStorage = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
};
describe("loadSettings (R8.25)", () => {
  it("nothing stored gives no overrides, so defaults apply (unmuted)", () => {
    expect(loadSettings(memoryStorage())).toEqual({});
    expect(loadSettings(undefined)).toEqual({});
    expect(DEFAULT_AUDIO_SETTINGS.muted).toBe(false);
  });
  it("unavailable storage falls back to defaults", () => {
    expect(loadSettings(throwing)).toEqual({});
    expect(() => saveSetting(throwing, {}, "muted", true)).not.toThrow();
    expect(saveSetting(throwing, {}, "muted", true)).toEqual({ muted: true });
  });
  it("corrupt or foreign data gives defaults", () => {
    const s = memoryStorage();
    for (const raw of ["{", "null", "[]", '"x"', "42", '{"muted":"yes","volume":"loud"}']) {
      s.data.set(STORAGE_KEY, raw);
      expect(loadSettings(s)).toEqual({});
    }
  });
  it("round-trips the settings the user changed", () => {
    const s = memoryStorage();
    let cur: StoredSettings = {};
    cur = saveSetting(s, cur, "muted", true);
    cur = saveSetting(s, cur, "volume", 0.25);
    cur = saveSetting(s, cur, "reducedMotion", false);
    expect(cur).toEqual({ muted: true, volume: 0.25, reducedMotion: false });
    expect(loadSettings(s)).toEqual({ muted: true, volume: 0.25, reducedMotion: false });
  });
  it("an untouched setting stays absent, so it keeps following its default or the OS", () => {
    const s = memoryStorage();
    saveSetting(s, {}, "hum", false);
    const got = loadSettings(s);
    expect(got).toEqual({ hum: false });
    expect("highContrast" in got).toBe(false);
    expect("reducedMotion" in got).toBe(false);
  });
});
describe("stored values hold only settings (R8.25)", () => {
  it("drops unknown keys such as a domain or traffic data", () => {
    expect(
      sanitizeSettings({
        muted: true,
        domain: "tracker.example.com",
        events: [{ domain: "ads.example.net" }],
        lastQuery: "x.example.org",
      }),
    ).toEqual({ muted: true });
  });
  it("whatever is passed in, the written value has only setting names with setting types", () => {
    fc.assert(
      fc.property(
        fc.dictionary(fc.string(), fc.anything()),
        fc.constantFrom(...SETTING_NAMES),
        (junk, name) => {
          const s = memoryStorage();
          const value = name === "volume" ? 0.5 : true;
          saveSetting(s, junk as StoredSettings, name as "muted", value as boolean);
          const written = JSON.parse(s.data.get(STORAGE_KEY) ?? "{}") as Record<string, unknown>;
          for (const [k, v] of Object.entries(written)) {
            expect(SETTING_NAMES).toContain(k);
            if (k === "volume") {
              expect(typeof v).toBe("number");
              expect(v).toBeGreaterThanOrEqual(0);
              expect(v).toBeLessThanOrEqual(1);
            } else expect(typeof v).toBe("boolean");
          }
          expect([...s.data.keys()]).toEqual([STORAGE_KEY]);
        },
      ),
    );
  });
  it("clamps a stored volume into [0,1]", () => {
    expect(sanitizeSettings({ volume: 3 })).toEqual({ volume: 1 });
    expect(sanitizeSettings({ volume: -1 })).toEqual({ volume: 0 });
  });
});
