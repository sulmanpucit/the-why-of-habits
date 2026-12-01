#!/usr/bin/env node
// Enforces exact pinning of remotion and @remotion/* to 4.0.548 (mismatched versions throw at render time).
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const PIN = "4.0.548";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const isRemotion = (n) => n === "remotion" || n.startsWith("@remotion/");
const errors = [];

const manifests = [join(root, "package.json")];
for (const group of ["packages", "apps"]) {
  const dir = join(root, group);
  if (!existsSync(dir)) continue;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name, "package.json");
    if (existsSync(p) && statSync(p).isFile()) manifests.push(p);
  }
}

function checkMap(file, label, map) {
  for (const [name, spec] of Object.entries(map ?? {})) {
    if (isRemotion(name) && spec !== PIN) {
      errors.push(`${file}: ${label} ${name} = "${spec}" (expected exactly ${PIN})`);
    }
  }
}

for (const file of manifests) {
  const pkg = JSON.parse(readFileSync(file, "utf8"));
  for (const key of ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"]) {
    checkMap(file, key, pkg[key]);
  }
  checkMap(file, "pnpm.overrides", pkg.pnpm?.overrides);
}

const lock = join(root, "pnpm-lock.yaml");
if (existsSync(lock)) {
  const lines = readFileSync(lock, "utf8").split("\n");
  // importers section: "specifier: <v>" lines directly following a remotion package key
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^\s+'?(remotion|@remotion\/[a-z-]+)'?:\s*(\S+)?\s*$/);
    if (!m) continue;
    const spec = lines[i + 1]?.match(/^\s+specifier:\s*(\S+)/);
    if (spec && spec[1].replace(/['"]/g, "") !== PIN) {
      errors.push(`pnpm-lock.yaml:${i + 2}: ${m[1]} specifier ${spec[1]} (expected ${PIN})`);
    }
    const inline = m[2];
    if (inline && /[\^~]/.test(inline)) errors.push(`pnpm-lock.yaml:${i + 1}: ${m[1]} ${inline} uses a range`);
  }
}

if (errors.length) {
  console.error("Remotion pin check FAILED:\n" + errors.join("\n"));
  process.exit(1);
}
console.log(`Remotion pin check OK (all remotion / @remotion/* pinned to ${PIN})`);
