"use client";

import CenterFocusStrongIcon from "@mui/icons-material/CenterFocusStrong";
import CloseIcon from "@mui/icons-material/Close";
import DirectionsWalkIcon from "@mui/icons-material/DirectionsWalk";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowLeftIcon from "@mui/icons-material/KeyboardArrowLeft";
import KeyboardArrowRightIcon from "@mui/icons-material/KeyboardArrowRight";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import WbSunnyOutlinedIcon from "@mui/icons-material/WbSunnyOutlined";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import StopRoundedIcon from "@mui/icons-material/StopRounded";
import FullscreenExitIcon from "@mui/icons-material/FullscreenExit";
import FullscreenIcon from "@mui/icons-material/Fullscreen";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { Alert, Box, Button, FormControlLabel, IconButton, MenuItem, Popover, Slider, Stack, Switch, TextField, Tooltip, Typography, type SxProps, type Theme } from "@mui/material";
import { PerformanceMonitor, Sky, useProgress } from "@react-three/drei";
import { EffectComposer, N8AO, SMAA } from "@react-three/postprocessing";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import * as THREE from "three";
import { buildingConfig } from "@/config/building";
import type { DictKey } from "@/i18n/dictionaries";
import { useT } from "@/i18n/I18nProvider";
import { siteConfig } from "@/config/site";
import { localTimeToDate, sunDirection, sunPosition } from "@/lib/three/sun";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useModelAvailability } from "@/hooks/useModelAvailability";
import { computeFloorBands } from "@/lib/three/floorBands";
import type { BuildingFrame } from "@/lib/three/modelUtils";
import type { Apartment, BuildingSettings } from "@/types";
import { GLBBuilding, SchematicBuilding, type BuildingModelProps } from "./BuildingModel";
import CameraController, { type CameraView } from "./CameraController";
import FloorOverlays, { zoneBox } from "./FloorOverlays";
import LoadingOverlay from "./LoadingOverlay";
import ModelErrorBoundary from "./ModelErrorBoundary";
import ModelInspector from "./ModelInspector";
import SceneEnvironment from "./SceneEnvironment";
import type { FloorScan } from "@/lib/three/floorScan";
import WalkControls, { type WalkApi, type WalkPad, type WalkPose, type WalkStart } from "./WalkControls";
import WalkMinimap from "./WalkMinimap";

export interface BuildingViewerProps {
  apartments: Apartment[];
  settings: BuildingSettings;
  mode?: "showcase" | "explore";
  selectedFloor?: number | null;
  selectedApartmentId?: string | null;
  onSelectFloor?: (level: number | null) => void;
  onSelectApartment?: (id: string | null) => void;
  /** Lists model mesh names to help build the apartment/floor mapping. */
  inspect?: boolean;
  dark?: boolean;
  sx?: SxProps<Theme>;
  /** UI rendered on top of the canvas (kept inside the fullscreen element). */
  children?: ReactNode;
  showToolbar?: boolean;
  /** Called when the viewer falls back to the schematic massing. */
  onModelState?: (state: "model" | "schematic") => void;
  /**
   * Scroll-driven "story" mode: the camera follows `progress` (0 … number of keyframes - 1)
   * instead of user controls, and `highlightFloor` lights up a floor band.
   */
  story?: { progress: RefObject<number>; highlightFloor?: number | null } | null;
  /** Stop rendering (e.g. when the canvas is scrolled out of view). */
  paused?: boolean;
  /** Called when the visitor enters or leaves the first-person walk-through. */
  onWalkChange?: (walking: boolean) => void;
}

export interface SunSettings {
  enabled: boolean;
  /** 0 = January */
  month: number;
  /** local time, decimal hours */
  hour: number;
}

type Quality = "high" | "low";


function sunLight(sun: SunSettings) {
  if (!sun.enabled) return null;
  const year = new Date().getFullYear();
  const date = localTimeToDate(year, sun.month, 21, sun.hour);
  const { altitude, bearing } = sunPosition(date, siteConfig.location.lat, siteConfig.location.lng);
  const dir = sunDirection(Math.max(altitude, -0.05), bearing, buildingConfig.north.rotationDeg);
  const intensity = altitude <= 0 ? 0.05 : 3.2 * Math.pow(Math.sin(altitude), 0.45);
  return { dir, intensity, altitude };
}

const formatHour = (h: number) => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;

interface WalkState {
  floor: number;
  aptId: string | null;
  n: number;
}

