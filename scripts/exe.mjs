import { readdirSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
export function findExe() {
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
