"use client";

import { Box, Typography } from "@mui/material";
import { useEffect, useRef, type RefObject } from "react";
import type { FloorScan } from "@/lib/three/floorScan";
import type { WalkPose } from "./WalkControls";
import { client } from "@/clients";

/**
 * Floor plan mini-map for the walk-through: shows where you stand and which way you look,
 * the viewpoints of the floor, and lets you click anywhere on the plan to glide there.
 */
export default function WalkMinimap({ scan, poseRef, onGo, label }: { scan: FloorScan; poseRef: RefObject<WalkPose>; onGo: (x: number, z: number) => void; label: string }) {
  const marker = useRef<HTMLDivElement>(null);
  const { minX, minZ, maxX, maxZ } = scan.bounds;
  const w = maxX - minX;
  const d = maxZ - minZ;

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const p = poseRef.current;
      const el = marker.current;
      if (p && el) {
        const left = ((p.x - minX) / w) * 100;
        const top = ((p.z - minZ) / d) * 100;
        // forward = (-sin yaw, -cos yaw) in x/z; the plan has +x right and +z down
        const angle = (Math.atan2(-Math.sin(p.yaw), Math.cos(p.yaw)) * 180) / Math.PI;
        el.style.left = `${left}%`;
        el.style.top = `${top}%`;
        el.style.transform = `translate(-50%, -50%) rotate(${angle}deg)`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [poseRef, minX, minZ, w, d]);

  const aspect = w / Math.max(d, 1e-6);

  return (
    <Box
      sx={{
        position: "absolute",
        left: { xs: 12, md: 20 },
        bottom: { xs: "max(20px, env(safe-area-inset-bottom))", md: 70 },
        zIndex: 7,
        width: { xs: 150, md: 230 },
        bgcolor: "rgba(22,22,24,0.82)",
        backdropFilter: "blur(12px)",
        border: "1px solid rgba(255,255,255,0.1)",
        borderRadius: 2,
        p: 1,
        color: "#fff",
      }}
    >
      <Typography sx={{ fontSize: 11, opacity: 0.7, mb: 0.5, px: 0.5 }}>{label}</Typography>
      <Box
        role="button"
        aria-label="Floor plan: click to go there"
        onClick={(e) => {
          const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
          onGo(minX + ((e.clientX - r.left) / r.width) * w, minZ + ((e.clientY - r.top) / r.height) * d);
        }}
        sx={{ position: "relative", width: "100%", aspectRatio: `${aspect}`, maxHeight: 220, cursor: "crosshair", backgroundImage: `url(${scan.image})`, backgroundSize: "100% 100%", imageRendering: "pixelated", borderRadius: 1 }}
      >
        {scan.hotspots.map((h, i) => (
          <Box
            key={i}
            sx={{ position: "absolute", left: `${((h.x - minX) / w) * 100}%`, top: `${((h.z - minZ) / d) * 100}%`, width: 7, height: 7, borderRadius: "50%", bgcolor: client.colors.accentLight, border: "1px solid #fff", transform: "translate(-50%, -50%)", pointerEvents: "none" }}
          />
        ))}
        <Box ref={marker} sx={{ position: "absolute", width: 18, height: 18, pointerEvents: "none" }}>
          {/* view cone + dot */}
          <Box sx={{ position: "absolute", left: "50%", bottom: "50%", width: 0, height: 0, borderLeft: "9px solid transparent", borderRight: "9px solid transparent", borderBottom: "16px solid rgba(201,167,124,0.55)", transform: "translateX(-50%)" }} />
          <Box sx={{ position: "absolute", left: "50%", top: "50%", width: 10, height: 10, borderRadius: "50%", bgcolor: "#e0a95e", border: "2px solid #fff", transform: "translate(-50%, -50%)" }} />
        </Box>
      </Box>
    </Box>
  );
}
