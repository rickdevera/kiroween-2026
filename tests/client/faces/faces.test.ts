/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createFaceCache, faceAt, parseManifest } from "../../../src/client/faces/faces.js";
import type { FaceEntry, FaceImage } from "../../../src/client/faces/faces.js";

const root = resolve(new URL(".", import.meta.url).pathname, "../../..");
const manifest = parseManifest(
  JSON.parse(readFileSync(resolve(root, "data/zombie-face-manifest.json"), "utf8")),
);

describe("manifest", () => {
  it("lists faces, and each file exists in data/images", () => {
    expect(manifest.length).toBeGreaterThanOrEqual(2);
    for (const f of manifest) expect(existsSync(resolve(root, "data/images", f.file))).toBe(true);
  });
  it("has unique ids", () => {
    expect(new Set(manifest.map((f) => f.id)).size).toBe(manifest.length);
  });
  it("drops malformed rows and duplicates, and survives non-manifests", () => {
    expect(parseManifest(null)).toEqual([]);
    expect(parseManifest({ faces: "x" })).toEqual([]);
    expect(
      parseManifest({
        faces: [
          { id: "a", file: "a.png" },
          { id: "a", file: "b.png" },
          { id: 3 },
          null,
          { id: "", file: "c" },
        ],
      }),
    ).toEqual([{ id: "a", file: "a.png" }]);
  });
});

describe("faceAt: launch order (R4.5, R4.6, R4.7)", () => {
  it("gives the nth launch face n mod the count, every face once in manifest order before any repeats (R4.5, R4.6)", () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.string({ minLength: 1 }), { minLength: 1, maxLength: 30 }),
        fc.nat(1000),
        (ids, start) => {
          const faces: FaceEntry[] = ids.map((id) => ({ id, file: id + ".png" }));
          const seen: string[] = [];
          for (let i = 0; i < faces.length; i++) seen.push(faceAt(start + i, faces)?.id ?? "");
          expect(new Set(seen).size).toBe(faces.length);
          expect(faceAt(start + faces.length, faces)).toBe(faceAt(start, faces));
        },
      ),
    );
    for (let i = 0; i < manifest.length; i++) expect(faceAt(i, manifest)).toBe(manifest[i]);
  });
  it("always returns an entry of the manifest, whatever the launch index (R4.7)", () => {
    fc.assert(
      fc.property(fc.integer({ min: -5, max: 100000 }), (i) => {
        expect(manifest).toContain(faceAt(i, manifest));
      }),
    );
  });
  it("returns undefined for an empty manifest, so drawing falls back (R4.7, R4.8)", () => {
    expect(faceAt(0, [])).toBeUndefined();
  });
});
describe("face cache (R4.8)", () => {
  const img = (tag: string): FaceImage => ({ width: 1, height: 1, tag }) as unknown as FaceImage;
  const faces: FaceEntry[] = [
    { id: "a", file: "a.png" },
    { id: "b", file: "b.png" },
  ];
  it("serves from the cache after preload, and loads each file once", async () => {
    const loads: string[] = [];
    const cache = createFaceCache(faces, (f) => {
      loads.push(f);
      return Promise.resolve(img(f));
    });
    await cache.preload();
    const first = cache.imageFor(0);
    expect(first).toBeDefined();
    expect(cache.imageFor(0)).toBe(first);
    expect(loads.sort()).toEqual(["a.png", "b.png"]);
  });
  it("returns undefined before preload finishes, without waiting", () => {
    const cache = createFaceCache(faces, () => new Promise(() => undefined));
    void cache.preload();
    expect(cache.imageFor(0)).toBeUndefined();
  });
  it("falls back (undefined) when a face fails to load, and the others still work", async () => {
    const cache = createFaceCache(faces, (f) =>
      f === "a.png" ? Promise.reject(new Error("404")) : Promise.resolve(img(f)),
    );
    await expect(cache.preload()).resolves.toBeUndefined();
    const picked = new Map<string, boolean>();
    for (let n = 0; n < 4; n++) {
      picked.set(faceAt(n, faces)?.id ?? "", cache.imageFor(n) !== undefined);
    }
    expect(picked.get("a")).toBe(false);
    expect(picked.get("b")).toBe(true);
  });
  it("returns undefined for a missing domain or an empty manifest", async () => {
    const cache = createFaceCache([], () => Promise.resolve(img("x")));
    await cache.preload();
    expect(cache.imageFor(undefined)).toBeUndefined();
    expect(cache.imageFor(0)).toBeUndefined();
  });
});
