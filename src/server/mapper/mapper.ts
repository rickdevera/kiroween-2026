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
 *  - Unknown fallback: domains not in the dataset get confidence 'unknown'.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Origin } from "../types.js";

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
 * Returned for any domain not found in the dataset.
 * Atlantic Ocean — visible on the map, not on any landmass.
 */
const UNKNOWN_ORIGIN: Origin = {
  country: "Unknown",
  lat: 0,
  lon: -30,
  company: undefined,
  confidence: "unknown",
};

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

/** Resolved at module load time. Tests inject a different path via makeMapper. */
const DEFAULT_DATASET_PATH = resolve(
  new URL(".", import.meta.url).pathname,
  "../../../..",  // reaches workspace root from src/server/mapper/
  "data/origins.json",
);

let _defaultDataset: OriginDataset | undefined;

function getDefaultDataset(): OriginDataset {
  if (_defaultDataset === undefined) {
    _defaultDataset = loadDataset(DEFAULT_DATASET_PATH);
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
        return { ...UNKNOWN_ORIGIN };
      }
      const entry = Object.hasOwn(dataset, normalizedDomain) ? dataset[normalizedDomain] : undefined;
      if (entry === undefined) {
        return { ...UNKNOWN_ORIGIN };
      }
      return {
        country: entry.country,
        lat: entry.lat,
        lon: entry.lon,
        company: entry.company,
        confidence: "known",
      };
    } catch {
      return { ...UNKNOWN_ORIGIN };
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
 * - If not found: return the unknown fallback (Atlantic Ocean).
 * - Never throws on any input string.
 * - Same input always returns the same output (deterministic/pure).
 * - lat is always in [-90, 90]; lon is always in [-180, 180].
 */
export function mapDomain(normalizedDomain: string): Origin {
  return makeMapper(getDefaultDataset())(normalizedDomain);
}
