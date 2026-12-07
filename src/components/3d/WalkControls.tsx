"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import { ensureBvh } from "@/lib/three/bvh";
import { scanFloor, type FloorScan } from "@/lib/three/floorScan";
import { client } from "@/clients";

/** Movement requested by the on-screen pad (touch devices). Values are -1 … 1. */
export interface WalkPad {
  forward: number;
  strafe: number;
  turn: number;
}

/** Commands the page can send to the walker (mini-map clicks, tour button). */
export interface WalkApi {
  glideTo: (x: number, z: number) => void;
  startTour: () => void;
  stopTour: () => void;
}

/** Live position / heading for the mini-map (scene units, radians). */
export interface WalkPose {
  x: number;
  z: number;
  yaw: number;
}

export interface WalkStart {
  position: [number, number, number];
  yaw: number;
}

interface Props {
  /** The building object to walk in and collide with. */
  root: THREE.Object3D;
  start: WalkStart;
  /** Changing this re-positions the walker at `start` (e.g. when switching floors). */
  startKey: string;
  /** Scene units per metre of the source model. */
  unitsPerMeter: number;
  pad: RefObject<WalkPad>;
  /** Area to search for an open spawn point (scene units). */
  area?: { minX: number; maxX: number; minZ: number; maxZ: number } | null;
  apiRef?: RefObject<WalkApi | null>;
  poseRef?: RefObject<WalkPose>;
  /** Called with the scanned plan of the current floor (mini-map + viewpoints). */
  onScan?: (scan: FloorScan | null) => void;
  onTourChange?: (touring: boolean) => void;
}