/** Camera keyframes for the homepage story, expressed relative to the building size. */
const STORY_KEYFRAMES = [
  { az: 0, elev: 9, dist: 1.12, ty: 0.46 }, // hero
  { az: 40, elev: 6, dist: 1.05, ty: 0.55 }, // closer, low angle
  { az: -58, elev: 20, dist: 0.95, ty: 0.5 }, // side elevation, floors scan
  { az: -12, elev: 52, dist: 1.05, ty: -1 }, // above the cut floor (ty -1 = selected floor)
  { az: 24, elev: 46, dist: 0.92, ty: -1 }, // closer, ready to choose
];
export const STORY_STEPS = STORY_KEYFRAMES.length;

function StoryCamera({ progress, frame, bands, floor }: { progress: RefObject<number>; frame: BuildingFrame | null; bands: ReturnType<typeof computeFloorBands>; floor: number | null }) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const target = useRef(new THREE.Vector3(0, 10, 0));
  const goalPos = useMemo(() => new THREE.Vector3(), []);
  const goalTarget = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, dt) => {
    const H = buildingConfig.normalizedHeight;
    const f = frame ?? { width: buildingConfig.schematic.width, depth: buildingConfig.schematic.depth, height: H };
    const aspect = size.width / Math.max(size.height, 1);
    const p = THREE.MathUtils.clamp(progress.current ?? 0, 0, STORY_KEYFRAMES.length - 1);
    const i = Math.min(Math.floor(p), STORY_KEYFRAMES.length - 2);
    const t = THREE.MathUtils.smootherstep(p - i, 0, 1);
    const a = STORY_KEYFRAMES[i];
    const b = STORY_KEYFRAMES[i + 1];
    const band = bands.find((x) => x.level === floor);
    const tyOf = (k: (typeof STORY_KEYFRAMES)[number]) => (k.ty < 0 ? (band ? (band.min + band.max) / 2 : 0.6) : k.ty);
    const lerp = THREE.MathUtils.lerp;
    const az = THREE.MathUtils.degToRad(lerp(a.az, b.az, t));
    const el = THREE.MathUtils.degToRad(lerp(a.elev, b.elev, t));
    const radius = 0.5 * Math.sqrt(f.width ** 2 + f.depth ** 2 + f.height ** 2);
    const fov = THREE.MathUtils.degToRad(buildingConfig.camera.fov);
    const narrow = aspect < 1 ? Math.min(1 / Math.max(aspect, 0.45), 1.8) : 1;
    const d = (radius / Math.sin(fov / 2)) * lerp(a.dist, b.dist, t) * narrow;
    const ty = lerp(tyOf(a), tyOf(b), t) * f.height;

    const home = buildingConfig.camera.home;
    const base = Math.atan2(home.position[0] - home.target[0], home.position[2] - home.target[2]);
    const dirX = Math.sin(base + az);
    const dirZ = Math.cos(base + az);
    goalTarget.set(f.cx ?? 0, ty, f.cz ?? 0);
    if (aspect >= 1.1) {
      // Text sits on the left: shift the look-at point left so the building appears on the right.
      const shift = d * 0.2;
      goalTarget.x -= dirZ * shift;
      goalTarget.z += dirX * shift;
    } else {
      // Text sits on top on portrait screens: keep the building lower in frame.
      goalTarget.y += d * 0.12;
    }
    goalPos.set(goalTarget.x + dirX * d * Math.cos(el), Math.max(goalTarget.y + d * Math.sin(el), 1.2), goalTarget.z + dirZ * d * Math.cos(el));

    const k = 1 - Math.exp(-dt * 3.2);
    camera.position.lerp(goalPos, k);
    target.current.lerp(goalTarget, k);
    camera.lookAt(target.current);
  });
  return null;
}

interface ModelInfo {
  frame: BuildingFrame;
  meshNames: string[];
  mappedApartmentIds: string[];
  apartmentCenters: Record<string, [number, number, number]>;
  object: THREE.Object3D;
  sourceUrl: string | null;
}

const tmp = new THREE.Vector3();

