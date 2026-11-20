#!/usr/bin/env tsx
/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */

/**
 * Dataset build script (one-time, bundled).
 *
 * Joins two inputs into data/origins.json:
 *   - data/company-countries.json: own curated table of
 *     { company, country, city?, lat?, lon?, domains? }. For rows that join a
 *     Tracker Radar entity, `company` is the exact entity key. Rows may also be
 *     CSV-only companies whose `domains` are not in Tracker Radar.
 *   - DuckDuckGo Tracker Radar entity_map.json (fetched): entity key ->
 *     { aliases, properties: string[] of domains, displayName }.
 *
 * Output: a flat map  domain -> { company, country, lat, lon }.
 *
 * lat/lon come from the row's city coordinates (GeoNames, CC BY 4.0) when
 * both are present, else from the country centroid in the lookup below. Each
 * row's own `domains` are emitted directly, and win over the Tracker Radar
 * join for the same domain. Tracker Radar properties of a row's entity are
 * emitted with the same coordinates. Companies absent from the curated table are omitted, so their domains stay
 * unknown at runtime (R3.2). No queried domain is involved; the only network
 * call is the one Tracker Radar download.
 *
 * Tracker Radar is licensed CC BY-NC-SA 4.0 (Copyright 2020 Duck Duck Go, Inc.).
 * data/origins.json is derived from it and is gitignored.
 *
 * Exits non-zero when the output has 0 entries or fewer than MIN_ENTRIES.
 *
 * Run: npm run build:dataset
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** Minimum entries a successful build must write. Below this the build fails. */
export const MIN_ENTRIES = 100;

const TRACKER_RADAR_URL =
  "https://raw.githubusercontent.com/duckduckgo/tracker-radar/main/build-data/generated/entity_map.json";