interface Glide {
  from: THREE.Vector3;
  to: THREE.Vector3;
  t: number;
  dur: number;
  yawFrom: number;
  yawTo: number | null;
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const angleLerp = (a: number, b: number, t: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

const EYE = 1.6; // metres
const STEP_UP = 0.45; // max step height (stairs)
const RADIUS = 0.4; // body radius
const SPEED = 1.5; // m/s walking
const RUN = 3; // m/s with Shift

/**
 * First-person walk-through: drag to look, WASD / arrows to move, Shift to run, click a floor to walk there.
 * Follows floors and stairs with a downward ray and stops at walls with forward rays.
 */
export default function WalkControls({ root, start, startKey, unitsPerMeter: u, pad, area, apiRef, poseRef, onScan, onTourChange }: Props) {
  const [scan, setScan] = useState<FloorScan | null>(null);
  const scanRef = useRef<FloorScan | null>(null);
  const glide = useRef<Glide | null>(null);
  const tour = useRef<{ queue: { x: number; y: number; z: number }[]; phase: "glide" | "look"; timer: number; lookFrom: number } | null>(null);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;
  const onTourRef = useRef(onTourChange);
  onTourRef.current = onTourChange;
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const yaw = useRef(start.yaw);
  const pitch = useRef(-0.06);
  const keys = useRef(new Set<string>());
  const walkTarget = useRef<THREE.Vector3 | null>(null);
  const groundY = useRef<number | null>(null);
  const light = useRef<THREE.PointLight>(null);
  const ray = useMemo(() => {
    const r = new THREE.Raycaster();
    r.firstHitOnly = true;
    return r;
  }, []);
  const startRef = useRef(start);
  startRef.current = start;

  useEffect(() => ensureBvh(root), [root]);

  // Interiors read better with less flat studio light and more light from the visitor's position.
  useEffect(() => {
    const prev = scene.environmentIntensity;
    scene.environmentIntensity = 0.35;
    return () => {
      scene.environmentIntensity = prev;
    };
  }, [scene]);

  // Wider lens and a close near plane for interiors; restored on exit.
  useEffect(() => {
    const prev = { fov: camera.fov, near: camera.near };
    camera.fov = 66;
    camera.near = 0.04 * u;
    camera.updateProjectionMatrix();
    return () => {
      camera.fov = prev.fov;
      camera.near = prev.near;
      camera.updateProjectionMatrix();
    };
  }, [camera, u]);

  const hitDown = (x: number, fromY: number, z: number, far: number) => {
    ray.set(new THREE.Vector3(x, fromY, z), new THREE.Vector3(0, -1, 0));
    ray.far = far;
    return ray.intersectObject(root, true)[0];
  };

  /**
   * Finds an open spot on the floor near the requested start: samples a grid over the footprint, keeps points
   * that stand on this floor's slab, scores them by how far you can see around them, and faces the longest view.
   */
  const findSpawn = (s: WalkStart): { x: number; z: number; y: number; dir: THREE.Vector3 } | null => {
    const floorY = s.position[1] - EYE * u;
    const dirs = Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    });
    const probe = (x: number, z: number, strict: boolean) => {
      const g = hitDown(x, floorY + 1.2 * u, z, 2 * u);
      if (!g || Math.abs(g.point.y - floorY) > 0.6 * u) return null;
      // must be indoors: a ceiling within 3.5 m overhead
      ray.set(new THREE.Vector3(x, g.point.y + EYE * u, z), new THREE.Vector3(0, 1, 0));
      ray.far = 3.5 * u;
      if (strict && !ray.intersectObject(root, true).length) return null;
      let total = 0;
      let enclosed = 0;
      let best = 0;
      let bestDir = dirs[0];
      for (const d of dirs) {
        ray.set(new THREE.Vector3(x, g.point.y + EYE * u, z), d);
        ray.far = 12 * u;
        const h = ray.intersectObject(root, true)[0];
        const dist = h ? h.distance : 12 * u;
        if (dist < 0.6 * u) return null; // too close to a wall
        if (h && h.distance < 10 * u) enclosed++;
        total += Math.min(dist, 6 * u);
        if (dist > best) {
          best = dist;
          bestDir = d;
        }
      }
      // indoors: walls in nearly every direction (rules out terraces and balconies)
      if (strict && enclosed < dirs.length - 2) return null;
      return { y: g.point.y, open: total / dirs.length, dir: bestDir };
    };
    const candidates: { x: number; z: number }[] = [{ x: s.position[0], z: s.position[2] }];
    if (area) {
      const N = 11;
      for (let i = 0; i < N; i++)
        for (let j = 0; j < N; j++)
          candidates.push({ x: area.minX + ((i + 0.5) / N) * (area.maxX - area.minX), z: area.minZ + ((j + 0.5) / N) * (area.maxZ - area.minZ) });
    }
    let best = null as { x: number; z: number; y: number; dir: THREE.Vector3; score: number } | null;
    // First look for an indoor spot; if a floor has none (e.g. mostly terrace), accept any open spot.
    for (const strict of [true, false]) {
      for (const c of candidates) {
        const r = probe(c.x, c.z, strict);
        if (!r) continue;
        const near = Math.hypot(c.x - s.position[0], c.z - s.position[2]);
        const score = r.open - near * 0.12;
        if (!best || score > best.score) best = { ...c, y: r.y, dir: r.dir, score };
      }
      if (best) break;
    }
    return best;
  };

  const stopTour = () => {
    if (tour.current) {
      tour.current = null;
      onTourRef.current?.(false);
    }
  };

  const glideTo = (x: number, y: number | null, z: number, faceTravel = true) => {
    const from = camera.position.clone();
    const toY = (y ?? groundY.current ?? from.y - EYE * u) + EYE * u;
    const to = new THREE.Vector3(x, toY, z);
    const dist = Math.hypot(to.x - from.x, to.z - from.z) / u;
    walkTarget.current = null;
    glide.current = {
      from,
      to,
      t: 0,
      dur: THREE.MathUtils.clamp(dist / 2.4, 0.5, 2.2),
      yawFrom: yaw.current,
      yawTo: faceTravel && dist > 0.3 ? Math.atan2(-(to.x - from.x), -(to.z - from.z)) : null,
    };
  };