function computeView(
  frame: BuildingFrame | null,
  aspect: number,
  selectedFloor: number | null,
  bands: ReturnType<typeof computeFloorBands>,
  focus: [number, number, number] | null,
): CameraView {
  const H = buildingConfig.normalizedHeight;
  const f = frame ?? { width: buildingConfig.schematic.width, depth: buildingConfig.schematic.depth, height: H };
  const home = buildingConfig.camera.home;
  const dir = tmp.set(home.position[0] - home.target[0], 0, home.position[2] - home.target[2]).normalize().clone();
  const fov = THREE.MathUtils.degToRad(buildingConfig.camera.fov);
  const narrow = aspect < 1 ? Math.min(1 / Math.max(aspect, 0.45), 1.7) : 1;

  const orbit = (target: [number, number, number], distance: number, elevationDeg: number): CameraView => {
    const el = THREE.MathUtils.degToRad(elevationDeg);
    const d = distance * narrow;
    // On portrait screens the UI sheet covers the lower part: pan the view down so the subject sits higher.
    const pan = aspect < 1 ? d * 0.17 : 0;
    const t: [number, number, number] = [target[0], target[1] - pan, target[2]];
    return {
      target: t,
      position: [t[0] + dir.x * d * Math.cos(el), t[1] + d * Math.sin(el), t[2] + dir.z * d * Math.cos(el)],
    };
  };

  const band = bands.find((b) => b.level === selectedFloor);
  if (band && focus) {
    return orbit(focus, Math.max(f.width, f.depth) * 1.15 + 8, 44);
  }
  if (band) {
    const y = ((band.min + band.max) / 2) * H;
    return orbit([f.cx ?? 0, y, f.cz ?? 0], Math.max(f.width, f.depth) * 1.7 + 12, 48);
  }
  const radius = 0.5 * Math.sqrt(f.width ** 2 + f.depth ** 2 + f.height ** 2);
  const distance = (radius / Math.sin(fov / 2)) * 1.45;
  return orbit([f.cx ?? 0, f.height * 0.48, f.cz ?? 0], distance, 14);
}

