/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
/** One zombie face in the manifest. Code never hardcodes file names; it reads these entries. */
export interface FaceEntry {
  id: string;
  file: string;
}

/**
 * Parse manifest JSON. Drops malformed rows and duplicate ids so selectFace only ever returns a
 * well-formed entry. Returns an empty list for anything that is not a manifest.
 */
export function parseManifest(raw: unknown): FaceEntry[] {
  const rows = (raw as { faces?: unknown } | null)?.faces;
  if (!Array.isArray(rows)) return [];
  const seen = new Set<string>();
  const out: FaceEntry[] = [];
  for (const r of rows as unknown[]) {
    const row = r as { id?: unknown; file?: unknown } | null;
    if (typeof row?.id !== "string" || typeof row.file !== "string") continue;
    if (row.id === "" || row.file === "" || seen.has(row.id)) continue;
    seen.add(row.id);
    out.push({ id: row.id, file: row.file });
  }
  return out;
}

/**
 * FNV-1a, 32 bit. Fixed constants and no seed, so the same string hashes the same in every
 * session and on every restart (R4.6). It never reads Math.random.
 */
export function hashDomain(domain: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < domain.length; i++) {
    h ^= domain.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * Pick the face for a normalized domain: hash, then modulo the manifest size (R4.5, R4.6).
 * The result is always an element of `faces` (R4.7). Returns undefined only for an empty manifest.
 */
export function selectFace(
  normalizedDomain: string,
  faces: readonly FaceEntry[],
): FaceEntry | undefined {
  if (faces.length === 0) return undefined;
  return faces[hashDomain(normalizedDomain) % faces.length];
}

/** What a launch draws: a loaded image, or undefined to draw the default face. */
export type FaceImage = CanvasImageSource & { width: number; height: number };

export interface FaceCache {
  /** Load every face once. Never rejects: a failed image is just left out of the cache. */
  preload: () => Promise<void>;
  /**
   * Image for a domain, from the cache only. Undefined when the domain has no face, the image is
   * still loading, or it failed to load. The caller then draws the default face. Never waits.
   */
  imageFor: (normalizedDomain: string | undefined) => FaceImage | undefined;
}

/**
 * Face cache over a manifest. `load` is injected: the browser passes an Image loader, tests pass
 * a stub. A load that throws or rejects falls back to the default face (R4.8).
 */
export function createFaceCache(
  faces: readonly FaceEntry[],
  load: (file: string) => Promise<FaceImage>,
): FaceCache {
  const images = new Map<string, FaceImage>();
  return {
    preload: async () => {
      await Promise.all(
        faces.map(async (f) => {
          try {
            images.set(f.id, await load(f.file));
          } catch {
            /* default face stands in for this one */
          }
        }),
      );
    },
    imageFor: (domain) => {
      if (domain === undefined) return undefined;
      const face = selectFace(domain, faces);
      return face ? images.get(face.id) : undefined;
    },
  };
}
