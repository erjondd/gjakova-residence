"use client";

import ApartmentIcon from "@mui/icons-material/Apartment";
import CenterFocusStrongIcon from "@mui/icons-material/CenterFocusStrong";
import FullscreenExitIcon from "@mui/icons-material/FullscreenExit";
import FullscreenIcon from "@mui/icons-material/Fullscreen";
import { Alert, Box, Button, IconButton, MenuItem, Stack, TextField, Tooltip } from "@mui/material";
import { ContactShadows, Environment, Lightformer, useGLTF } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { buildingConfig } from "@/config/building";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useModelAvailability } from "@/hooks/useModelAvailability";
import { useT } from "@/i18n/I18nProvider";
import type { Apartment } from "@/types";
import CameraController, { type CameraView } from "./CameraController";
import LoadingOverlay from "./LoadingOverlay";
import ModelErrorBoundary from "./ModelErrorBoundary";

const INTERIOR_SIZE = 14; // longest horizontal side after normalisation

function InteriorModel({ url, onReady }: { url: string; onReady: (r: { width: number; depth: number; height: number }) => void }) {
  const gltf = useGLTF(url, buildingConfig.dracoDecoderPath);
  const prepared = useMemo(() => {
    const root = gltf.scene.clone(true);
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const scale = INTERIOR_SIZE / Math.max(size.x, size.z, 0.001);
    const center = box.getCenter(new THREE.Vector3());
    root.scale.setScalar(scale);
    root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    return { root, size: { width: size.x * scale, depth: size.z * scale, height: size.y * scale } };
  }, [gltf.scene]);

  useEffect(() => onReady(prepared.size), [prepared, onReady]);
  return <primitive object={prepared.root} />;
}

interface Props {
  apartment: Apartment;
  /** Other apartments the visitor can switch to. */
  apartments?: Apartment[];
  /** Rendered instead of the 3D viewer when no interior model exists (e.g. floor plan + gallery). */
  fallback?: ReactNode;
  height?: number | string;
}

export default function ApartmentViewer({ apartment, apartments = [], fallback = null, height = 560 }: Props) {
  const router = useRouter();
  const { t } = useT();
  const ref = useRef<HTMLDivElement>(null);
  const { isFullscreen, supported, toggle } = useFullscreen(ref);
  const url = apartment.interiorModelUrl;
  const availability = useModelAvailability(url);
  const [error, setError] = useState<string | null>(null);
  const [size, setSize] = useState<{ width: number; depth: number; height: number } | null>(null);
  const [reset, setReset] = useState(0);

  useEffect(() => {
    setError(null);
    setSize(null);
  }, [url]);

  const view: CameraView = useMemo(() => {
    const s = size ?? { width: INTERIOR_SIZE, depth: INTERIOR_SIZE * 0.7, height: 3 };
    const d = Math.max(s.width, s.depth) * 1.05;
    return { target: [0, s.height * 0.2, 0], position: [d * 0.55, d * 0.85, d * 0.75] };
  }, [size]);

  const switchable = apartments.filter((a) => a.interiorModelUrl);
  const switcher =
    switchable.length > 1 ? (
      <TextField
        select
        size="small"
        label={t("apt.switch")}
        value={apartment.id}
        onChange={(e) => router.push(`/apartments/${e.target.value}#interior`)}
        fullWidth={false}
        sx={{ minWidth: 240, bgcolor: "background.paper" }}
      >
        {switchable.map((a) => (
          <MenuItem key={a.id} value={a.id}>
            {a.apartmentNumber} · {a.name}
          </MenuItem>
        ))}
      </TextField>
    ) : null;

  const backToBuilding = (
    <Button component={Link} href={`/building?apt=${apartment.id}`} variant="outlined" startIcon={<ApartmentIcon />} sx={{ bgcolor: "background.paper", whiteSpace: "nowrap" }}>
      {t("apt.returnBuilding")}
    </Button>
  );

  if (!url || availability === "missing" || error) {
    return (
      <Box>
        <Alert severity="info" sx={{ mb: 3 }}>
          {error
            ? t("apt.interiorError")
            : t("apt.noInterior")}
        </Alert>
        {fallback}
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mt: 3, alignItems: { sm: "center" } }}>
          {backToBuilding}
          {switcher}
        </Stack>
      </Box>
    );
  }

  return (
    <Box>
      <Box ref={ref} sx={{ position: "relative", height: isFullscreen ? "100vh" : height, borderRadius: isFullscreen ? 0 : 1.5, overflow: "hidden", bgcolor: "#e9e6e1", touchAction: "none" }}>
        {availability === "available" && (
          <Canvas shadows dpr={[1, 1.75]} camera={{ fov: 40, position: [18, 22, 22], near: 0.05, far: 300 }} gl={{ antialias: true }} onCreated={({ gl }) => (gl.toneMapping = THREE.ACESFilmicToneMapping)}>
            <color attach="background" args={["#e9e6e1"]} />
            <ambientLight intensity={0.5} />
            <hemisphereLight args={["#fffaf2", "#b5ab9c", 0.7]} />
            <directionalLight position={[10, 18, 8]} intensity={1.6} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004}>
              <orthographicCamera attach="shadow-camera" args={[-12, 12, 12, -12, 0.5, 60]} />
            </directionalLight>
            <pointLight position={[0, 4, 0]} intensity={12} distance={18} color="#ffe8c7" />
            <Environment resolution={256} frames={1}>
              <Lightformer form="rect" intensity={2} position={[0, 10, -8]} scale={[20, 6, 1]} />
              <Lightformer form="rect" intensity={1} position={[-10, 5, 6]} rotation-y={Math.PI / 3} scale={[14, 5, 1]} color="#f4e6d2" />
            </Environment>
            <ModelErrorBoundary onError={(e) => setError(e.message)} resetKey={url}>
              <Suspense fallback={null}>
                <InteriorModel url={url} onReady={setSize} />
              </Suspense>
            </ModelErrorBoundary>
            <ContactShadows position={[0, 0.001, 0]} scale={30} blur={2} far={6} opacity={0.35} />
            <CameraController view={view} viewKey={`${url}|${size ? "ready" : "init"}|${reset}`} minDistance={2} maxDistance={45} maxPolarAngle={Math.PI / 2.05} />
          </Canvas>
        )}
        <LoadingOverlay visible={!size} label={t("ex.loadingInterior")} />
        <Stack spacing={1} sx={{ position: "absolute", right: 12, top: 12, zIndex: 6 }}>
          <Tooltip title="Reset view" placement="left">
            <IconButton onClick={() => setReset((r) => r + 1)} sx={btn} aria-label="Reset view">
              <CenterFocusStrongIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          {supported && (
            <Tooltip title={isFullscreen ? "Exit fullscreen" : "Fullscreen"} placement="left">
              <IconButton onClick={toggle} sx={btn} aria-label="Toggle fullscreen">
                {isFullscreen ? <FullscreenExitIcon fontSize="small" /> : <FullscreenIcon fontSize="small" />}
              </IconButton>
            </Tooltip>
          )}
        </Stack>
      </Box>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mt: 2, alignItems: { sm: "center" } }}>
        {backToBuilding}
        {switcher}
      </Stack>
    </Box>
  );
}

const btn = { bgcolor: "rgba(255,255,255,0.92)", border: "1px solid rgba(28,28,30,0.08)", "&:hover": { bgcolor: "#fff" } };
