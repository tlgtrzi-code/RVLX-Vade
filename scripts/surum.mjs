#!/usr/bin/env node
/**
 * RVLX Vade version: one number in four files (tauri.conf.json is the source).
 *
 *   node scripts/surum.mjs --kontrol   prints the version; fails when the files disagree
 *   node scripts/surum.mjs --mevcut    prints "<current> <suggested next>"
 *   node scripts/surum.mjs 1.0.1       writes the new version everywhere
 *
 * Version parts stay single digit (owner rule): 1.0.9 -> 1.1.0, never 1.0.10.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const kok = join(dirname(fileURLToPath(import.meta.url)), "..");
const yol = {
  tauri: join(kok, "src-tauri", "tauri.conf.json"),
  paket: join(kok, "package.json"),
  cargo: join(kok, "src-tauri", "Cargo.toml"),
  kilit: join(kok, "src-tauri", "Cargo.lock"),
};
const DESEN = /^\d\.\d\.\d$/;

function oku() {
  const tauri = JSON.parse(readFileSync(yol.tauri, "utf8")).version;
  const paket = JSON.parse(readFileSync(yol.paket, "utf8")).version;
  const cargo = /^version = "([^"]+)"/m.exec(readFileSync(yol.cargo, "utf8"))?.[1];
  const kilit = /name = "rvlx-vade"\r?\nversion = "([^"]+)"/.exec(readFileSync(yol.kilit, "utf8"))?.[1];
  return { tauri, paket, cargo, kilit };
}

export function sonraki(surum) {
  let [a, b, c] = surum.split(".").map(Number);
  c += 1;
  if (c > 9) { c = 0; b += 1; }
  if (b > 9) { b = 0; a += 1; }
  return `${a}.${b}.${c}`;
}

function yaz(yeni) {
  const tauri = JSON.parse(readFileSync(yol.tauri, "utf8"));
  tauri.version = yeni;
  writeFileSync(yol.tauri, `${JSON.stringify(tauri, null, 2)}\n`);
  const paket = JSON.parse(readFileSync(yol.paket, "utf8"));
  paket.version = yeni;
  writeFileSync(yol.paket, `${JSON.stringify(paket, null, 2)}\n`);
  writeFileSync(yol.cargo, readFileSync(yol.cargo, "utf8").replace(/^version = "[^"]+"/m, `version = "${yeni}"`));
  const kilit = readFileSync(yol.kilit, "utf8");
  // The lock gets its own entry for rvlx-vade after the first cargo run.
  if (/name = "rvlx-vade"\r?\nversion = /.test(kilit)) {
    writeFileSync(yol.kilit, kilit.replace(/(name = "rvlx-vade"\r?\nversion = )"[^"]+"/, `$1"${yeni}"`));
  }
}

const arg = process.argv[2];
const s = oku();
if (arg === "--kontrol" || arg === undefined) {
  const farkli = [s.paket, s.cargo, ...(s.kilit ? [s.kilit] : [])].some((v) => v !== s.tauri);
  if (farkli || !DESEN.test(s.tauri)) {
    console.error(`HATA: Surumler uyusmuyor ya da gecersiz: ${JSON.stringify(s)}`);
    process.exit(1);
  }
  console.log(s.tauri);
} else if (arg === "--mevcut") {
  console.log(`${s.tauri} ${sonraki(s.tauri)}`);
} else {
  if (!DESEN.test(arg)) {
    console.error("HATA: Surum X.Y.Z biciminde ve her parca tek haneli olmali (or. 1.0.1).");
    process.exit(1);
  }
  yaz(arg);
  console.log(`Surum ${s.tauri} -> ${arg}`);
}
