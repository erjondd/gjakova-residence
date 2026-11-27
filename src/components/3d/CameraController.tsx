"use client";

import { OrbitControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";

export interface CameraView {
  position: [number, number, number];
  target: [number, number, number];
}

interface Props {
  view: CameraView;
  /** Changing this key starts a smooth transition to `view`. */
  viewKey: string;
  autoRotate?: boolean;
  minDistance?: number;
  maxDistance?: number;
  enableZoom?: boolean;
  enablePan?: boolean;
  maxPolarAngle?: number;
}

/**
 * OrbitControls (rotate / zoom / pan) plus smooth, interruptible camera transitions.
 * Any user interaction cancels an in-flight transition.
 */
export default function CameraController({
  view,
  viewKey,
  autoRotate = false,
  minDistance = 4,
  maxDistance = 120,
  enableZoom = true,
  enablePan = true,
  maxPolarAngle = Math.PI / 2 - 0.04,
}: Props) {
  const controls = useRef<OrbitControlsImpl>(null);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const goal = useRef<{ position: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const viewRef = useRef(view);
  viewRef.current = view;

  useEffect(() => {
    const v = viewRef.current;
    goal.current = { position: new THREE.Vector3(...v.position), target: new THREE.Vector3(...v.target) };
    invalidate();
  }, [viewKey, invalidate]);

  useFrame((state, dt) => {
    const c = controls.current;
    if (!goal.current || !c) return;
    state.invalidate();
    const k = 1 - Math.exp(-dt * 3.4);
    camera.position.lerp(goal.current.position, k);
    c.target.lerp(goal.current.target, k);
    c.update();
    if (camera.position.distanceTo(goal.current.position) < 0.03 && c.target.distanceTo(goal.current.target) < 0.03) {
      goal.current = null;
    }
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.6}
      zoomSpeed={0.8}
      panSpeed={0.6}
      enableZoom={enableZoom}
      enablePan={enablePan}
      minDistance={minDistance}
      maxDistance={maxDistance}
      maxPolarAngle={maxPolarAngle}
      autoRotate={autoRotate}
      autoRotateSpeed={0.45}
      onStart={() => {
        goal.current = null;
      }}
    />
  );
}
