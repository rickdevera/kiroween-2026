/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import manifestUrl from "../../../data/zombie-face-manifest.json?url";
import { createFaceCache, parseManifest } from "./faces.js";
import type { FaceCache, FaceImage } from "./faces.js";

/** Face PNG URLs by file name. Vite resolves these at build time from data/images/. */
const imageUrls = import.meta.glob("../../../data/images/*.png", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;

const urlByFile = new Map<string, string>(
  Object.entries(imageUrls).map(([path, url]) => [path.slice(path.lastIndexOf("/") + 1), url]),
);

function loadImage(file: string): Promise<FaceImage> {
  const url = urlByFile.get(file);
  if (!url) return Promise.reject(new Error("no asset for " + file));
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("face failed to load: " + file));
    img.src = url;
  });
}

/**
 * Read the manifest and start preloading every face. Resolves once loading has settled. If the
 * manifest cannot be read the cache is empty and every launch uses the default face.
 */
export async function createBrowserFaceCache(): Promise<FaceCache> {
  let faces = parseManifest(null);
  try {
    const res = await fetch(manifestUrl);
    if (res.ok) faces = parseManifest(await res.json());
  } catch {
    /* default face for everything */
  }
  const cache = createFaceCache(faces, loadImage);
  await cache.preload();
  return cache;
}