// ---------------------------------------------------------------------------
// Country centroid lookup (ISO 3166-1 alpha-2 -> { lat, lon })
// Geographic centroids (approximate). Countries missing here are omitted.
// ---------------------------------------------------------------------------
const COUNTRY_COORDS: Record<string, { lat: number; lon: number }> = {
  AD: { lat: 42.546, lon: 1.601 },
  AE: { lat: 23.424, lon: 53.848 },
  AF: { lat: 33.939, lon: 67.71 },
  AG: { lat: 17.061, lon: -61.797 },
  AL: { lat: 41.153, lon: 20.168 },
  AM: { lat: 40.069, lon: 45.038 },
  AO: { lat: -11.202, lon: 17.874 },
  AR: { lat: -38.416, lon: -63.617 },
  AT: { lat: 47.516, lon: 14.55 },
  AU: { lat: -25.274, lon: 133.775 },
  AZ: { lat: 40.143, lon: 47.577 },
  BA: { lat: 43.916, lon: 17.679 },
  BB: { lat: 13.194, lon: -59.543 },
  BD: { lat: 23.685, lon: 90.356 },
  BE: { lat: 50.503, lon: 4.469 },
  BF: { lat: 12.364, lon: -1.562 },
  BG: { lat: 42.734, lon: 25.49 },
  BH: { lat: 25.931, lon: 50.638 },
  BI: { lat: -3.374, lon: 29.919 },
  BJ: { lat: 9.308, lon: 2.315 },
  BN: { lat: 4.536, lon: 114.728 },
  BO: { lat: -16.291, lon: -63.589 },
  BR: { lat: -14.235, lon: -51.925 },
  BS: { lat: 25.025, lon: -77.396 },
  BT: { lat: 27.515, lon: 90.434 },
  BW: { lat: -22.329, lon: 24.685 },
  BY: { lat: 53.71, lon: 27.954 },
  BZ: { lat: 17.19, lon: -88.498 },
  CA: { lat: 56.131, lon: -106.347 },
  CD: { lat: -4.034, lon: 21.759 },
  CF: { lat: 6.612, lon: 20.94 },
  CG: { lat: -0.228, lon: 15.828 },
  CH: { lat: 46.818, lon: 8.228 },
  CI: { lat: 7.54, lon: -5.547 },
  CL: { lat: -35.675, lon: -71.543 },
  CM: { lat: 3.848, lon: 11.502 },
  CN: { lat: 35.861, lon: 104.195 },
  CO: { lat: 4.571, lon: -74.297 },
  CR: { lat: 9.748, lon: -83.754 },
  CU: { lat: 21.522, lon: -77.782 },
  CV: { lat: 16.002, lon: -24.013 },
  CY: { lat: 35.127, lon: 33.43 },
  CZ: { lat: 49.818, lon: 15.473 },
  DE: { lat: 51.166, lon: 10.452 },
  DJ: { lat: 11.826, lon: 42.591 },
  DK: { lat: 56.264, lon: 9.502 },
  DM: { lat: 15.415, lon: -61.371 },
  DO: { lat: 18.736, lon: -70.163 },
  DZ: { lat: 28.034, lon: 1.659 },
  EC: { lat: -1.832, lon: -78.183 },
  EE: { lat: 58.596, lon: 25.014 },
  EG: { lat: 26.821, lon: 30.802 },
  ER: { lat: 15.179, lon: 39.782 },
  ES: { lat: 40.464, lon: -3.75 },
  ET: { lat: 9.145, lon: 40.489 },
  FI: { lat: 61.924, lon: 25.748 },
  FJ: { lat: -16.579, lon: 179.415 },
  FR: { lat: 46.228, lon: 2.214 },
  GA: { lat: -0.804, lon: 11.609 },
  GB: { lat: 55.378, lon: -3.436 },
  GD: { lat: 12.117, lon: -61.679 },
  GE: { lat: 42.316, lon: 43.357 },
  GH: { lat: 7.947, lon: -1.023 },
  GM: { lat: 13.444, lon: -15.311 },
  GN: { lat: 9.946, lon: -11.247 },
  GQ: { lat: 1.651, lon: 10.268 },
  GR: { lat: 39.075, lon: 21.824 },
  GT: { lat: 15.784, lon: -90.231 },
  GW: { lat: 11.804, lon: -15.18 },
  GY: { lat: 4.861, lon: -58.93 },
  HN: { lat: 15.2, lon: -86.242 },
  HR: { lat: 45.165, lon: 15.202 },
  HT: { lat: 18.972, lon: -72.285 },
  HU: { lat: 47.163, lon: 19.503 },
  ID: { lat: -0.79, lon: 113.922 },
  IE: { lat: 53.413, lon: -8.244 },
  IL: { lat: 31.047, lon: 34.852 },
  IN: { lat: 20.594, lon: 78.963 },
  IQ: { lat: 33.224, lon: 43.679 },
  IR: { lat: 32.428, lon: 53.688 },
  IS: { lat: 64.963, lon: -19.021 },
  IT: { lat: 41.872, lon: 12.567 },
  JM: { lat: 18.109, lon: -77.298 },
  JO: { lat: 30.586, lon: 36.238 },
  JP: { lat: 36.205, lon: 138.253 },
  KE: { lat: -0.023, lon: 37.906 },
  KG: { lat: 41.204, lon: 74.767 },
  KH: { lat: 12.566, lon: 104.991 },
  KI: { lat: -3.371, lon: -168.734 },
  KM: { lat: -11.875, lon: 43.873 },
  KN: { lat: 17.358, lon: -62.783 },
  KP: { lat: 40.34, lon: 127.511 },
  KR: { lat: 35.908, lon: 127.767 },
  KW: { lat: 29.312, lon: 47.482 },
  KZ: { lat: 48.019, lon: 66.924 },
  LA: { lat: 19.856, lon: 102.495 },
  LB: { lat: 33.855, lon: 35.862 },
  LC: { lat: 13.909, lon: -60.979 },
  LI: { lat: 47.166, lon: 9.555 },
  LK: { lat: 7.873, lon: 80.772 },
  LR: { lat: 6.428, lon: -9.429 },
  LS: { lat: -29.61, lon: 28.234 },
  LT: { lat: 55.17, lon: 23.881 },
  LU: { lat: 49.816, lon: 6.13 },
  LV: { lat: 56.879, lon: 24.604 },
  LY: { lat: 26.335, lon: 17.229 },
  MA: { lat: 31.792, lon: -7.093 },
  MC: { lat: 43.751, lon: 7.412 },
  MD: { lat: 47.412, lon: 28.37 },
  ME: { lat: 42.709, lon: 19.374 },
  MG: { lat: -18.767, lon: 46.869 },
  MH: { lat: 7.131, lon: 171.185 },
  MK: { lat: 41.608, lon: 21.746 },
  ML: { lat: 17.571, lon: -4.0 },
  MM: { lat: 21.914, lon: 95.956 },
  MN: { lat: 46.863, lon: 103.847 },
  MR: { lat: 21.007, lon: -10.941 },
  MT: { lat: 35.937, lon: 14.375 },
  MU: { lat: -20.349, lon: 57.552 },
  MV: { lat: 3.202, lon: 73.22 },
  MW: { lat: -13.254, lon: 34.302 },
  MX: { lat: 23.635, lon: -102.553 },
  MY: { lat: 4.211, lon: 101.976 },
  MZ: { lat: -18.665, lon: 35.53 },
  NA: { lat: -22.958, lon: 18.491 },
  NE: { lat: 17.608, lon: 8.082 },
  NG: { lat: 9.082, lon: 8.676 },
  NI: { lat: 12.866, lon: -85.208 },
  NL: { lat: 52.133, lon: 5.291 },
  NO: { lat: 60.472, lon: 8.469 },
  NP: { lat: 28.395, lon: 84.124 },
  NR: { lat: -0.523, lon: 166.932 },
  NZ: { lat: -40.901, lon: 174.886 },
  OM: { lat: 21.513, lon: 55.923 },
  PA: { lat: 8.538, lon: -80.783 },
  PE: { lat: -9.19, lon: -75.016 },
  PG: { lat: -6.315, lon: 143.956 },
  PH: { lat: 12.88, lon: 121.775 },
  PK: { lat: 30.376, lon: 69.345 },
  PL: { lat: 51.92, lon: 19.146 },
  PT: { lat: 39.4, lon: -8.225 },
  PW: { lat: 7.515, lon: 134.582 },
  PY: { lat: -23.443, lon: -58.444 },
  QA: { lat: 25.355, lon: 51.184 },
  RO: { lat: 45.943, lon: 24.967 },
  RS: { lat: 44.017, lon: 21.006 },
  RU: { lat: 61.524, lon: 105.319 },
  RW: { lat: -1.94, lon: 29.874 },
  SA: { lat: 23.886, lon: 45.079 },
  SB: { lat: -9.646, lon: 160.157 },
  SC: { lat: -4.68, lon: 55.492 },
  SD: { lat: 12.863, lon: 30.218 },
  SE: { lat: 60.128, lon: 18.644 },
  SG: { lat: 1.353, lon: 103.82 },
  SI: { lat: 46.152, lon: 14.995 },
  SK: { lat: 48.669, lon: 19.699 },
  SL: { lat: 8.46, lon: -11.779 },
  SM: { lat: 43.942, lon: 12.458 },
  SN: { lat: 14.497, lon: -14.453 },
  SO: { lat: 5.152, lon: 46.2 },
  SR: { lat: 3.919, lon: -56.028 },
  SS: { lat: 7.863, lon: 29.695 },
  ST: { lat: 0.187, lon: 6.613 },
  SV: { lat: 13.795, lon: -88.897 },
  SY: { lat: 34.802, lon: 38.997 },
  SZ: { lat: -26.522, lon: 31.466 },
  TD: { lat: 15.454, lon: 18.733 },
  TG: { lat: 8.619, lon: 0.825 },
  TH: { lat: 15.87, lon: 100.993 },
  TJ: { lat: 38.861, lon: 71.277 },
  TL: { lat: -8.874, lon: 125.728 },
  TM: { lat: 38.97, lon: 59.556 },
  TN: { lat: 33.887, lon: 9.538 },
  TO: { lat: -21.179, lon: -175.199 },
  TR: { lat: 38.964, lon: 35.244 },
  TT: { lat: 10.692, lon: -61.223 },
  TV: { lat: -7.109, lon: 177.65 },
  TZ: { lat: -6.369, lon: 34.889 },
  UA: { lat: 48.38, lon: 31.167 },
  UG: { lat: 1.374, lon: 32.291 },
  US: { lat: 37.09, lon: -95.713 },
  UY: { lat: -32.523, lon: -55.766 },
  UZ: { lat: 41.378, lon: 64.586 },
  VA: { lat: 41.903, lon: 12.453 },
  VC: { lat: 12.985, lon: -61.287 },
  VE: { lat: 6.424, lon: -66.59 },
  VN: { lat: 14.058, lon: 108.278 },
  VU: { lat: -15.377, lon: 166.959 },
  WS: { lat: -13.759, lon: -172.105 },
  YE: { lat: 15.553, lon: 48.516 },
  ZA: { lat: -30.559, lon: 22.938 },
  ZM: { lat: -13.133, lon: 27.849 },
  ZW: { lat: -19.015, lon: 29.155 },
};

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Real Tracker Radar entity_map.json shape: entity key -> entity. */
export type TrackerRadarEntityMap = Record<
  string,
  { aliases?: string[]; properties?: string[]; displayName?: string }
