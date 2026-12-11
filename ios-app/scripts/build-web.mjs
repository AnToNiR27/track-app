// Kopiert die Web-App (Ordner über ios-app/) nach ios-app/www, damit sie in die iPhone-App eingebaut wird.
import { cpSync, rmSync, mkdirSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", ".."), out = join(here, "..", "www");
const skip = new Set(["ios-app", ".git", ".github", "node_modules", ".nojekyll", "sw.js"]);
rmSync(out, { recursive: true, force: true }); mkdirSync(out);
for (const f of readdirSync(root)) if (!skip.has(f) && !f.startsWith(".") && !f.endsWith(".md")) cpSync(join(root, f), join(out, f), { recursive: true });
console.log("Web-App nach", out, "kopiert:", readdirSync(out).join(", "));
