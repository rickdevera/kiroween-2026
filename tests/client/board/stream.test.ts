/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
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
  mode: "replay",
};

describe("parseStreamMessage", () => {
  it("maps a payload to a board event and mode", () => {
    const m = parseStreamMessage(JSON.stringify(good));
    expect(m?.mode).toBe("replay");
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
    expect(parseStreamMessage(JSON.stringify({ ...good, mode: "live" }))?.mode).toBe("live");
    expect(parseStreamMessage(JSON.stringify({ ...good, status: "other" }))).toBeUndefined();
    expect(
      parseStreamMessage(JSON.stringify({ ...good, origin: { lat: 91, lon: 0 } })),
    ).toBeUndefined();
  });
  it("reads time and speed when present and valid", () => {
    const m = parseStreamMessage(JSON.stringify({ ...good, mode: "replay", speed: 20 }));
    expect(m?.time).toBe(1);
    expect(m?.speed).toBe(20);
    const plain = parseStreamMessage(JSON.stringify(good));
    expect(plain?.time).toBe(1);
    expect(plain && "speed" in plain).toBe(false);
    for (const speed of [0, -2, "20", null]) {
      const bad = parseStreamMessage(JSON.stringify({ ...good, speed }));
      expect(bad && "speed" in bad).toBe(false);
    }
    const noTime = parseStreamMessage(JSON.stringify({ ...good, time: "x" }));
    expect(noTime && "time" in noTime).toBe(false);
  });
  it("reads passShiftMs only when it is a number above 0 (R2.12)", () => {
    const m = parseStreamMessage(JSON.stringify({ ...good, speed: 2, passShiftMs: 5000 }));
    expect(m?.passShiftMs).toBe(5000);
    for (const passShiftMs of [0, -1, "5000", null]) {
      const bad = parseStreamMessage(JSON.stringify({ ...good, speed: 2, passShiftMs }));
      expect(bad && "passShiftMs" in bad).toBe(false);
    }
  });
  it("never throws on arbitrary text (property)", () => {
    fc.assert(fc.property(fc.string(), (s) => void parseStreamMessage(s)));
  });
  it('rejects the removed "demo" mode like any unknown mode (R2.2)', () => {
    expect(parseStreamMessage(JSON.stringify({ ...good, mode: "demo" }))).toBeUndefined();
    expect(
      parseStreamMessage(JSON.stringify({ ...good, mode: "demo", speed: 20 })),
    ).toBeUndefined();
  });
});

describe("modeLabel", () => {
  it("labels replay, not live (R2.2)", () => {
    expect(modeLabel("replay")).toBe("REPLAY");
    expect(modeLabel("live")).toBeNull();
  });
  it("shows the speed beside the label when above 1 (R2.7)", () => {
    expect(modeLabel("replay", 20)).toBe("REPLAY 20x");
    expect(modeLabel("replay", 2.5)).toBe("REPLAY 2.5x");
    expect(modeLabel("replay", 1)).toBe("REPLAY");
    expect(modeLabel("replay", 0.5)).toBe("REPLAY");
    expect(modeLabel("live", 20)).toBeNull();
  });
  it("yields only REPLAY labels or none, never a DEMO label (property)", () => {
    fc.assert(
      fc.property(
        fc.constantFrom("live", "replay", "demo"),
        fc.option(fc.double({ noNaN: true }), { nil: undefined }),
        (mode, speed) => {
          const label = modeLabel(mode as "live" | "replay", speed);
          expect(label === null || label.startsWith("REPLAY")).toBe(true);
          expect(label ?? "").not.toContain("DEMO");
        },
      ),
    );
  });
});

describe("streamUrl", () => {
  it("uses the page host and port 3000", () => {
    expect(streamUrl({ protocol: "http:", hostname: "pi.local" })).toBe(
      "http://pi.local:3000/events",
    );
  });
});