>;

/** One row of data/company-countries.json. */
export interface CompanyRow {
  company: string;
  country: string;
  city?: string;
}

export interface DatasetEntry {
  company: string;
  country: string;
  lat: number;
  lon: number;
}

// ---------------------------------------------------------------------------
// Pure build
// ---------------------------------------------------------------------------

/**
 * Builds the domain map from the curated rows and Tracker Radar entities.
 * Rows without a country, or whose country has no centroid, are omitted.
 * Coordinates are the row's city lat/lon when valid, else the country centroid.
 * Each row's own `domains` are emitted first; then Tracker Radar properties of
 * the entity whose key equals the row's company. If a domain appears twice,
 * the first one wins.
 */
export function buildOrigins(
  entityMap: TrackerRadarEntityMap,
  companies: CompanyRow[],
): Record<string, DatasetEntry> {
  const byCompany = new Map<
    string,
    { row: CompanyRow; country: string; lat: number; lon: number }
  >();
  for (const row of companies) {
    if (typeof row?.company !== "string" || typeof row?.country !== "string") continue;
    const country = row.country.toUpperCase();
    const centroid = Object.hasOwn(COUNTRY_COORDS, country) ? COUNTRY_COORDS[country] : undefined;
    if (!centroid) continue;
    const hasCity =
      typeof row.lat === "number" &&
      typeof row.lon === "number" &&
      Number.isFinite(row.lat) &&
      Number.isFinite(row.lon) &&
      Math.abs(row.lat) <= 90 &&
      Math.abs(row.lon) <= 180;
    byCompany.set(row.company, {
      row,
      country,
      lat: hasCity ? (row.lat as number) : centroid.lat,
      lon: hasCity ? (row.lon as number) : centroid.lon,
    });
  }
  const out: Record<string, DatasetEntry> = {};
  const emit = (
    domain: unknown,
    company: string,
    v: { country: string; lat: number; lon: number },
  ) => {
    if (typeof domain !== "string" || domain.length === 0) return;
    const key = domain.toLowerCase();
    if (Object.hasOwn(out, key)) return;
    out[key] = { company, country: v.country, lat: v.lat, lon: v.lon };
  };
  for (const [company, v] of byCompany) {
    for (const domain of v.row.domains ?? []) emit(domain, company, v);
  }
  for (const [entityKey, entity] of Object.entries(entityMap)) {
    const v = byCompany.get(entityKey);
    if (!v) continue;
    for (const domain of entity.properties ?? []) emit(domain, entityKey, v);
  }
  return out;
}
// ---------------------------------------------------------------------------
// Run (injectable so tests need no network)
// ---------------------------------------------------------------------------

