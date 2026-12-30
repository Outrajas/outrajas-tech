import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const siteSrc = fs.readFileSync(path.join(here, "site.js"), "utf8");
const m = siteSrc.match(/export function safeUrl[\s\S]*?\n\}/);
if (!m) {
  console.error("Could not locate safeUrl() in scripts/site.js");
  process.exit(1);
}

const safeUrl = new Function("window", `${m[0].replace("export ", "")}; return safeUrl;`)({
  location: { origin: "https://outrajas.tech" },
});

const cases = [
  ["https://github.com/Outrajas", true],
  ["http://outrajas.tech", true],
  ["mailto:ojas@outrajas.tech", true],
  ["tel:+916266324349", true],
  ["./resume.html", true],
  ["/index.html", true],
  ["#contact", true],
  ["?project=konnekt", true],
  ["javascript:alert(1)", false],
  ["JaVaScRiPt:alert(1)", false],
  [" java\tscript:alert(1)", false],
  ["vbscript:msgbox(1)", false],
  ["data:text/html,<script>alert(1)</script>", false],
  ["//evil.com/phish", false],
  ["///evil.com/phish", false],
  ["\\\\evil.com", false],
  ["%6aavascript:alert(1)", false],
];

let failed = 0;
for (const [inp, shouldAllow] of cases) {
  const out = safeUrl(inp, "__BLOCKED__");
  const allowed = out !== "__BLOCKED__";
  if (allowed !== shouldAllow) {
    failed += 1;
    console.error(`FAIL expect=${shouldAllow ? "ALLOW" : "BLOCK"} input=${JSON.stringify(inp)} got=${JSON.stringify(out)}`);
  }
}
if (failed > 0) {
  console.error(`safeUrl tests failed: ${failed}/${cases.length}`);
  process.exit(1);
}
console.log(`safeUrl tests passed: ${cases.length}/${cases.length}`);
