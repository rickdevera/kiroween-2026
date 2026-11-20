/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
/**
 * Tests for scripts/build-dataset.ts. No network: the entity map is a small
 * fixture in the real Tracker Radar entity_map.json shape.
 */
import { mkdtempSync, readFileSync, existsSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  MIN_ENTRIES,
  buildOrigins,
  run,
  type CompanyRow,
  type TrackerRadarEntityMap,
} from "../../scripts/build-dataset.js";

const ENTITY_MAP: TrackerRadarEntityMap = {
  "Pendo.io, Inc.": {
    aliases: ["Pendo.io, Inc."],
    properties: ["pendo.io", "Pendo-CDN.com"],
    displayName: "Pendo",
  },
  "Criteo SA": {
    aliases: ["Criteo SA"],
    properties: ["criteo.com", "criteo.net"],
    displayName: "Criteo",
  },
  "Unlisted Ads Ltd": {
    aliases: ["Unlisted Ads Ltd"],
    properties: ["unlisted.example"],
    displayName: "Unlisted",
  },
  "Nowhere Inc": {
    aliases: ["Nowhere Inc"],
    properties: ["nowhere.example"],
    displayName: "Nowhere",
  },
};

const COMPANIES: CompanyRow[] = [
  { company: "Pendo.io, Inc.", country: "US", city: "Raleigh" },
  { company: "Criteo SA", country: "FR", city: "Paris" },
  { company: "Nowhere Inc", country: "ZZ", city: "" },
  { company: "No Entity Co", country: "US", city: "" },
];

describe("buildOrigins", () => {
  it("joins curated rows with entity domains using the existing entry shape", () => {
    const out = buildOrigins(ENTITY_MAP, COMPANIES);
    expect(out["pendo.io"]).toEqual({
      company: "Pendo.io, Inc.",
      country: "US",
      lat: 37.09,
      lon: -95.713,
    });
    expect(out["pendo-cdn.com"]?.company).toBe("Pendo.io, Inc.");
    expect(out["criteo.net"]).toMatchObject({ company: "Criteo SA", country: "FR" });
  });

  it("omits companies not in the curated table", () => {
    const out = buildOrigins(ENTITY_MAP, COMPANIES);
    expect(out["unlisted.example"]).toBeUndefined();
  });

  it("omits rows whose country has no centroid and rows with no entity", () => {
    const out = buildOrigins(ENTITY_MAP, COMPANIES);
    expect(out["nowhere.example"]).toBeUndefined();
    expect(Object.keys(out).sort()).toEqual(
      ["criteo.com", "criteo.net", "pendo-cdn.com", "pendo.io"].sort(),
    );
  });

  it("does not carry city, domains or confidence into entries", () => {
    const out = buildOrigins(ENTITY_MAP, COMPANIES);
    expect(Object.keys(out["pendo.io"] ?? {}).sort()).toEqual(["company", "country", "lat", "lon"]);
  });
});

describe("buildOrigins city coordinates and table domains", () => {
  const MAP: TrackerRadarEntityMap = {
    "Apple Inc.": { properties: ["apple.com", "icloud.com"] },
    "Amazon Technologies, Inc.": { properties: ["amazon.com"] },
    "Blank City Co": { properties: ["blank.example"] },
  };
  const ROWS: CompanyRow[] = [
    {
      company: "Apple Inc.",
      country: "US",
      city: "Cupertino",
      lat: 37.323,
      lon: -122.03218,
      domains: ["apple.com"],
    },
    {
      company: "Amazon Technologies, Inc.",
      country: "US",
      city: "Seattle",
      lat: 47.60621,
      lon: -122.33207,
    },
    { company: "Blank City Co", country: "US", city: "" },
    {
      company: "LiveIntent",
      country: "US",
      city: "New York",
      lat: 40.71427,
      lon: -74.00597,
      domains: ["liadm.com"],
    },
    { company: "No Country Co", country: "", domains: ["nocountry.example"] },
  ];
  it("uses the city coordinates over the country centroid", () => {
    const out = buildOrigins(MAP, ROWS);
    expect(out["apple.com"]).toEqual({
      company: "Apple Inc.",
      country: "US",
      lat: 37.323,
      lon: -122.03218,
    });
    expect(out["icloud.com"]).toMatchObject({ lat: 37.323, lon: -122.03218 });
  });
  it("falls back to the country centroid when the row has no city coordinates", () => {
    const out = buildOrigins(MAP, ROWS);
    expect(out["blank.example"]).toMatchObject({ lat: 37.09, lon: -95.713 });
  });
  it("gives two US companies different coordinates", () => {
    const out = buildOrigins(MAP, ROWS);
    const a = out["apple.com"];
    const b = out["amazon.com"];
    expect(a).toBeDefined();
    expect(b).toBeDefined();
    expect([a?.lat, a?.lon]).not.toEqual([b?.lat, b?.lon]);
  });
  it("emits a table-only domain that Tracker Radar lacks", () => {
    const out = buildOrigins(MAP, ROWS);
    expect(out["liadm.com"]).toEqual({
      company: "LiveIntent",
      country: "US",
      lat: 40.71427,
      lon: -74.00597,
    });
  });
  it("emits nothing for a row without a country", () => {
    const out = buildOrigins(MAP, ROWS);
    expect(out["nocountry.example"]).toBeUndefined();
  });
  it("ignores non-finite or out-of-range city coordinates", () => {
    const out = buildOrigins(MAP, [{ company: "Blank City Co", country: "US", lat: 999, lon: 0 }]);
    expect(out["blank.example"]).toMatchObject({ lat: 37.09, lon: -95.713 });
  });
});
describe("run", () => {
  let dir: string;
  let companiesPath: string;
  let outPath: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "zwacs-build-"));
    companiesPath = join(dir, "company-countries.json");
    outPath = join(dir, "out", "origins.json");
    writeFileSync(companiesPath, JSON.stringify(COMPANIES));
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(dir, { recursive: true, force: true });
  });

  it("returns 0 and writes the file when entries meet the minimum", async () => {
    const code = await run({
      fetchEntityMap: async () => ENTITY_MAP,
      companiesPath,
      outPath,
      minEntries: 4,
    });
    expect(code).toBe(0);
    expect(Object.keys(JSON.parse(readFileSync(outPath, "utf-8")))).toHaveLength(4);
  });

  it("returns non-zero and writes nothing for 0 entries", async () => {
    const code = await run({
      fetchEntityMap: async () => ({}),
      companiesPath,
      outPath,
      minEntries: 0,
    });
    expect(code).not.toBe(0);
    expect(existsSync(outPath)).toBe(false);
  });

  it("returns non-zero and writes nothing below the minimum", async () => {
    const code = await run({
      fetchEntityMap: async () => ENTITY_MAP,
      companiesPath,
      outPath,
      minEntries: 5,
    });
    expect(code).not.toBe(0);
    expect(existsSync(outPath)).toBe(false);
  });

  it("applies the default minimum to a small fixture", async () => {
    expect(MIN_ENTRIES).toBeGreaterThan(4);
    const code = await run({ fetchEntityMap: async () => ENTITY_MAP, companiesPath, outPath });
    expect(code).not.toBe(0);
  });

  it("returns non-zero when the fetch fails", async () => {
    const code = await run({
      fetchEntityMap: async () => {
        throw new Error("offline");
      },
      companiesPath,
      outPath,
    });
    expect(code).not.toBe(0);
  });
});