  // (Re)spawn
  useEffect(() => {
    const s = startRef.current;
    stopTour();
    glide.current = null;
    ensureBvh(root);
    const spot = findSpawn(s);
    walkTarget.current = null;
    pitch.current = -0.06;
    // Scan this floor for the mini-map and viewpoints once the first frame is on screen.
    const floorY = (spot ? spot.y : s.position[1] - EYE * u);
    setScan(null);
    scanRef.current = null;
    onScanRef.current?.(null);
    const timer = window.setTimeout(() => {
      if (!area) return;
      const result = scanFloor(root, floorY, u, area, { margin: 9 });
      scanRef.current = result;
      setScan(result);
      onScanRef.current?.(result);
    }, 60);
    if (spot) {
      camera.position.set(spot.x, spot.y + EYE * u, spot.z);
      groundY.current = spot.y;
      yaw.current = Math.atan2(-spot.dir.x, -spot.dir.z);
      return () => window.clearTimeout(timer);
    }
    camera.position.set(...s.position);
    yaw.current = s.yaw;
    const hit = hitDown(s.position[0], s.position[1] - EYE * u + STEP_UP * u, s.position[2], 3 * u);
    groundY.current = hit ? hit.point.y : s.position[1] - EYE * u;
    camera.position.y = groundY.current + EYE * u;
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startKey]);

