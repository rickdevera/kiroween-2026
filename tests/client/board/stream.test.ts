/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { parseStreamMessage, modeLabel, streamUrl } from "../../../src/client/board/stream.js";

const good = {
  id: "a",
  time: 1,
  domain: "doubleclick.net",
  client: "c",
  status: "blocked",
  origin: { country: "US", lat: 10, lon: 20, company: "Google", confidence: "known" },
  mode: "demo",
};

describe("parseStreamMessage", () => {
  it("maps a payload to a board event and mode", () => {
    const m = parseStreamMessage(JSON.stringify(good));
    expect(m?.mode).toBe("demo");
    expect(m?.event).toEqual({
      id: "a",
      status: "blocked",
      origin: { lat: 10, lon: 20 },
      domain: "doubleclick.net",
      client: "c",
      company: "Google",
      country: "US",
    });
  });
  it("rejects bad JSON, missing mode, bad status and out-of-range coordinates", () => {
    expect(parseStreamMessage("{")).toBeUndefined();
    expect(parseStreamMessage("[]")).toBeUndefined();
    expect(parseStreamMessage(JSON.stringify({ ...good, mode: undefined }))).toBeUndefined();
    expect(parseStreamMessage(JSON.stringify({ ...good, mode: "x" }))).toBeUndefined();
    expect(parseStreamMessage(JSON.stringify({ ...good, status: "other" }))).toBeUndefined();
    expect(
      parseStreamMessage(JSON.stringify({ ...good, origin: { lat: 91, lon: 0 } })),
    ).toBeUndefined();
  });
  it("never throws on arbitrary text (property)", () => {
    fc.assert(fc.property(fc.string(), (s) => void parseStreamMessage(s)));
  });
});

describe("modeLabel", () => {
  it("labels demo and replay, not live", () => {
    expect(modeLabel("demo")).toBe("DEMO MODE");
    expect(modeLabel("replay")).toBe("REPLAY");
    expect(modeLabel("live")).toBeNull();
  });
});

describe("streamUrl", () => {
  it("uses the page host and port 3000", () => {
    expect(streamUrl({ protocol: "http:", hostname: "pi.local" })).toBe(
      "http://pi.local:3000/events",
    );
  });
});
