import * as THREE from "three";

export interface FloorScan {
  /** Plan image (data URL): light = walkable floor, dark = walls / obstacles, transparent = nothing. */
  image: string;
  bounds: { minX: number; minZ: number; maxX: number; maxZ: number };
  /** Automatically placed viewpoints (scene units), one per open area / room. */
  hotspots: { x: number; y: number; z: number }[];
  /** Nearest walkable point with some clearance, for "go here" clicks on the plan. */
  snap: (x: number, z: number) => { x: number; y: number; z: number } | null;
}

const FREE = 1;
const BLOCKED = 2;

/**
 * Scans one storey with short raycasts on a regular grid (needs BVH-accelerated meshes):
 * a downward ray finds the floor, four short horizontal rays at waist height detect walls.
 * The result is an occupancy grid used for the mini-map, the room viewpoints and the guided tour.
 */
export function scanFloor(
  root: THREE.Object3D,
  floorY: number,
  u: number,
  area: { minX: number; maxX: number; minZ: number; maxZ: number },
  opts: { cell?: number; margin?: number; maxHotspots?: number } = {},
): FloorScan {
  const cell = (opts.cell ?? 0.3) * u;
  const margin = (opts.margin ?? 6) * u;
  const minX = area.minX - margin;
  const minZ = area.minZ - margin;
  const cols = Math.max(4, Math.ceil((area.maxX - area.minX + margin * 2) / cell));
  const rows = Math.max(4, Math.ceil((area.maxZ - area.minZ + margin * 2) / cell));
  const grid = new Uint8Array(cols * rows);
  const ground = new Float32Array(cols * rows);

  const ray = new THREE.Raycaster();
  (ray as THREE.Raycaster & { firstHitOnly?: boolean }).firstHitOnly = true;
  const origin = new THREE.Vector3();
  const down = new THREE.Vector3(0, -1, 0);
  const dirs = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1)];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = minX + (c + 0.5) * cell;
      const z = minZ + (r + 0.5) * cell;
      const i = r * cols + c;
      origin.set(x, floorY + 1.3 * u, z);
      ray.set(origin, down);
      ray.far = 1.8 * u;
      const hit = ray.intersectObject(root, true)[0];
      if (!hit) continue; // nothing at this level
      const dy = hit.point.y - floorY;
      if (dy < -0.35 * u) continue; // a lower level (void / stairwell / outside)
      if (dy > 0.35 * u) {
        grid[i] = BLOCKED; // furniture, counters, walls without caps
        continue;
      }
      ground[i] = hit.point.y;
      let wall = false;
      origin.set(x, floorY + 1.0 * u, z);
      for (const d of dirs) {
        ray.set(origin, d);
        ray.far = cell * 0.6;
        if (ray.intersectObject(root, true).length) {
          wall = true;
          break;
        }
      }
      grid[i] = wall ? BLOCKED : FREE;
    }
  }

  // Clearance: distance (in cells) from each free cell to the nearest non-free cell.
  const clear = new Int16Array(cols * rows).fill(-1);
  const queue: number[] = [];
  for (let i = 0; i < grid.length; i++) if (grid[i] !== FREE) {
    clear[i] = 0;
    queue.push(i);
  }
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q];
    const r = Math.floor(i / cols);
    const c = i % cols;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const rr = r + dr;
      const cc = c + dc;
      if (rr < 0 || cc < 0 || rr >= rows || cc >= cols) continue;
      const j = rr * cols + cc;
      if (clear[j] !== -1) continue;
      clear[j] = clear[i] + 1;
      queue.push(j);
    }
  }

  // Viewpoints: most open cells first, kept apart from each other.
  const minClear = Math.ceil((0.9 * u) / cell);
  const minGap = 2.6 * u;
  const candidates: number[] = [];
  for (let i = 0; i < grid.length; i++) if (grid[i] === FREE && clear[i] >= minClear) candidates.push(i);
  candidates.sort((a, b) => clear[b] - clear[a]);
  const hotspots: { x: number; y: number; z: number }[] = [];
  for (const i of candidates) {
    const x = minX + ((i % cols) + 0.5) * cell;
    const z = minZ + (Math.floor(i / cols) + 0.5) * cell;
    if (hotspots.every((h) => Math.hypot(h.x - x, h.z - z) >= minGap)) hotspots.push({ x, y: ground[i], z });
    if (hotspots.length >= (opts.maxHotspots ?? 12)) break;
  }

  // Plan image (cropped to the cells that contain something)
  let r0 = rows, r1 = -1, c0 = cols, c1 = -1;
  for (let i = 0; i < grid.length; i++) if (grid[i]) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    r0 = Math.min(r0, r);
    r1 = Math.max(r1, r);
    c0 = Math.min(c0, c);
    c1 = Math.max(c1, c);
  }
  if (r1 < 0) {
    r0 = 0; r1 = rows - 1; c0 = 0; c1 = cols - 1;
  }
  const px = 4;
  const canvas = document.createElement("canvas");
  canvas.width = (c1 - c0 + 1) * px;
  canvas.height = (r1 - r0 + 1) * px;
  const ctx = canvas.getContext("2d")!;
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const v = grid[r * cols + c];
      if (!v) continue;
      ctx.fillStyle = v === FREE ? "#f3efe9" : "#34322f";
      ctx.fillRect((c - c0) * px, (r - r0) * px, px, px);
    }
  }
  const bounds = { minX: minX + c0 * cell, minZ: minZ + r0 * cell, maxX: minX + (c1 + 1) * cell, maxZ: minZ + (r1 + 1) * cell };

  const snap = (x: number, z: number) => {
    const c = Math.floor((x - minX) / cell);
    const r = Math.floor((z - minZ) / cell);
    let best: number | null = null;
    let bestD = Infinity;
    const R = Math.ceil((2.5 * u) / cell);
    for (let rr = Math.max(0, r - R); rr <= Math.min(rows - 1, r + R); rr++) {
      for (let cc = Math.max(0, c - R); cc <= Math.min(cols - 1, c + R); cc++) {
        const j = rr * cols + cc;
        if (grid[j] !== FREE || clear[j] < 2) continue;
        const d = (rr - r) ** 2 + (cc - c) ** 2;
        if (d < bestD) {
          bestD = d;
          best = j;
        }
      }
    }
    if (best == null) return null;
    return { x: minX + ((best % cols) + 0.5) * cell, y: ground[best], z: minZ + (Math.floor(best / cols) + 0.5) * cell };
  };

  return { image: canvas.toDataURL("image/png"), bounds, hotspots, snap };
}
