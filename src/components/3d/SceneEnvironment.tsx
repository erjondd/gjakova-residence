"use client";

import { ContactShadows, Environment, Lightformer } from "@react-three/drei";

/**
 * Studio-style lighting built entirely from local light-formers (no HDR download),
 * a sun with soft shadows and a neutral ground plane.
 */
export default function SceneEnvironment({
  dark = false,
  shadows = true,
  groundSize = 400,
  shadowKey = "",
  sun = null,
}: {
  dark?: boolean;
  shadows?: boolean;
  groundSize?: number;
  /** Changing this re-renders the (static) contact shadows once. */
  shadowKey?: string;
  /** Sun direction (unit vector) and strength; null = default studio light. */
  sun?: { dir: [number, number, number]; intensity: number } | null;
}) {
  const bg = dark ? "#151516" : "#e9e6e1";
  const ground = dark ? "#1d1d1f" : "#dedad3";
  return (
    <>
      <color attach="background" args={[bg]} />
      <fog attach="fog" args={[bg, 90, 240]} />
      <hemisphereLight args={[dark ? "#c9cdd6" : "#ffffff", dark ? "#2a2622" : "#b9b2a6", dark ? 0.55 : 0.75]} />
      <directionalLight
        position={sun ? [sun.dir[0] * 60, sun.dir[1] * 60, sun.dir[2] * 60] : [28, 42, 22]}
        intensity={sun ? sun.intensity : dark ? 2.1 : 2.4}
        color="#fff4e6"
        castShadow={shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-camera-left={-34}
        shadow-camera-right={34}
        shadow-camera-top={34}
        shadow-camera-bottom={-34}
        shadow-camera-near={1}
        shadow-camera-far={140}
      />
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={2.2} position={[0, 12, -10]} scale={[30, 8, 1]} color="#ffffff" />
        <Lightformer form="rect" intensity={1.2} position={[-14, 6, 10]} rotation-y={Math.PI / 3} scale={[20, 6, 1]} color="#f2e6d6" />
        <Lightformer form="rect" intensity={1} position={[14, 4, 8]} rotation-y={-Math.PI / 3} scale={[20, 6, 1]} color="#dfe6ee" />
        <Lightformer form="circle" intensity={3} position={[0, 30, 0]} rotation-x={Math.PI / 2} scale={12} />
      </Environment>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.01, 0]} receiveShadow>
        <circleGeometry args={[groundSize / 2, 96]} />
        <meshStandardMaterial color={ground} roughness={1} />
      </mesh>
      {shadows && <ContactShadows key={shadowKey} frames={1} position={[0, 0.005, 0]} scale={60} blur={2.4} far={14} opacity={dark ? 0.6 : 0.45} resolution={512} />}
    </>
  );
}
