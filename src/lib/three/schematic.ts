import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { FloorBand } from "./floorBands";

/**
 * A neutral, generic massing (stacked slabs and glazing) used ONLY when building.glb is
 * not available. It is deliberately abstract and labelled "schematic" in the UI — it does
 * not represent the real architecture of The Gjakova Residence.
 */
export function createSchematicBuilding(opts: { width: number; depth: number; height: number; bands: FloorBand[] }) {
  const { width: W, depth: D, height: H, bands } = opts;
  const group = new THREE.Group();
  group.name = "Schematic_Massing";

  const slabMat = new THREE.MeshStandardMaterial({ color: "#ebe7e1", roughness: 0.85 });
  const coreMat = new THREE.MeshStandardMaterial({ color: "#d8d3cc", roughness: 0.9 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: "#7d8a93",
    roughness: 0.08,
    metalness: 0.2,
    transparent: true,
    opacity: 0.55,
    envMapIntensity: 1.4,
  });
  const finMat = new THREE.MeshStandardMaterial({ color: "#3a3835", roughness: 0.5, metalness: 0.4 });

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, name: string) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.name = name;
    group.add(m);
    return m;
  };

  const slabT = 0.28;
  const levels = [
    { name: "Ground", min: 0, max: (bands[0]?.min ?? 0.12) * H },
    ...bands.map((b) => ({ name: `Floor_${b.level}`, min: b.min * H, max: b.max * H })),
  ];

  levels.forEach((lvl, i) => {
    const h = lvl.max - lvl.min;
    // floor slab
    add(new THREE.BoxGeometry(W, slabT, D), slabMat, 0, lvl.min + slabT / 2, 0, `${lvl.name}_Slab`);
    // glazing volume (slightly inset)
    const inset = i === 0 ? 0.7 : 0.35;
    add(new THREE.BoxGeometry(W - inset * 2, h - slabT, D - inset * 2), glassMat, 0, lvl.min + slabT + (h - slabT) / 2, 0, `${lvl.name}_Glazing`);
    // interior core so cut floors read as a plate rather than an empty box
    add(new THREE.BoxGeometry(W * 0.16, h - slabT, D * 0.22), coreMat, 0, lvl.min + slabT + (h - slabT) / 2, 0, `${lvl.name}_Core`);
    // vertical mullions on the long facades, merged into one mesh per level (fewer draw calls)
    if (i > 0) {
      const count = 9;
      const parts: THREE.BufferGeometry[] = [];
      for (let k = 0; k <= count; k++) {
        const x = -W / 2 + inset + ((W - inset * 2) * k) / count;
        for (const z of [D / 2 - inset, -D / 2 + inset]) {
          parts.push(new THREE.BoxGeometry(0.08, h - slabT, 0.08).translate(x, 0, z));
        }
      }
      const merged = mergeGeometries(parts);
      parts.forEach((g) => g.dispose());
      if (merged) add(merged, finMat, 0, lvl.min + slabT + (h - slabT) / 2, 0, `${lvl.name}_Mullions`);
    }
  });

  // roof slab + parapet
  const top = levels[levels.length - 1].max;
  add(new THREE.BoxGeometry(W, slabT, D), slabMat, 0, top + slabT / 2, 0, "Roof_Slab");
  const parapetH = Math.max(H - top - slabT, 0.3);
  add(new THREE.BoxGeometry(W, parapetH, 0.15), slabMat, 0, top + slabT + parapetH / 2, D / 2 - 0.075, "Roof_ParapetF");
  add(new THREE.BoxGeometry(W, parapetH, 0.15), slabMat, 0, top + slabT + parapetH / 2, -D / 2 + 0.075, "Roof_ParapetB");
  add(new THREE.BoxGeometry(0.15, parapetH, D), slabMat, W / 2 - 0.075, top + slabT + parapetH / 2, 0, "Roof_ParapetR");
  add(new THREE.BoxGeometry(0.15, parapetH, D), slabMat, -W / 2 + 0.075, top + slabT + parapetH / 2, 0, "Roof_ParapetL");

  return group;
}