export interface RunOptions {
  fetchEntityMap: () => Promise<TrackerRadarEntityMap>;
  companiesPath: string;
  outPath: string;
  minEntries?: number;
}

/** Builds and writes the dataset. Returns the process exit code. */
export async function run(opts: RunOptions): Promise<number> {
  const min = opts.minEntries ?? MIN_ENTRIES;
  try {
    if (!existsSync(opts.companiesPath)) {
      console.error(`Curated table not found: ${opts.companiesPath}`);
      return 1;
    }
    const companies = JSON.parse(readFileSync(opts.companiesPath, "utf-8")) as CompanyRow[];
    const output = buildOrigins(await opts.fetchEntityMap(), companies);
    const count = Object.keys(output).length;
    if (count === 0 || count < min) {
      console.error(`build-dataset: ${count} entries, minimum is ${min}. Nothing written.`);
      return 1;
    }
    mkdirSync(dirname(opts.outPath), { recursive: true });
    writeFileSync(opts.outPath, JSON.stringify(output, null, 2) + "\n", "utf-8");
    console.log(`Wrote ${count} entries to ${opts.outPath}`);
    return 0;
  } catch (err) {
    console.error("build-dataset failed:", err);
    return 1;
  }
}

async function fetchEntityMap(): Promise<TrackerRadarEntityMap> {
  console.log(`Fetching: ${TRACKER_RADAR_URL}`);
  const res = await fetch(TRACKER_RADAR_URL);
  if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText} - ${TRACKER_RADAR_URL}`);
  return (await res.json()) as TrackerRadarEntityMap;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  process.exit(
    await run({
      fetchEntityMap,
      companiesPath: resolve(root, "data", "company-countries.json"),
      outPath: resolve(root, "data", "origins.json"),
    }),
  );
}
