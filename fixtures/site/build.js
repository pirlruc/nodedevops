import { mkdirSync, rmSync, writeFileSync } from "node:fs";

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist/assets", { recursive: true });
writeFileSync("dist/index.html", '<!doctype html><script type="module" src="/assets/app.js"></script>\n');
writeFileSync("dist/assets/app.js", 'document.title = "fixture";\n');
