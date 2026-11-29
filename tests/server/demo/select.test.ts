/**
 * Copyright (c) 2026 Richard Devera
 * SPDX-License-Identifier: MIT
 */
/**
 * Source rule at startup (R2.1): REPLAY_FILE, else PIHOLE_URL live, else the bundled dataset,
 * else the synthetic generator. Mode and speed per source (R2.2, R2.7). Inputs are built here;
 * no file under data/ is read.
 */
import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { selectSource, sourceMode, sourceSendsSpeed } from "../../../src/server/demo/select.js";

describe("selectSource (R2.1)", () => {
  it("REPLAY_FILE set replays that file, whatever PIHOLE_URL and the dataset are", () => {
    for (const piholeUrl of ["", "http://pihole.example"]) {
      for (const datasetLoaded of [true, false]) {
        expect(selectSource({ replayFile: "cap.jsonl", piholeUrl, datasetLoaded })).toBe("file");
      }
    }
  });
  it("PIHOLE_URL set and no REPLAY_FILE is live, with or without a dataset", () => {
    for (const datasetLoaded of [true, false]) {
      expect(
        selectSource({ replayFile: "", piholeUrl: "http://pihole.example", datasetLoaded }),
      ).toBe("live");
    }
  });
  it("neither set replays the bundled dataset when it loaded", () => {
    expect(selectSource({ replayFile: "", piholeUrl: "", datasetLoaded: true })).toBe("dataset");
  });
  it("neither set and no usable dataset falls back to the synthetic generator", () => {
    expect(selectSource({ replayFile: "", piholeUrl: "", datasetLoaded: false })).toBe("synthetic");
  });
  it("treats an undefined value as unset", () => {
    expect(selectSource({ datasetLoaded: true })).toBe("dataset");
    expect(
      selectSource({ piholeUrl: undefined, replayFile: undefined, datasetLoaded: false }),
    ).toBe("synthetic");
  });
  it("follows the rule for any inputs (property)", () => {
    fc.assert(
      fc.property(
        fc.option(fc.string(), { nil: undefined }),
        fc.option(fc.string(), { nil: undefined }),
        fc.boolean(),
        (replayFile, piholeUrl, datasetLoaded) => {
          const kind = selectSource({ replayFile, piholeUrl, datasetLoaded });
          const expected = replayFile
            ? "file"
            : piholeUrl
              ? "live"
              : datasetLoaded
                ? "dataset"
                : "synthetic";
          expect(kind).toBe(expected);
        },
      ),
    );
  });
});

describe("sourceMode and sourceSendsSpeed (R2.2, R2.7)", () => {
  it("only live is live; the file, the dataset and the synthetic generator are replay", () => {
    expect(sourceMode("live")).toBe("live");
    expect(sourceMode("file")).toBe("replay");
    expect(sourceMode("dataset")).toBe("replay");
    expect(sourceMode("synthetic")).toBe("replay");
  });
  it("sends speed for file replays only", () => {
    expect(sourceSendsSpeed("file")).toBe(true);
    expect(sourceSendsSpeed("dataset")).toBe(true);
    expect(sourceSendsSpeed("synthetic")).toBe(false);
    expect(sourceSendsSpeed("live")).toBe(false);
  });
});