function Scene(
  props: BuildingModelProps & {
    useModel: boolean;
    modelUrl: string;
    onModelError: (e: Error) => void;
    info: ModelInfo | null;
    hoveredFloor: number | null;
    setHoveredFloor: (l: number | null) => void;
    onSelectFloor: (l: number | null) => void;
    resetCounter: number;
    mode: "showcase" | "explore";
    dark: boolean;
    floorStats: Record<number, { available: number; total: number }>;
    story: BuildingViewerProps["story"];
    walk: WalkState | null;
    walkPad: RefObject<WalkPad>;
    walkFloorApartments: Apartment[];
    walkApi: RefObject<WalkApi | null>;
    walkPose: RefObject<WalkPose>;
    onWalkScan: (scan: FloorScan | null) => void;
    onTourChange: (touring: boolean) => void;
    previewUrl: string | null;
    hdUrl: string | null;
    quality: Quality;
    effects: boolean;
    sun: ReturnType<typeof sunLight>;
  },
) {
  const { useModel, modelUrl, onModelError, info, hoveredFloor, setHoveredFloor, onSelectFloor, resetCounter, mode, dark, floorStats, story, walk, walkPad, walkFloorApartments, walkApi, walkPose, onWalkScan, onTourChange, previewUrl, hdUrl, quality, effects, sun, ...modelProps } = props;
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const sunKey = sun ? sun.dir.map((v) => v.toFixed(3)).join(",") : "studio";
  // Shadows are static (rendered on demand): refresh when the light or quality changes.
  useEffect(() => {
    gl.shadowMap.needsUpdate = true;
    invalidate();
  }, [gl, invalidate, sunKey, quality, info]);
  const { bands, selectedFloor, floorApartments, selectedApartmentId, onSelectApartment } = modelProps;
  const size = useThree((s) => s.size);
  const aspect = size.width / Math.max(size.height, 1);
  const interactive = mode === "explore";

  const focus = useMemo<[number, number, number] | null>(() => {
    if (!selectedApartmentId || !info) return null;
    if (info.apartmentCenters[selectedApartmentId]) return info.apartmentCenters[selectedApartmentId];
    const apt = floorApartments.find((a) => a.id === selectedApartmentId);
    const band = bands.find((b) => b.level === selectedFloor);
    const rect = apt && buildingConfig.zones[apt.unitType];
    if (!apt || !band || !rect) return null;
    return zoneBox(info.frame, band, rect).center;
  }, [selectedApartmentId, info, floorApartments, bands, selectedFloor]);

  const view = useMemo(() => computeView(info?.frame ?? null, aspect, selectedFloor, bands, focus), [info, aspect, selectedFloor, bands, focus]);
  const viewKey = `${info ? "ready" : "init"}|${selectedFloor}|${selectedApartmentId}|${resetCounter}|${aspect > 1 ? "w" : "n"}|${walk ? "walk" : ""}`;

  // First-person start point: the chosen apartment's zone, or the middle of the floor plate, at eye height.
  const walkStart = useMemo<WalkStart | null>(() => {
    if (!walk || !info) return null;
    const f = info.frame;
    const u = f.unitsPerMeter ?? 1;
    const band = bands.find((b) => b.level === walk.floor) ?? bands[0];
    let x = f.cx ?? 0;
    let z = f.cz ?? 0;
    const apt = walkFloorApartments.find((a) => a.id === walk.aptId);
    const rect = apt && buildingConfig.zones[apt.unitType];
    const mapped = walk.aptId ? info.apartmentCenters[walk.aptId] : undefined;
    if (mapped) [x, , z] = mapped;
    else if (rect) [x, , z] = zoneBox(f, band, rect).center;
    const home = buildingConfig.camera.home;
    const yaw = Math.atan2(home.position[0] - home.target[0], home.position[2] - home.target[2]);
    return { position: [x, band.min * buildingConfig.normalizedHeight + 1.6 * u, z], yaw };
  }, [walk, info, bands, walkFloorApartments]);

  const walkArea = useMemo(() => {
    if (!info) return null;
    const f = info.frame;
    const cx = f.cx ?? 0;
    const cz = f.cz ?? 0;
    return { minX: cx - f.width / 2, maxX: cx + f.width / 2, minZ: cz - f.depth / 2, maxZ: cz + f.depth / 2 };
  }, [info]);

  const zoneApartments = useMemo(
    () => floorApartments.filter((a) => !info?.mappedApartmentIds.includes(a.id)),
    [floorApartments, info],
  );

  return (
    <>
      <SceneEnvironment dark={dark} shadows={quality === "high"} shadowKey={`${info ? info.object.uuid : "none"}|${sunKey}`} sun={sun ? { dir: sun.dir, intensity: sun.intensity } : null} />
      {sun && !dark && sun.altitude > -0.1 && (
        <Sky distance={450} sunPosition={[sun.dir[0] * 100, sun.dir[1] * 100, sun.dir[2] * 100]} turbidity={6} rayleigh={1.4} mieCoefficient={0.004} mieDirectionalG={0.82} />
      )}
      <ModelErrorBoundary onError={onModelError} resetKey={modelUrl}>
        <Suspense fallback={null}>
          {useModel ? (
            // A light preview model appears first; the detailed model replaces it when it has loaded.
            <Suspense fallback={previewUrl ? <GLBBuilding url={previewUrl} {...modelProps} walking={!!walk} /> : null}>
              {/* Detail steps: preview → standard → HD (desktop). Each level stays on screen until the next has loaded. */}
              <Suspense fallback={<GLBBuilding url={modelUrl} {...modelProps} walking={!!walk} />}>
                <GLBBuilding url={hdUrl ?? modelUrl} {...modelProps} walking={!!walk} />
              </Suspense>
            </Suspense>
          ) : (
            <SchematicBuilding {...modelProps} walking={!!walk} />
          )}
        </Suspense>
      </ModelErrorBoundary>
      {effects && (
        <EffectComposer multisampling={0}>
          <N8AO halfRes aoRadius={1.1 * (info?.frame.unitsPerMeter ?? 1)} distanceFalloff={1} intensity={walk ? 2.4 : 1.4} />
          <SMAA />
        </EffectComposer>
      )}
      {info && !walk && (interactive || story) && (
        <FloorOverlays
          frame={info.frame}
          bands={bands}
          selectedFloor={selectedFloor}
          hoveredFloor={story ? (story.highlightFloor ?? null) : hoveredFloor}
          onHoverFloor={setHoveredFloor}
          onSelectFloor={(l) => onSelectFloor(l)}
          zoneApartments={zoneApartments}
          floorApartments={floorApartments}
          apartmentCenters={info.apartmentCenters}
          selectedApartmentId={selectedApartmentId}
          onSelectApartment={(id) => onSelectApartment?.(id)}
          floorStats={floorStats}
        />
      )}
      {walk && info && walkStart ? (
        <WalkControls root={info.object} start={walkStart} startKey={walk.floor + "|" + walk.n} unitsPerMeter={info.frame.unitsPerMeter ?? 1}
          pad={walkPad}
          area={walkArea}
          apiRef={walkApi}
          poseRef={walkPose}
          onScan={onWalkScan}
          onTourChange={onTourChange}
        />
      ) : story ? (
        <StoryCamera progress={story.progress} frame={info?.frame ?? null} bands={bands} floor={selectedFloor} />
      ) : (
      <CameraController
        view={view}
        viewKey={viewKey}
        autoRotate={mode === "showcase"}
        enablePan={interactive}
        enableZoom={interactive}
        minDistance={buildingConfig.camera.minDistance}
        maxDistance={buildingConfig.camera.maxDistance}
      />
      )}
    </>
  );
}

