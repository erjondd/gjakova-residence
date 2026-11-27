import * as THREE from "three";

export interface BuildingFrame {
  /** Width (x) and depth (z) of the building footprint in scene units. */
  width: number;
  depth: number;
  height: number;
  /** Footprint centre in scene units (non-zero when the model also contains a site / landscape). */
  cx?: number;
  cz?: number;
  /** Scene units per metre of the source model (the GLB is assumed to be authored in metres). */
  unitsPerMeter?: number;
}

export interface MaterialRule {
  /** Case-insensitive regular expression tested against the mesh name and its parents' names. */
  match?: string;
  color: string;
  roughness?: number;
  metalness?: number;
  opacity?: number;
}

export interface MaterialFallbackConfig {
  enabled: boolean;
  /** Materials with these names (and a black base colour) are treated as "lost on export". */
  materialNames: string[];
  rules: MaterialRule[];
  default: MaterialRule;
}

export interface PrepareOptions {
  /** Building footprint in the source model's units: { x: [min, max], z: [min, max] }. */
  footprint?: { x: [number, number]; z: [number, number] } | null;
  materialFallback?: MaterialFallbackConfig;
}

function needsFallback(m: THREE.Material, cfg?: MaterialFallbackConfig) {
  if (!cfg?.enabled || !cfg.materialNames.includes(m.name)) return false;
  const color = (m as THREE.MeshStandardMaterial).color;
  const map = (m as THREE.MeshStandardMaterial).map;
  return !map && (!color || color.r + color.g + color.b < 0.02);
}

function ancestry(obj: THREE.Object3D) {
  const names: string[] = [];
  for (let o: THREE.Object3D | null = obj; o; o = o.parent) if (o.name) names.push(o.name);
  return names.join(" ");
}

/** Names as authored and as sanitised by GLTFLoader (spaces → underscores, dots removed). */
export function nameVariants(name: string) {
  const lower = name.toLowerCase();
  return new Set([lower, lower.replace(/\s+/g, "_"), lower.replace(/[\s.]+/g, "_"), lower.replace(/[^a-z0-9_-]/g, "")]);
}

/**
 * Clone a loaded scene so the original (and the GLTF cache) is never modified,
 * normalise it to a given height with its base centred at the origin, and give every
 * mesh its own material instances so they can be clipped/tinted safely.
 */
export function prepareBuilding(source: THREE.Object3D, targetHeight: number, options: PrepareOptions = {}) {
  const root = source.clone(true);
  const materialCache = new Map<THREE.Material, THREE.Material>();
  const fallbackCache = new Map<string, THREE.Material>();
  const fb = options.materialFallback;
  const rules = (fb?.rules ?? []).map((r) => ({ ...r, re: r.match ? new RegExp(r.match, "i") : null }));

  const fallbackFor = (meshName: string) => {
    const rule = rules.find((r) => r.re?.test(meshName)) ?? fb!.default;
    const key = rule.match ?? "__default__";
    let m = fallbackCache.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color: rule.color,
        roughness: rule.roughness ?? 0.85,
        metalness: rule.metalness ?? 0,
        transparent: (rule.opacity ?? 1) < 1,
        opacity: rule.opacity ?? 1,
        side: THREE.DoubleSide,
      });
      m.name = `fallback:${key}`;
      fallbackCache.set(key, m);
    }
    return m;
  };

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const meshName = ancestry(mesh);
    const cloneMat = (m: THREE.Material) => {
      // Materials lost on export (black "fallback Material") get a neutral architectural finish.
      if (needsFallback(m, fb)) return fallbackFor(meshName);
      let c = materialCache.get(m);
      if (!c) {
        c = m.clone();
        c.side = m.side;
        materialCache.set(m, c);
      }
      return c;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(cloneMat) : cloneMat(mesh.material);
  });

  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const scale = size.y > 0 ? targetHeight / size.y : 1;

  const wrapper = new THREE.Group();
  wrapper.name = "__building_root__";
  root.scale.multiplyScalar(scale);
  const center = box.getCenter(new THREE.Vector3());
  root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  wrapper.add(root);
  wrapper.updateMatrixWorld(true);

  const fp = options.footprint;
  const frame: BuildingFrame = fp
    ? {
        width: (fp.x[1] - fp.x[0]) * scale,
        depth: (fp.z[1] - fp.z[0]) * scale,
        height: size.y * scale,
        cx: ((fp.x[0] + fp.x[1]) / 2 - center.x) * scale,
        cz: ((fp.z[0] + fp.z[1]) / 2 - center.z) * scale,
        unitsPerMeter: scale,
      }
    : { width: size.x * scale, depth: size.z * scale, height: size.y * scale, cx: 0, cz: 0, unitsPerMeter: scale };
  return { object: wrapper, frame, materials: [...materialCache.values(), ...fallbackCache.values()] };
}

/** Every named object that contains geometry, for the mesh-mapping inspector. */
export function collectMeshNames(root: THREE.Object3D) {
  const names = new Set<string>();
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      if (obj.name) names.add(obj.name);
      if (obj.parent && obj.parent.name && obj.parent.name !== "__building_root__") names.add(obj.parent.name);
    }
  });
  return [...names].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
}

/** Find meshes whose own name or ancestor name matches one of `names`. */
export function findMeshesByNames(root: THREE.Object3D, names: string[]) {
  if (!names.length) return [] as THREE.Mesh[];
  const wanted = new Set<string>();
  names.forEach((n) => nameVariants(n).forEach((v) => wanted.add(v)));
  const result: THREE.Mesh[] = [];
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    let node: THREE.Object3D | null = mesh;
    while (node) {
      if (node.name && wanted.has(node.name.toLowerCase())) {
        result.push(mesh);
        return;
      }
      node = node.parent;
    }
  });
  return result;
}

export function disposeMaterials(materials: THREE.Material[]) {
  materials.forEach((m) => m.dispose());
}
