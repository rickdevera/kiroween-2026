/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */

/**
 * Backend entry point — Phase 1 stub.
 *
 * Instantiates the data source (live Pi-hole or demo) and logs events to
 * stdout. The event stream (SSE) and HTTP server are Phase 2+ work.
 */

import { PiholeQueryClient } from "./pihole/client.js";
import { DemoSource } from "./demo/source.js";

const PIHOLE_URL = process.env["PIHOLE_URL"] ?? "";
const PIHOLE_PASSWORD = process.env["PIHOLE_PASSWORD"] ?? "";
const DEMO_MODE = process.env["DEMO_MODE"] === "true";

if (DEMO_MODE || !PIHOLE_URL) {
  console.warn("[server] Starting in DEMO MODE — no Pi-hole configured.");
  const demo = new DemoSource({ intervalMs: 1000 });
  demo.onEvent((event) => {
    console.warn("[demo]", JSON.stringify(event));
  });
  demo.start();
} else {
  const client = new PiholeQueryClient({
    baseUrl: PIHOLE_URL,
    password: PIHOLE_PASSWORD,
  });

  const authResult = await client.checkAuth();
  if (!authResult.ok) {
    console.error("[server] Pi-hole auth failed:", authResult.error.message);
    process.exit(1);
  }

  console.warn("[server] Pi-hole auth OK. Starting poll loop.");
  let cursor = Date.now() - 60_000; // start from 1 minute ago

  setInterval(async () => {
    const result = await client.pollSince(cursor);
    if (!result.ok) {
      console.error("[server] Poll error:", result.error.message);
      return;
    }
    for (const event of result.value) {
      console.warn("[live]", JSON.stringify(event));
      cursor = Math.max(cursor, event.time + 1);
    }
  }, 5_000);
}