  // Commands from the page (mini-map clicks, tour button)
  useEffect(() => {
    if (!apiRef) return;
    apiRef.current = {
      glideTo: (x, z) => {
        stopTour();
        const p = scanRef.current?.snap(x, z);
        if (p) glideTo(p.x, p.y, p.z);
      },
      startTour: () => {
        const spots = scanRef.current?.hotspots ?? [];
        if (!spots.length) return;
        // visit viewpoints in nearest-neighbour order from where the visitor stands
        const left = [...spots];
        const order: typeof spots = [];
        let cx = camera.position.x;
        let cz = camera.position.z;
        while (left.length) {
          let bi = 0;
          left.forEach((p, i) => {
            if (Math.hypot(p.x - cx, p.z - cz) < Math.hypot(left[bi].x - cx, left[bi].z - cz)) bi = i;
          });
          const [next] = left.splice(bi, 1);
          order.push(next);
          cx = next.x;
          cz = next.z;
        }
        tour.current = { queue: order, phase: "glide", timer: 0, lookFrom: yaw.current };
        const first = order[0];
        glideTo(first.x, first.y, first.z);
        onTourRef.current?.(true);
      },
      stopTour,
    };
    return () => {
      if (apiRef) apiRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiRef, camera, u]);

  useEffect(() => () => onScanRef.current?.(null), []);

  // Look (drag) + click-to-walk + keyboard
  useEffect(() => {
    const el = gl.domElement;
    let down = false;
    let moved = 0;
    let lx = 0;
    let ly = 0;
    const prevCursor = el.style.cursor;
    const prevTouch = el.style.touchAction;
    el.style.cursor = "grab";
    el.style.touchAction = "none";

    const onDown = (e: PointerEvent) => {
      stopTour();
      down = true;
      moved = 0;
      lx = e.clientX;
      ly = e.clientY;
      el.setPointerCapture(e.pointerId);
      el.style.cursor = "grabbing";
    };
    const onMove = (e: PointerEvent) => {
      if (!down) return;
      const dx = e.clientX - lx;
      const dy = e.clientY - ly;
      lx = e.clientX;
      ly = e.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      const k = e.pointerType === "touch" ? 0.006 : 0.0042;
      yaw.current += dx * k;
      pitch.current = THREE.MathUtils.clamp(pitch.current + dy * k, -1.25, 1.25);
    };
    const onUp = (e: PointerEvent) => {
      if (!down) return;
      down = false;
      el.style.cursor = "grab";
      if (moved > 6) return;
      // Click: walk to the clicked spot on the floor
      const rect = el.getBoundingClientRect();
      const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      ray.far = 40 * u;
      const hit = ray.intersectObject(root, true)[0];
      if (!hit) return;
      const spot = scanRef.current?.hotspots.find((h) => Math.hypot(h.x - hit.point.x, h.z - hit.point.z) < 0.8 * u);
      if (spot) {
        glideTo(spot.x, spot.y, spot.z);
        return;
      }
      const n = hit.face?.normal.clone().transformDirection(hit.object.matrixWorld);
      const p = hit.point.clone();
      if (!n || n.y < 0.6) {
        // Clicked a wall: stop just in front of it.
        const back = new THREE.Vector3().subVectors(camera.position, p).setY(0).normalize().multiplyScalar(RADIUS * 2 * u);
        p.add(back);
      }
      walkTarget.current = p;
    };
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));
    const onKeyDown = (e: KeyboardEvent) => {
      if (typing(e.target)) return;
      if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
        e.preventDefault();
        stopTour();
        glide.current = null;
      }
      keys.current.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => keys.current.delete(e.code);
    const onBlur = () => keys.current.clear();

    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      el.style.cursor = prevCursor;
      el.style.touchAction = prevTouch;
    };
  }, [gl, camera, root, ray, u]);

  const tmp = useMemo(() => ({ fwd: new THREE.Vector3(), right: new THREE.Vector3(), move: new THREE.Vector3(), origin: new THREE.Vector3(), euler: new THREE.Euler(0, 0, 0, "YXZ") }), []);

  /** True when a body-sized step along `dir` (length `dist`) is free at knee and chest height. */
  const free = (dir: THREE.Vector3, dist: number, feet: number) => {
    for (const h of [STEP_UP + 0.1, 1.2]) {
      tmp.origin.set(camera.position.x, feet + h * u, camera.position.z);
      ray.set(tmp.origin, dir);
      ray.far = dist + RADIUS * u;
      if (ray.intersectObject(root, true).length) return false;
    }
    return true;
  };

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const k = keys.current;
    const p = pad.current ?? { forward: 0, strafe: 0, turn: 0 };
    if (p.forward || p.strafe || p.turn) {
      stopTour();
      glide.current = null;
    }

    if (poseRef?.current) {
      poseRef.current.x = camera.position.x;
      poseRef.current.z = camera.position.z;
      poseRef.current.yaw = yaw.current;
    }

    // Smooth glide to a viewpoint (Matterport-style), then optional tour "look around"
    if (glide.current) {
      const g = glide.current;
      g.t = Math.min(1, g.t + dt / g.dur);
      const e = easeInOut(g.t);
      camera.position.lerpVectors(g.from, g.to, e);
      if (g.yawTo != null) yaw.current = angleLerp(g.yawFrom, g.yawTo, Math.min(1, e * 1.4));
      tmp.euler.set(pitch.current, yaw.current, 0, "YXZ");
      camera.quaternion.setFromEuler(tmp.euler);
      if (light.current) light.current.position.set(camera.position.x, camera.position.y + 0.7 * u, camera.position.z);
      if (g.t >= 1) {
        groundY.current = g.to.y - EYE * u;
        glide.current = null;
        if (tour.current) {
          tour.current.phase = "look";
          tour.current.timer = 0;
          tour.current.lookFrom = yaw.current;
        }
      }
      return;
    }
    if (tour.current && tour.current.phase === "look") {
      const tr = tour.current;
      tr.timer += dt;
      const LOOK = 3.2;
      yaw.current = tr.lookFrom + easeInOut(Math.min(1, tr.timer / LOOK)) * 1.3;
      pitch.current = THREE.MathUtils.damp(pitch.current, -0.06, 3, dt);
      tmp.euler.set(pitch.current, yaw.current, 0, "YXZ");
      camera.quaternion.setFromEuler(tmp.euler);
      if (tr.timer >= LOOK) {
        tr.queue.shift();
        if (!tr.queue.length) stopTour();
        else {
          tr.phase = "glide";
          const n = tr.queue[0];
          glideTo(n.x, n.y, n.z);
        }
      }
      return;
    }

    // keyboard turning with arrows when not strafing (A/D strafe, ←/→ turn)
    const turn = (k.has("ArrowLeft") ? 1 : 0) - (k.has("ArrowRight") ? 1 : 0) - p.turn;
    yaw.current += turn * dt * 1.6;

    tmp.euler.set(pitch.current, yaw.current, 0, "YXZ");
    camera.quaternion.setFromEuler(tmp.euler);

    tmp.fwd.set(-Math.sin(yaw.current), 0, -Math.cos(yaw.current));
    tmp.right.set(Math.cos(yaw.current), 0, -Math.sin(yaw.current));
    const f = (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0) + p.forward;
    const s = (k.has("KeyD") ? 1 : 0) - (k.has("KeyA") ? 1 : 0) + p.strafe;
    tmp.move.set(0, 0, 0).addScaledVector(tmp.fwd, f).addScaledVector(tmp.right, s);

    if (tmp.move.lengthSq() > 0) walkTarget.current = null;
    else if (walkTarget.current) {
      const d = new THREE.Vector3(walkTarget.current.x - camera.position.x, 0, walkTarget.current.z - camera.position.z);
      if (d.length() < 0.15 * u) walkTarget.current = null;
      else {
        tmp.move.copy(d);
        // turn gently toward where we're walking
        const desired = Math.atan2(-d.x, -d.z);
        let diff = desired - yaw.current;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        yaw.current += diff * Math.min(1, dt * 3);
      }
    }

    const feet = (groundY.current ?? camera.position.y - EYE * u);
    if (tmp.move.lengthSq() > 0) {
      const speed = (k.has("ShiftLeft") || k.has("ShiftRight") ? RUN : SPEED) * u;
      const dist = speed * dt;
      const dir = tmp.move.normalize();
      let moved = false;
      if (free(dir, dist, feet)) {
        camera.position.addScaledVector(dir, dist);
        moved = true;
      } else {
        // slide along walls: try each axis on its own
        for (const axis of [new THREE.Vector3(Math.sign(dir.x), 0, 0), new THREE.Vector3(0, 0, Math.sign(dir.z))]) {
          if (axis.lengthSq() === 0) continue;
          const part = Math.abs(axis.x ? dir.x : dir.z) * dist;
          if (part > 1e-4 && free(axis, part, feet)) {
            camera.position.addScaledVector(axis, part);
            moved = true;
            break;
          }
        }
      }
      if (!moved && walkTarget.current) walkTarget.current = null;
    }

    // Follow the floor (and stairs) under the walker
    const hit = hitDown(camera.position.x, feet + STEP_UP * u, camera.position.z, 4 * u);
    if (hit) groundY.current = hit.point.y;
    const targetY = (groundY.current ?? feet) + EYE * u;
    camera.position.y = THREE.MathUtils.damp(camera.position.y, targetY, 12, dt);

    if (light.current) light.current.position.set(camera.position.x, camera.position.y + 0.7 * u, camera.position.z);
  });

  return (
    <>
      {scan?.hotspots.map((h, i) => (
        <group key={i} position={[h.x, h.y + 0.02 * u, h.z]} rotation-x={-Math.PI / 2}>
          <mesh raycast={() => undefined} renderOrder={2}>
            <ringGeometry args={[0.22 * u, 0.3 * u, 48]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.9} depthWrite={false} toneMapped={false} />
          </mesh>
          <mesh raycast={() => undefined} renderOrder={2}>
            <circleGeometry args={[0.22 * u, 48]} />
            <meshBasicMaterial color={client.colors.accentLight} transparent opacity={0.35} depthWrite={false} toneMapped={false} />
          </mesh>
        </group>
      ))}
      {/* Soft fill light carried with the visitor so interiors are never pitch dark */}
      <pointLight ref={light} intensity={3.2 * u * u} distance={16 * u} decay={1.6} color="#fff3e2" />
    </>
  );
}
