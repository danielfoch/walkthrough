import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadSource } from "./helpers/load-source.mjs";

const schema = loadSource("src/lib/db/schema.ts");
const domain = loadSource("src/lib/domain.ts");
const deps = { "@/lib/domain": domain, "@/lib/db/schema": schema };
const severity = loadSource("src/components/report/SeverityChip.tsx", deps);
const card = loadSource("src/components/report/FindingCard.tsx", { ...deps, "./SeverityChip": severity });
const lightbox = loadSource("src/components/report/Lightbox.tsx");
// Resolve the order helper only once the implementation introduces it.
let order = {};
try { order = loadSource("src/lib/finding-order.ts"); } catch {}
const { ReportBody } = loadSource("src/components/report/ReportBody.tsx", {
  ...deps, "./FindingCard": card, "./Lightbox": lightbox, "./SeverityChip": severity, "@/lib/finding-order": order,
});
const findings = [
  { id: "roof-note", section: "roof", severity: "note", orderIndex: 0 },
  { id: "electrical", section: "electrical", severity: "major", orderIndex: 1 },
  { id: "roof-safety", section: "roof", severity: "safety", orderIndex: 2 },
].map(f => ({ ...f, title: f.id, whatWeFound: "Found", whatItMeans: "Means", whatToDo: "Do" }));

test("published cards retain inspector order across sections and severity levels", () => {
  const html = renderToStaticMarkup(React.createElement(ReportBody, { findings: [...findings].reverse(), media: [] }));
  assert.deepEqual([...html.matchAll(/id="finding-([^"]+)"/g)].map(m => m[1]), ["roof-note", "electrical", "roof-safety"]);
  const sectionIds = [...html.matchAll(/id="(section-[^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(sectionIds).size, sectionIds.length, "repeated sections need unique anchors");
});

test("every attached photo is visible on a finding in the published report", () => {
  const html = renderToStaticMarkup(React.createElement(card.FindingCard, {
    finding: findings[0], index: 0, onOpenPhoto: () => {},
    media: [1, 2, 3].map(n => ({ id: `photo-${n}`, type: "image", url: `/photo-${n}.jpg`, orderIndex: n })),
  }));
  assert.deepEqual([...html.matchAll(/<img[^>]+src="([^"]+)"/g)].map(m => m[1]), ["/photo-1.jpg", "/photo-2.jpg", "/photo-3.jpg"]);
});
