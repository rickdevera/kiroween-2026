/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import type { Board } from "./board.js";
import type { BoardEvent } from "./types.js";

/** Made-up names on the reserved .example TLD. Nothing here names a real company or brand. */
const SAMPLE_ORIGINS = [
  { lat: 37.4, lon: -122.1, domain: "adtrack.example", company: "Adtrack Co", country: "US" },
  { lat: 51.5, lon: -0.1, domain: "pixelpush.example", company: "Pixel Push Ltd", country: "GB" },
  { lat: 35.7, lon: 139.7, domain: "beaconbay.example", company: "Beacon Bay", country: "JP" },
  { lat: 55.8, lon: 37.6, domain: "clickcrawl.example", company: "Click Crawl", country: "RU" },
  { lat: -23.5, lon: -46.6, domain: "statsnack.example", company: "Stat Snack", country: "BR" },
  { lat: 1.35, lon: 103.8, domain: "metricmoth.example", company: "Metric Moth", country: "SG" },
  { lat: -33.9, lon: 151.2, domain: "adtrack.example", company: "Adtrack Co", country: "AU" },
  { lat: 30.0, lon: -30.0, domain: "mystery.example", country: "Unknown" },
];
const SAMPLE_CLIENTS = ["living-room-tv", "kids-tablet", "laptop", "smart-speaker"];

/** Dev-only: feeds synthetic events to the board, with an occasional burst. */
export function startHarness(board: Pick<Board, "pushEvent">): () => void {
  let n = 0;
  const emit = (): void => {
    const o: (typeof SAMPLE_ORIGINS)[number] | undefined =
      SAMPLE_ORIGINS[Math.floor(Math.random() * SAMPLE_ORIGINS.length)];
    if (!o) return;
    n += 1;
    const client = SAMPLE_CLIENTS[Math.floor(Math.random() * SAMPLE_CLIENTS.length)];
    const ev: BoardEvent = {
      id: "dev-" + n,
      status: Math.random() < 0.7 ? "blocked" : "allowed",
      origin: { lat: o.lat, lon: o.lon },
      domain: o.domain,
      country: o.country,
    };
    if (o.company) ev.company = o.company;
    if (client) ev.client = client;
    board.pushEvent(ev);
  };
  const steady = setInterval(emit, 400);
  const burst = setInterval(() => {
    for (let i = 0; i < 400; i++) emit();
  }, 15000);
  return () => {
    clearInterval(steady);
    clearInterval(burst);
  };
}
