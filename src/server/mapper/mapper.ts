/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */

/**
 * Origin mapper (Component 3, R3.1–R3.5).
 *
 * Maps a normalized domain to its geographic origin using an in-memory
 * dataset loaded from data/origins.json (or the example file in tests).
 *
 * Invariants (verified by property-based tests):
 *  - Deterministic: same input always returns the same output.
 *  - Valid coordinates: lat ∈ [-90, 90], lon ∈ [-180, 180].
 *  - Never throws: no input string causes an exception.
 *  - Unknown fallback: domains not in the dataset get confidence 'unknown' and
 *    land on one of 8 fixed land points (R3.2), picked by an FNV-1a hash.
 *
 * Privacy (R1.5): no network call, and no domain is ever logged.
 */

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Origin } from "../types.js";
import { fnv1a32 } from "./hash.js";

// ---------------------------------------------------------------------------
// Dataset shape
// ---------------------------------------------------------------------------

/** One row in the origins dataset. */
interface DatasetEntry {
  company: string;
  country: string;
  lat: number;
  lon: number;
}

/** The full dataset map: normalized domain → entry. */
type OriginDataset = Record<string, DatasetEntry>;

// ---------------------------------------------------------------------------
// Fallback
// ---------------------------------------------------------------------------
/**
 * Land fallback points for unknown domains, in the order listed in R3.2.
 * None is at or near the house (39.8, -98.6).
 */
export const FALLBACK_POINTS: ReadonlyArray<{ readonly lat: number; readonly lon: number }> = [
  { lat: 56.0, lon: -106.0 }, // North America (central Canada)
  { lat: -10.0, lon: -55.0 }, // South America (interior Brazil)
  { lat: 51.0, lon: 10.0 }, // Europe (Germany)
  { lat: 8.0, lon: 20.0 }, // Africa (Central Africa)
  { lat: 60.0, lon: 90.0 }, // Russia (Siberia)
  { lat: 35.0, lon: 103.0 }, // China (central China)
  { lat: 22.0, lon: 79.0 }, // India (central India)
  { lat: -25.0, lon: 134.0 }, // Oceania (central Australia)
];

/** Builds an unknown origin at the given fallback point. */
function unknownAt(index: number): Origin {
  const point = FALLBACK_POINTS[index] ?? FALLBACK_POINTS[0]!;
  return { country: "Unknown", lat: point.lat, lon: point.lon, confidence: "unknown" };
}

/**
 * Unknown origin for a normalized domain: FNV-1a (32-bit) of the domain,
 * modulo the number of fallback points. A non-string input gets the first
 * point, so every unknown result is one of FALLBACK_POINTS.
 */
export function unknownOrigin(normalizedDomain: unknown): Origin {
  try {
    if (typeof normalizedDomain !== "string") return unknownAt(0);
    return unknownAt(fnv1a32(normalizedDomain) % FALLBACK_POINTS.length);
  } catch {
    return unknownAt(0);
  }
}

// ---------------------------------------------------------------------------
// Dataset loader
// ---------------------------------------------------------------------------

/**
 * Loads and parses the origins dataset from the given file path.
 * Returns an empty object if the file is missing or malformed, so the mapper
 * can still run (every domain becomes 'unknown').
 */
export function loadDataset(filePath: string): OriginDataset {
  try {
    const raw = readFileSync(filePath, "utf-8");
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return {};
    }
    return parsed as OriginDataset;
  } catch {
    return {};
  }
}

// ---------------------------------------------------------------------------
// Module-level dataset — loaded once from the default path
// ---------------------------------------------------------------------------

/** Repository root, reached from src/server/mapper/ (or dist/server/mapper/). */
const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

/** Default dataset path: <repo>/data/origins.json. */
export const DEFAULT_DATASET_PATH = resolve(REPO_ROOT, "data", "origins.json");

/**
 * Returns the dataset path: ORIGINS_FILE when set (resolved against the
 * working directory), else DEFAULT_DATASET_PATH.
 */
export function resolveDatasetPath(env: NodeJS.ProcessEnv = process.env): string {
  const override = env["ORIGINS_FILE"];
  return override ? resolve(override) : DEFAULT_DATASET_PATH;
}

let _defaultDataset: OriginDataset | undefined;
function getDefaultDataset(): OriginDataset {
  if (_defaultDataset === undefined) {
    const path = resolveDatasetPath();
    _defaultDataset = loadDataset(path);
    // One startup line: entry count and path. Never a domain.
    console.warn(
      `[mapper] Loaded ${Object.keys(_defaultDataset).length} origin entries from ${path}`,
    );
  }
  return _defaultDataset;
}

// ---------------------------------------------------------------------------
// Mapper factory
// ---------------------------------------------------------------------------

/**
 * Returns a mapper function backed by the given dataset.
 * Use this in tests to inject data/origins.json.example (or any fixture).
 */
export function makeMapper(dataset: OriginDataset): (normalizedDomain: string) => Origin {
  return function mapDomain(normalizedDomain: string): Origin {
    try {
      if (typeof normalizedDomain !== "string") {
        return unknownOrigin(normalizedDomain);
      }
      const entry = Object.hasOwn(dataset, normalizedDomain)
        ? dataset[normalizedDomain]
        : undefined;
      if (entry === undefined) {
        return unknownOrigin(normalizedDomain);
      }
      return {
        country: entry.country,
        lat: entry.lat,
        lon: entry.lon,
        company: entry.company,
        confidence: "known",
      };
    } catch {
      return unknownOrigin(normalizedDomain);
    }
  };
}

// ---------------------------------------------------------------------------
// Default export — uses the module-level dataset
// ---------------------------------------------------------------------------

/**
 * Maps a normalized domain (output of `normalizeDomain`) to an Origin.
 *
 * Rules:
 * - Accept a normalized domain. Do not normalize inside this function.
 * - If found in the dataset: return { country, lat, lon, company, confidence: 'known' }.
 * - If not found: return an unknown origin at one of the 8 land fallback
 *   points (R3.2), chosen by FNV-1a hash of the domain.
 * - Never throws on any input string.
 * - Same input always returns the same output (deterministic/pure).
 * - lat is always in [-90, 90]; lon is always in [-180, 180].
 */
export function mapDomain(normalizedDomain: string): Origin {
  return makeMapper(getDefaultDataset())(normalizedDomain);
}
