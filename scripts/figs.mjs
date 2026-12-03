// screenshot each inline figure + report horizontal overflow. usage: node scripts/figs.mjs outDir [width] [p]
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { mkdirSync, readdirSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
const root = fileURLToPath(new URL("..", import.meta.url));
const { chromium } = createRequire(root)("playwright-core");
const out = process.argv[2] || "shots/figs"; const W = +(process.argv[3] || 1440); const P = process.argv[4] || "";
mkdirSync(out, { recursive: true });
const base = join(homedir(), "Library/Caches/ms-playwright");
let exe; for (const d of readdirSync(base).filter((x) => x.startsWith("chromium_headless_shell")).sort().reverse()) for (const s of readdirSync(join(base, d))) { const p = join(base, d, s, "chrome-headless-shell"); if (existsSync(p)) exe = p; }
const b = await chromium.launch({ executablePath: exe, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const pg = await (await b.newContext({ viewport: { width: W, height: 810 } })).newPage();
const errs = []; pg.on("pageerror", (e) => errs.push(String(e)));
await pg.goto("http://localhost:8731/index.html?x=" + Date.now()); await pg.waitForTimeout(1500);
await pg.click("#gate-btn").catch(()=>{}); await pg.waitForTimeout(2500);
const ids = await pg.evaluate(() => [...document.querySelectorAll("[data-viz]")].map((f) => f.dataset.viz));
for (const id of ids) {
  const r = await pg.evaluate(async (id) => {
    const f = document.querySelector(`[data-viz="${id}"]`); f.scrollIntoView({ block: "center" }); return 1;
  }, id);
  await pg.waitForTimeout(1600);
  const info = await pg.evaluate((id) => {
    const f = document.querySelector(`[data-viz="${id}"]`); const bx = f.querySelector(".viz__box");
    const fr = f.getBoundingClientRect(); let over = 0;
    f.querySelectorAll("*").forEach((e) => { const r = e.getBoundingClientRect(); if (r.width && r.right > fr.right + 1) over = Math.max(over, Math.round(r.right - fr.right)); });
    return { w: Math.round(fr.width), h: Math.round(fr.height), sw: bx ? bx.scrollWidth - bx.clientWidth : 0, over, docOver: document.documentElement.scrollWidth - innerWidth };
  }, id);
  console.log(id.padEnd(12), JSON.stringify(info));
  await (await pg.$(`[data-viz="${id}"]`)).screenshot({ path: join(out, id + ".png") });
}
console.log(errs.length ? "ERR " + errs.join("\n") : "no errors"); await b.close();