export default function BuildingViewer({
  apartments,
  settings,
  mode = "explore",
  selectedFloor = null,
  selectedApartmentId = null,
  onSelectFloor,
  onSelectApartment,
  inspect = false,
  dark = false,
  sx,
  children,
  showToolbar = true,
  onModelState,
  story = null,
  paused = false,
  onWalkChange,
}: BuildingViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { isFullscreen, supported: fsSupported, toggle } = useFullscreen(containerRef);
  const availability = useModelAvailability(settings.modelUrl);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [info, setInfo] = useState<ModelInfo | null>(null);
  const [hoveredFloor, setHoveredFloor] = useState<number | null>(null);
  const [resetCounter, setResetCounter] = useState(0);
  const [showInspector, setShowInspector] = useState(inspect);
  const { active: loading, progress } = useProgress();
  const [walk, setWalk] = useState<WalkState | null>(null);
  const { t, floor: floorLabel } = useT();
  const MONTHS = t("months").split(",");
  const [quality, setQuality] = useState<Quality>("high");
  const [dpr, setDpr] = useState(1.5);
  const [touch, setTouch] = useState(false);
  const [sunSettings, setSunSettings] = useState<SunSettings>({ enabled: false, month: 5, hour: 15 });
  const [sunAnchor, setSunAnchor] = useState<HTMLElement | null>(null);
  const sun = useMemo(() => sunLight(sunSettings), [sunSettings]);
  const previewUrl = settings.modelUrl === buildingConfig.modelUrl ? buildingConfig.previewModelUrl : null;
  const previewAvailability = useModelAvailability(previewUrl);
  const hdCandidate = settings.modelUrl === buildingConfig.modelUrl ? buildingConfig.hdModelUrl : null;
  const hdAvailability = useModelAvailability(hdCandidate);

  // Phones / tablets start on a lighter setting; PerformanceMonitor adapts from there.
  useEffect(() => {
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    setTouch(coarse);
    if (coarse) setDpr(Math.min(window.devicePixelRatio, 1.25));
  }, []);
  const walkPad = useRef<WalkPad>({ forward: 0, strafe: 0, turn: 0 });
  const walkApi = useRef<WalkApi | null>(null);
  const walkPose = useRef<WalkPose>({ x: 0, z: 0, yaw: 0 });
  const [walkScan, setWalkScan] = useState<FloorScan | null>(null);
  const [touring, setTouring] = useState(false);
  const onWalkChangeRef = useRef(onWalkChange);
  onWalkChangeRef.current = onWalkChange;

  const bands = useMemo(() => computeFloorBands(buildingConfig.floors, buildingConfig.verticalLayout), []);
  const floorApartments = useMemo(() => apartments.filter((a) => a.floor === selectedFloor), [apartments, selectedFloor]);
  const floorStats = useMemo(() => {
    const stats: Record<number, { available: number; total: number }> = {};
    apartments.forEach((a) => {
      stats[a.floor] ??= { available: 0, total: 0 };
      stats[a.floor].total++;
      if (a.status === "available") stats[a.floor].available++;
    });
    return stats;
  }, [apartments]);

  const useModel = availability === "available" && !loadError;
  const usingSchematic = availability === "missing" || !!loadError;
  const onModelStateRef = useRef(onModelState);
  onModelStateRef.current = onModelState;

  const handleReady = useCallback((i: ModelInfo) => {
    if (process.env.NODE_ENV !== "production") console.debug("[3D] showing", i.sourceUrl ?? "schematic");
    setInfo(i);
  }, []);
  const handleModelError = useCallback((e: Error) => {
    setInfo(null);
    setLoadError(e.message || "The 3D model could not be loaded.");
  }, []);

  useEffect(() => {
    if (usingSchematic) onModelStateRef.current?.("schematic");
    else if (info) onModelStateRef.current?.("model");
  }, [usingSchematic, info]);

  const showCanvas = availability !== "checking";
  const canWalk = mode === "explore" && !story && !!info;
  // Render continuously only while something animates by itself; otherwise only when something changes.
  const frameloop = paused ? "never" : story || walk || mode === "showcase" ? "always" : "demand";
  const effects = quality === "high" && !touch && mode === "explore" && !story;
  // HD geometry: desktop only, after the standard model is on screen, and only while performance stays high.
  const standardShown = !!info && (info.sourceUrl === settings.modelUrl || info.sourceUrl === hdCandidate);
  const [hdUnlocked, setHdUnlocked] = useState(false);
  useEffect(() => {
    if (standardShown && !hdUnlocked) {
      const id = window.setTimeout(() => setHdUnlocked(true), 1200);
      return () => window.clearTimeout(id);
    }
  }, [standardShown, hdUnlocked]);
  const hdUrl = hdUnlocked && !touch && !story && mode === "explore" && quality === "high" && hdAvailability === "available" && useModel ? hdCandidate : null;

  const startWalk = () => {
    const floor = selectedFloor ?? bands[0]?.level ?? 0;
    setWalk((w) => ({ floor, aptId: selectedApartmentId, n: (w?.n ?? 0) + 1 }));
  };
  const exitWalk = useCallback(() => setWalk(null), []);
  const walkToFloor = (floor: number) => setWalk((w) => (w ? { floor, aptId: null, n: w.n + 1 } : w));

  useEffect(() => {
    onWalkChangeRef.current?.(!!walk);
    if (!walk) {
      setTouring(false);
      setWalkScan(null);
    }
  }, [walk]);
  // Leave walk mode when the story takes over (homepage) or the model changes.
  useEffect(() => {
    if (story || !info) setWalk(null);
  }, [story, info]);
  // Floor chosen in the selector while walking: move there.
  useEffect(() => {
    if (walk && selectedFloor != null && selectedFloor !== walk.floor) walkToFloor(selectedFloor);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFloor]);
  // Esc leaves the walk-through before any other Esc handling.
  useEffect(() => {
    if (!walk) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        setWalk(null);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [walk]);

  const walkFloorApartments = useMemo(() => (walk ? apartments.filter((a) => a.floor === walk.floor) : []), [apartments, walk]);
  const sortedLevels = bands.map((b) => b.level);
  const walkIdx = walk ? sortedLevels.indexOf(walk.floor) : -1;
  const setPad = (patch: Partial<WalkPad>) => Object.assign(walkPad.current, patch);
  const goFloor = (level: number) => (onSelectFloor ? onSelectFloor(level) : walkToFloor(level));

  return (
    <Box
      ref={containerRef}
      sx={[
        { position: "relative", width: "100%", height: "100%", overflow: "hidden", bgcolor: dark ? "#151516" : "#e9e6e1", touchAction: story ? "pan-y" : "none" },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {showCanvas && (
        <Canvas
          key={useModel ? "model" : "schematic"}
          frameloop={frameloop}
          shadows
          dpr={dpr}
          gl={{ antialias: true, powerPreference: "high-performance", localClippingEnabled: true }}
          camera={{ fov: buildingConfig.camera.fov, near: 0.1, far: 600, position: [70, 45, 80] }}
          onCreated={({ gl }) => {
            gl.localClippingEnabled = true;
            gl.shadowMap.autoUpdate = false;
            gl.shadowMap.needsUpdate = true;
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.05;
          }}
          onPointerMissed={() => {
            if (mode === "explore" && selectedApartmentId && !walk) onSelectApartment?.(null);
          }}
          style={{ position: "absolute", inset: 0, pointerEvents: story ? "none" : "auto" }}
        >
          <PerformanceMonitor
            flipflops={3}
            onIncline={() => setDpr((d) => Math.min(d + 0.25, touch ? 1.5 : 1.75))}
            onDecline={() => {
              setDpr((d) => Math.max(d - 0.25, 1));
              setQuality("low");
            }}
            onFallback={() => {
              setDpr(1);
              setQuality("low");
            }}
          />
          <Scene
            useModel={useModel}
            modelUrl={settings.modelUrl}
            onModelError={handleModelError}
            info={info}
            hoveredFloor={hoveredFloor}
            setHoveredFloor={setHoveredFloor}
            onSelectFloor={(l) => onSelectFloor?.(l)}
            resetCounter={resetCounter}
            mode={mode}
            dark={dark}
            floorStats={floorStats}
            story={story}
            walk={walk}
            walkPad={walkPad}
            walkFloorApartments={walkFloorApartments}
            walkApi={walkApi}
            walkPose={walkPose}
            onWalkScan={setWalkScan}
            onTourChange={setTouring}
            previewUrl={previewAvailability === "available" ? previewUrl : null}
            hdUrl={hdUrl}
            quality={quality}
            effects={effects}
            sun={sun}
            bands={bands}
            selectedFloor={selectedFloor}
            floorApartments={floorApartments}
            selectedApartmentId={selectedApartmentId}
            meshMap={settings.meshMap}
            interactive={mode === "explore" && !story}
            onReady={handleReady}
            onSelectApartment={(id) => onSelectApartment?.(id)}
          />
        </Canvas>
      )}

      <LoadingOverlay label={t("ex.loading")} visible={!showCanvas || (!info && (loading || useModel))} progress={useModel ? progress : undefined} dark={dark} />

      {mode === "explore" && usingSchematic && !story && (
        <Alert
          severity={loadError ? "warning" : "info"}
          icon={<InfoOutlinedIcon fontSize="small" />}
          sx={{
            position: "absolute",
            left: "50%",
            transform: "translateX(-50%)",
            bottom: { xs: 132, md: 20 },
            maxWidth: "min(560px, calc(100% - 32px))",
            bgcolor: "rgba(255,255,255,0.92)",
            backdropFilter: "blur(8px)",
            fontSize: 13,
            py: 0.25,
            zIndex: 5,
          }}
        >
          {loadError
            ? t("ex.loadError", { error: loadError })
            : t("ex.schematic", { url: settings.modelUrl })}
        </Alert>
      )}

      {showToolbar && (
        <Stack spacing={1} sx={{ position: "absolute", right: { xs: 12, md: 20 }, top: { xs: 76, md: 96 }, zIndex: 6 }}>
          {canWalk && !walk && (
            <Tooltip title={t("tb.walk")} placement="left">
              <IconButton onClick={startWalk} sx={{ ...toolbarBtn(dark), bgcolor: "secondary.main", color: "#fff", "&:hover": { bgcolor: "secondary.dark" } }} aria-label={t("tb.walk")}>
                <DirectionsWalkIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          <Tooltip title={walk ? t("tb.respawn") : t("tb.reset")} placement="left">
            <IconButton onClick={() => (walk ? setWalk((w) => (w ? { ...w, n: w.n + 1 } : w)) : setResetCounter((c) => c + 1))} sx={toolbarBtn(dark)} aria-label={walk ? t("tb.respawn") : t("tb.reset")}>
              <CenterFocusStrongIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          {mode === "explore" && !story && (
            <Tooltip title={t("tb.sun")} placement="left">
              <IconButton
                onClick={(e) => setSunAnchor(e.currentTarget)}
                sx={{ ...toolbarBtn(dark), ...(sunSettings.enabled ? { bgcolor: "#f3c969", color: "#1c1c1e", "&:hover": { bgcolor: "#f0bd48" } } : {}) }}
                aria-label={t("tb.sun")}
              >
                <WbSunnyOutlinedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          {fsSupported && (
            <Tooltip title={isFullscreen ? t("tb.exitFullscreen") : t("tb.fullscreen")} placement="left">
              <IconButton onClick={toggle} sx={toolbarBtn(dark)} aria-label={isFullscreen ? t("tb.exitFullscreen") : t("tb.fullscreen")}>
                {isFullscreen ? <FullscreenExitIcon fontSize="small" /> : <FullscreenIcon fontSize="small" />}
              </IconButton>
            </Tooltip>
          )}
        </Stack>
      )}

      <Popover
        open={!!sunAnchor}
        anchorEl={sunAnchor}
        onClose={() => setSunAnchor(null)}
        container={containerRef.current}
        anchorOrigin={{ vertical: "top", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { p: 2.5, width: 300, mr: 1 } } }}
      >
        <Typography variant="h6">{t("sun.title")}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          {t("sun.text", { city: siteConfig.location.city })}
        </Typography>
        <FormControlLabel
          control={<Switch checked={sunSettings.enabled} onChange={(e) => setSunSettings((s) => ({ ...s, enabled: e.target.checked }))} color="secondary" />}
          label={t("sun.toggle")}
        />
        <TextField
          select
          size="small"
          label={t("sun.month")}
          value={sunSettings.month}
          disabled={!sunSettings.enabled}
          onChange={(e) => setSunSettings((s) => ({ ...s, month: Number(e.target.value) }))}
          sx={{ mt: 1.5 }}
        >
          {MONTHS.map((m, i) => (
            <MenuItem key={m} value={i}>
              {m}
            </MenuItem>
          ))}
        </TextField>
        <Typography variant="body2" sx={{ mt: 2 }}>
          {t("sun.time")}: <b>{formatHour(sunSettings.hour)}</b>
          {sun && sun.altitude <= 0 ? ` ${t("sun.below")}` : ""}
        </Typography>
        <Slider
          value={sunSettings.hour}
          min={5}
          max={21}
          step={0.25}
          disabled={!sunSettings.enabled}
          onChange={(_, v) => setSunSettings((s) => ({ ...s, hour: v as number }))}
          color="secondary"
          aria-label={t("sun.time")}
          valueLabelDisplay="auto"
          valueLabelFormat={formatHour}
        />
        {!buildingConfig.north.calibrated && (
          <Typography variant="caption" color="text.secondary">
            {t("sun.approx")}
          </Typography>
        )}
      </Popover>

      {walk && (
        <>
          {/* Walk HUD */}
          <Stack
            direction="row"
            spacing={1}
            sx={{ position: "absolute", top: { xs: 76, md: 96 }, left: "50%", transform: "translateX(-50%)", zIndex: 7, alignItems: "center", ...hud, pl: 2, pr: 0.5, py: 0.5 }}
          >
            <DirectionsWalkIcon fontSize="small" sx={{ color: "secondary.light" }} />
            <Typography sx={{ fontSize: 13, fontWeight: 600, whiteSpace: "nowrap" }}>{floorLabel(walk.floor)}</Typography>
            <Tooltip title={t("walk.down")}>
              <span>
                <IconButton size="small" sx={{ color: "#fff" }} disabled={walkIdx <= 0} onClick={() => goFloor(sortedLevels[walkIdx - 1])} aria-label={t("walk.down")}>
                  <KeyboardArrowDownIcon fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title={t("walk.up")}>
              <span>
                <IconButton size="small" sx={{ color: "#fff" }} disabled={walkIdx >= sortedLevels.length - 1} onClick={() => goFloor(sortedLevels[walkIdx + 1])} aria-label={t("walk.up")}>
                  <KeyboardArrowUpIcon fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title={touring ? t("walk.stopTip") : walkScan?.hotspots.length ? t("walk.tourTip") : t("walk.preparing")}>
              <span>
                <Button
                  size="small"
                  disabled={!touring && !walkScan?.hotspots.length}
                  onClick={() => (touring ? walkApi.current?.stopTour() : walkApi.current?.startTour())}
                  startIcon={touring ? <StopRoundedIcon fontSize="small" /> : <PlayArrowRoundedIcon fontSize="small" />}
                  sx={{ color: "#1c1c1e", bgcolor: "secondary.light", "&:hover": { bgcolor: "secondary.main" }, "&.Mui-disabled": { color: "rgba(255,255,255,0.4)", bgcolor: "rgba(255,255,255,0.08)" } }}
                >
                  {touring ? t("walk.stop") : t("walk.tour")}
                </Button>
              </span>
            </Tooltip>
            <Button size="small" onClick={exitWalk} startIcon={<CloseIcon fontSize="small" />} sx={{ color: "#fff", bgcolor: "rgba(255,255,255,0.1)", "&:hover": { bgcolor: "rgba(255,255,255,0.2)" } }}>
              {t("walk.exit")}
            </Button>
          </Stack>

          <Typography
            sx={{ display: { xs: "none", md: "block" }, position: "absolute", bottom: 20, left: "50%", transform: "translateX(-50%)", zIndex: 7, ...hud, px: 2, py: 1, fontSize: 12.5, whiteSpace: "nowrap" }}
          >
            {t("walk.hint")}
          </Typography>

          {walkScan && <WalkMinimap scan={walkScan} poseRef={walkPose} onGo={(x, z) => walkApi.current?.glideTo(x, z)} label={t("walk.map", { floor: floorLabel(walk.floor) })} />}

          {/* Touch pad */}
          <Box sx={{ display: { xs: "grid", md: "none" }, position: "absolute", right: 16, bottom: "max(20px, env(safe-area-inset-bottom))", zIndex: 7, gridTemplateColumns: "repeat(3, 52px)", gridTemplateRows: "repeat(2, 52px)", gap: 0.75 }}>
            {PAD_BUTTONS.map((b) => (
              <IconButton
                key={b.area}
                aria-label={t(b.label)}
                onPointerDown={(e) => {
                  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                  setPad(b.on);
                }}
                onPointerUp={() => setPad(b.off)}
                onPointerCancel={() => setPad(b.off)}
                onContextMenu={(e) => e.preventDefault()}
                sx={{ gridArea: b.area, ...hud, color: "#fff", borderRadius: 2, touchAction: "none", userSelect: "none", "&:active": { bgcolor: "rgba(168,131,90,0.6)" } }}
              >
                <b.Icon />
              </IconButton>
            ))}
          </Box>
        </>
      )}

      {inspect && info && <ModelInspector open={showInspector} onToggle={() => setShowInspector((v) => !v)} names={info.meshNames} mapped={info.mappedApartmentIds} />}

      {children}
    </Box>
  );
}

const PAD_BUTTONS: { area: string; Icon: typeof KeyboardArrowUpIcon; label: DictKey; on: Partial<WalkPad>; off: Partial<WalkPad> }[] = [
  { area: "1 / 2", Icon: KeyboardArrowUpIcon, label: "walk.forward", on: { forward: 1 }, off: { forward: 0 } },
  { area: "2 / 1", Icon: KeyboardArrowLeftIcon, label: "walk.left", on: { turn: -1 }, off: { turn: 0 } },
  { area: "2 / 2", Icon: KeyboardArrowDownIcon, label: "walk.backward", on: { forward: -1 }, off: { forward: 0 } },
  { area: "2 / 3", Icon: KeyboardArrowRightIcon, label: "walk.right", on: { turn: 1 }, off: { turn: 0 } },
];

const hud = {
  bgcolor: "rgba(22,22,24,0.82)",
  color: "#fff",
  backdropFilter: "blur(12px)",
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: 999,
} as const;

const toolbarBtn = (dark: boolean) => ({
  bgcolor: dark ? "rgba(28,28,30,0.75)" : "rgba(255,255,255,0.9)",
  color: dark ? "#fff" : "#1c1c1e",
  backdropFilter: "blur(8px)",
  border: "1px solid",
  borderColor: dark ? "rgba(255,255,255,0.12)" : "rgba(28,28,30,0.08)",
  "&:hover": { bgcolor: dark ? "rgba(28,28,30,0.95)" : "#fff" },
});
