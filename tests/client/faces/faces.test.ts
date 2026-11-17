/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  createFaceCache,
  hashDomain,
  parseManifest,
  selectFace,
} from "../../../src/client/faces/faces.js";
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

describe("selectFace (R4.5-R4.7)", () => {
  it("same domain gives the same face", () => {
    fc.assert(
      fc.property(fc.domain(), (d) => {
        expect(selectFace(d, manifest)).toBe(selectFace(d, manifest));
      }),
    );
  });
  it("is stable across sessions: pinned hash values never change", () => {
    expect(hashDomain("")).toBe(2166136261);
    expect(hashDomain("example.com")).toBe(1125968678);
    expect(hashDomain("doubleclick.net")).toBe(1783973645);
  });
  it("always returns an entry of the manifest, for any string and any manifest size", () => {
    fc.assert(
      fc.property(fc.string(), (d) => {
        const face = selectFace(d, manifest);
        expect(face).toBeDefined();
        expect(manifest).toContain(face);
      }),
    );
    fc.assert(
      fc.property(
        fc.string(),
        fc.uniqueArray(fc.string({ minLength: 1 }), { minLength: 1, maxLength: 30 }),
        (d, ids) => {
          const faces: FaceEntry[] = ids.map((id) => ({ id, file: id + ".png" }));
          expect(faces).toContain(selectFace(d, faces));
        },
      ),
    );
  });
  it("spreads domains across the set (loose bound)", () => {
    fc.assert(
      fc.property(fc.uniqueArray(fc.domain(), { minLength: 300, maxLength: 400 }), (domains) => {
        const counts = new Map<string, number>();
        for (const d of domains) {
          const id = selectFace(d, manifest)?.id ?? "";
          counts.set(id, (counts.get(id) ?? 0) + 1);
        }
        expect(counts.size).toBeGreaterThanOrEqual(Math.ceil(manifest.length / 2));
        for (const n of counts.values()) expect(n).toBeLessThan(domains.length * 0.5);
      }),
      { numRuns: 25 },
    );
  });
  it("returns undefined for an empty manifest", () => {
    expect(selectFace("example.com", [])).toBeUndefined();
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
    const first = cache.imageFor("example.com");
    expect(first).toBeDefined();
    expect(cache.imageFor("example.com")).toBe(first);
    expect(loads.sort()).toEqual(["a.png", "b.png"]);
  });
  it("returns undefined before preload finishes, without waiting", () => {
    const cache = createFaceCache(faces, () => new Promise(() => undefined));
    void cache.preload();
    expect(cache.imageFor("example.com")).toBeUndefined();
  });
  it("falls back (undefined) when a face fails to load, and the others still work", async () => {
    const cache = createFaceCache(faces, (f) =>
      f === "a.png" ? Promise.reject(new Error("404")) : Promise.resolve(img(f)),
    );
    await expect(cache.preload()).resolves.toBeUndefined();
    const picked = new Map<string, boolean>();
    for (let n = 0; n < 40; n++) {
      const d = "site" + n + ".com";
      const face = selectFace(d, faces);
      picked.set(face?.id ?? "", cache.imageFor(d) !== undefined);
    }
    expect(picked.get("a")).toBe(false);
    expect(picked.get("b")).toBe(true);
  });
  it("returns undefined for a missing domain or an empty manifest", async () => {
    const cache = createFaceCache([], () => Promise.resolve(img("x")));
    await cache.preload();
    expect(cache.imageFor(undefined)).toBeUndefined();
    expect(cache.imageFor("example.com")).toBeUndefined();
  });
});
