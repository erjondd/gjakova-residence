// Copies the Draco decoder shipped with three.js into /public/draco so compressed
// GLB files can be decoded without relying on a third-party CDN.
import { cpSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const src = join(process.cwd(), "node_modules", "three", "examples", "jsm", "libs", "draco", "gltf");
const dest = join(process.cwd(), "public", "draco");
if (!existsSync(src)) {
  console.warn("[copy-draco] three.js Draco decoder not found, skipping.");
  process.exit(0);
}
mkdirSync(dest, { recursive: true });
cpSync(src, dest, { recursive: true });
console.log("[copy-draco] Draco decoder copied to public/draco");
