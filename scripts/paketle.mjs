#!/usr/bin/env node
/**
 * After `tauri build`: copies the NSIS installer to release/ under the public name and writes
 * SHA256SUMS.txt beside it (the two files that go to a GitHub release, nothing else).
 */
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const kok = join(dirname(fileURLToPath(import.meta.url)), "..");
const surum = JSON.parse(readFileSync(join(kok, "src-tauri", "tauri.conf.json"), "utf8")).version;
const nsis = join(kok, "src-tauri", "target", "release", "bundle", "nsis");
const kaynak = existsSync(nsis) ? readdirSync(nsis).find((f) => f.endsWith("-setup.exe") && f.includes(`_${surum}_`)) : undefined;
if (!kaynak) {
  console.error(`HATA: ${nsis} icinde ${surum} surumunun setup.exe dosyasi yok.`);
  process.exit(1);
}
const hedefKlasor = join(kok, "release");
rmSync(hedefKlasor, { recursive: true, force: true });
mkdirSync(hedefKlasor, { recursive: true });
const ad = `RVLX-Vade-Setup-${surum}.exe`;
copyFileSync(join(nsis, kaynak), join(hedefKlasor, ad));
const ozet = createHash("sha256").update(readFileSync(join(hedefKlasor, ad))).digest("hex");
writeFileSync(join(hedefKlasor, "SHA256SUMS.txt"), `${ozet}  ${ad}\n`);
console.log(`release\${ad}`);
console.log(`release\SHA256SUMS.txt  ${ozet}`);
