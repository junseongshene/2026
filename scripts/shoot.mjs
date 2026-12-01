// Screenshot harness (headless Chromium + SwiftShader WebGL). Needs `python3 -m http.server 8731` running in the project root.
// usage: node scripts/shoot.mjs <outDir> <id:p> [<id:p> ...] [--w 1440] [--h 810] [--nogl] [--cam] [--reduced] [--wait 1800] [--url index.html]
//   id:p[:dy]  -> window.__jump(id, p) [then scrollBy dy px] and screenshot  (e.g. prologue:0.5  p0:1:400  gate:0)
//   --eval "js" -> run after each jump (e.g. focus a wall tile)
//   --cam -> fake webcam + mic + geolocation granted (Seoul)      --nogl -> disable WebGL (tests the 2D fallback)
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { mkdirSync, readdirSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(root);
const { chromium } = require("playwright-core");

const argv = process.argv.slice(2);
const flag = (n) => argv.includes("--" + n);
const opt = (n, d) => (argv.includes("--" + n) ? argv[argv.indexOf("--" + n) + 1] : d);
const opts = new Set(["--w", "--h", "--wait", "--url", "--eval"]);
const pos = argv.filter((a, i) => !a.startsWith("--") && !opts.has(argv[i - 1]));
const outDir = pos.shift() || "shots";
mkdirSync(outDir, { recursive: true });

function findExe() {
  if (process.env.EXE) return process.env.EXE;
  const base = join(homedir(), "Library/Caches/ms-playwright");
  if (existsSync(base)) {
    for (const d of readdirSync(base).filter((x) => x.startsWith("chromium_headless_shell")).sort().reverse()) {
      for (const sub of readdirSync(join(base, d))) {
        const p = join(base, d, sub, "chrome-headless-shell");
        if (existsSync(p)) return p;
      }
    }
  }
  return undefined;
}

const args = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
if (flag("cam")) args.push("--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream");
if (flag("nogl")) args.push("--disable-gpu", "--disable-webgl");
const browser = await chromium.launch({ executablePath: findExe(), args });
const ctx = await browser.newContext({
  viewport: { width: +opt("w", 1440), height: +opt("h", 810) },
  ...(flag("reduced") ? { reducedMotion: "reduce" } : {}),
  ...(flag("cam") ? { permissions: ["camera", "microphone", "geolocation"], geolocation: { latitude: 37.5665, longitude: 126.978 } } : {}),
});
const page = await ctx.newPage();
const errs = [];
page.on("pageerror", (e) => errs.push("pageerror: " + e));
page.on("console", (m) => { if (m.type() === "error") errs.push("console: " + m.text()); });
await page.goto("http://localhost:8731/" + opt("url", "index.html") + "?x=" + Date.now(), { waitUntil: "load" });
await page.waitForTimeout(+opt("wait", 1800));
for (const t of pos) {
  const [id, p, dy] = t.split(":");
  await page.evaluate(([i, q]) => window.__jump && window.__jump(i, parseFloat(q)), [id, p ?? "0.5"]);
  if (dy) await page.evaluate((d) => window.scrollBy(0, d), +dy);
  if (opt("eval")) await page.evaluate(opt("eval"));
  await page.waitForTimeout(+opt("wait", 1800));
  const f = join(outDir, `${id}_${String(p ?? "0.5").replace(".", "")}${dy ? "_" + dy : ""}.png`);
  await page.screenshot({ path: f });
  console.log("saved", f);
}
console.log(errs.length ? "ERRORS:\n" + errs.join("\n") : "no console errors");
await browser.close();
