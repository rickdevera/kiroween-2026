/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import {
  HALLOWEEN_DEFAULT,
  halloweenFromUrl,
  isHalloweenKey,
  resolveHalloween,
} from "../../../src/client/settings/halloween.js";
import { dialogKeyRoute } from "../../../src/client/settings/dialog.js";
import { STORAGE_KEY, loadSettings, saveSetting } from "../../../src/client/settings/storage.js";
import type { SettingsStorage } from "../../../src/client/settings/storage.js";
function memory(): SettingsStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
  };
}
describe("Halloween mode flag (R9.7, R8.25)", () => {
  it("is on by default with nothing stored and no URL parameter", () => {
    expect(HALLOWEEN_DEFAULT).toBe(true);
    expect(resolveHalloween(undefined, undefined)).toBe(true);
  });
  it("reads halloween=0 and halloween=1 from the URL; anything else is ignored", () => {
    expect(halloweenFromUrl("?halloween=0")).toBe(false);
    expect(halloweenFromUrl("?halloween=1")).toBe(true);
    expect(halloweenFromUrl("?speed=2&halloween=0")).toBe(false);
    expect(halloweenFromUrl("")).toBeUndefined();
    expect(halloweenFromUrl("?halloween=yes")).toBeUndefined();
  });
  it("property: the URL parameter overrides any stored value; else the stored value wins", () => {
    const opt = fc.option(fc.boolean(), { nil: undefined });
    fc.assert(
      fc.property(opt, opt, (url, stored) => {
        const got = resolveHalloween(url, stored);
        if (url !== undefined) expect(got).toBe(url);
        else if (stored !== undefined) expect(got).toBe(stored);
        else expect(got).toBe(true);
      }),
    );
  });
  it("h toggles; modified h does not; the dialog ignores h while it has focus (R8.21)", () => {
    expect(isHalloweenKey("h")).toBe(true);
    expect(isHalloweenKey("H")).toBe(true);
    expect(isHalloweenKey("h", { ctrl: true })).toBe(false);
    expect(isHalloweenKey("s")).toBe(false);
    expect(dialogKeyRoute("h")).toBe("ignore");
  });
  it("is stored only once the user changes it, and read back", () => {
    const s = memory();
    expect(loadSettings(s).halloween).toBeUndefined();
    expect(s.data.has(STORAGE_KEY)).toBe(false);
    saveSetting(s, {}, "halloween", false);
    expect(loadSettings(s).halloween).toBe(false);
    expect(resolveHalloween(halloweenFromUrl("?halloween=1"), loadSettings(s).halloween)).toBe(
      true,
    );
  });
});
