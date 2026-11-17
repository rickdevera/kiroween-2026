/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
import {
  detailLines,
  detailsForId,
  detailsForItem,
  summaryLines,
  topN,
  UNIDENTIFIED,
} from "./insights.js";
import type { InsightKind, InsightRecord, InsightStore } from "./insights.js";

const SECTIONS: {
  kind: InsightKind;
  title: string;
  pick: (s: InsightStore) => Map<string, number>;
}[] = [
  { kind: "domain", title: "Top blocked domains", pick: (s) => s.domains },
  { kind: "company", title: "Top tracker companies", pick: (s) => s.companies },
  { kind: "client", title: "Top client devices", pick: (s) => s.clients },
];

export interface InsightPanel {
  /** Redraw lists and summary if they changed. Safe to call every second. */
  refresh: () => void;
  /** Show the details of a zombie by event id. Returns false when no record exists for it. */
  showId: (id: string) => boolean;
}

/**
 * Insight panel (R7). Every string goes in through textContent, never innerHTML: domains and
 * client names are untrusted text. Items are buttons, so the panel works from the keyboard.
 */
export function createInsightPanel(root: HTMLElement, store: InsightStore): InsightPanel {
  const doc = root.ownerDocument;
  root.textContent = "";
  const summary = doc.createElement("p");
  summary.className = "summary";
  summary.setAttribute("aria-live", "polite");
  const lists = doc.createElement("div");
  const detail = doc.createElement("div");
  detail.className = "detail";
  detail.setAttribute("aria-live", "polite");
  root.append(summary, lists, detail);
  let signature = "";
  let summaryText = "";

  const showDetail = (r: InsightRecord | undefined): void => {
    detail.textContent = "";
    const h = doc.createElement("h2");
    h.textContent = "Zombie details";
    detail.append(h);
    if (!r) {
      const p = doc.createElement("p");
      p.textContent = "Select a zombie or a list item to see where it came from.";
      detail.append(p);
      return;
    }
    for (const line of detailLines(r)) {
      const p = doc.createElement("p");
      p.textContent = line;
      detail.append(p);
    }
  };
  showDetail(undefined);

  const refresh = (): void => {
    const text = summaryLines(store).join(" ");
    if (text !== summaryText) {
      summaryText = text;
      summary.textContent = text;
    }
    const tops = SECTIONS.map((sec) => topN(sec.pick(store), 5));
    const sig = JSON.stringify(tops);
    if (sig === signature) return;
    signature = sig;
    const active = doc.activeElement;
    const focusKey =
      active instanceof HTMLElement && lists.contains(active) ? active.dataset["key"] : undefined;
    lists.textContent = "";
    SECTIONS.forEach((sec, i) => {
      const h = doc.createElement("h2");
      h.textContent = sec.title;
      const ul = doc.createElement("ul");
      for (const e of tops[i] ?? []) {
        const li = doc.createElement("li");
        const b = doc.createElement("button");
        b.type = "button";
        b.dataset["key"] = sec.kind + ":" + e.name;
        b.textContent = (e.name === UNIDENTIFIED ? "Unidentified" : e.name) + " (" + e.count + ")";
        b.addEventListener("click", () => showDetail(detailsForItem(store, sec.kind, e.name)));
        li.append(b);
        ul.append(li);
      }
      lists.append(h, ul);
    });
    if (focusKey !== undefined) {
      for (const b of Array.from(lists.querySelectorAll<HTMLElement>("button"))) {
        if (b.dataset["key"] === focusKey) b.focus();
      }
    }
  };
  refresh();

  return {
    refresh,
    showId: (id) => {
      const r = detailsForId(store, id);
      showDetail(r);
      return r !== undefined;
    },
  };
}
