import * as THREE from "three";
import { acceleratedRaycast, computeBoundsTree, disposeBoundsTree } from "three-mesh-bvh";

let patched = false;

function patch() {
  if (patched) return;
  THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
  THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
  THREE.Mesh.prototype.raycast = acceleratedRaycast;
  patched = true;
}

function meshesNeedingBvh(root: THREE.Object3D) {
  const list: THREE.Mesh[] = [];
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry?.attributes.position && !mesh.geometry.boundsTree) list.push(mesh);
  });
  return list;
}

function build(mesh: THREE.Mesh) {
  try {
    mesh.geometry.computeBoundsTree();
  } catch {
    /* unusual geometry: falls back to the default raycast */
  }
}

/** Builds BVH acceleration structures synchronously (fast raycasts for collisions / picking). */
export function ensureBvh(root: THREE.Object3D) {
  patch();
  meshesNeedingBvh(root).forEach(build);
}

/**
 * Builds the BVH in small chunks while the browser is idle, so entering walk mode later is instant
 * and the page never freezes. Returns a cancel function.
 */
export function scheduleBvh(root: THREE.Object3D) {
  patch();
  const queue = meshesNeedingBvh(root);
  let cancelled = false;
  const ric: (cb: (d: { timeRemaining: () => number }) => void) => number =
    typeof window !== "undefined" && "requestIdleCallback" in window
      ? (cb) => (window as unknown as { requestIdleCallback: (cb: (d: { timeRemaining: () => number }) => void) => number }).requestIdleCallback(cb)
      : (cb) => window.setTimeout(() => cb({ timeRemaining: () => 8 }), 16);
  const step = (deadline: { timeRemaining: () => number }) => {
    if (cancelled) return;
    while (queue.length && deadline.timeRemaining() > 2) build(queue.shift()!);
    if (queue.length) ric(step);
  };
  ric(step);
  return () => {
    cancelled = true;
  };
}
