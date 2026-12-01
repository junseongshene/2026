// Verifies the evidence layer: every 1984 quote is verbatim at its line, every cited reference exists,
// and unverified references never carry a printed figure. Run: node scripts/check-sources.mjs
import { createRequire } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("..", import.meta.url));
const devices = require(root + "story/devices.js");
const refs = require(root + "story/references.js");
const chapters = existsSync(root + "story/chapters.js") ? require(root + "story/chapters.js") : [];
const text = readFileSync(root + "1984.txt", "utf8").split(/\r?\n/);
const norm = (s) => s.replace(/\s+/g, " ").trim();
let bad = 0;
const fail = (m) => { bad += 1; console.error("✗ " + m); };

for (const d of devices) {
  const win = norm(text.slice(Math.max(0, d.line - 2), d.line + 9).join(" "));
  if (!win.includes(norm(d.quote))) fail(`quote "${d.id}" not found near 1984.txt line ${d.line}`);
}
console.log(`quotes checked: ${devices.length}`);

for (const ch of chapters) {
  for (const e of ch.evidence || []) {
    const r = refs[e.ref];
    if (!r) { fail(`chapter ${ch.id}: unknown ref "${e.ref}"`); continue; }
    if (e.stat && r.verified !== "yes") fail(`chapter ${ch.id}: figure "${e.stat}" cites unverified ref "${e.ref}" (${r.verified})`);
  }
  if (ch.device && !devices.some((d) => d.id === ch.device)) fail(`chapter ${ch.id}: unknown device "${ch.device}"`);
  const devIds = [ch.device, ...(ch.blocks || []).filter((b) => b.t === "device").map((b) => b.id), ...(ch.caps || []).map((k) => k.device)].filter(Boolean);
  devIds.forEach((id) => { if (!devices.some((d) => d.id === id)) fail(`chapter ${ch.id}: unknown device "${id}"`); });
  for (const b of ch.blocks || []) {
    const cited = [...String(b.text || "").matchAll(/\[\[(\w+)\]\]/g)].map((m) => m[1]);
    if (b.ref) cited.push(b.ref);
    for (const id of cited) {
      const r = refs[id];
      if (!r) { fail(`chapter ${ch.id}: block cites unknown ref "${id}"`); continue; }
      // a block that prints a figure may only cite verified sources
      const body = String(b.text || "").replace(/\[\[\w+\]\]/g, "").replace(/(19|20)\d\d년?/g, "").replace(/\d+월/g, "");
      const hasFigure = b.t === "stat" || /\d/.test(body);
      if (hasFigure && r.verified !== "yes") fail(`chapter ${ch.id}: block with a figure cites unverified ref "${id}" (${r.verified})`);
    }
  }
}
console.log(`chapters checked: ${chapters.length}`);

const unclicked = Object.entries(refs).filter(([, r]) => r.url && !r.urlChecked).map(([k]) => k);
if (unclicked.length) console.warn("! links not yet clicked by a human: " + unclicked.join(", "));
const noUrl = Object.entries(refs).filter(([, r]) => !r.url).map(([k]) => k);
if (noUrl.length) console.warn("! refs without url: " + noUrl.join(", "));
process.exit(bad ? 1 : 0);
