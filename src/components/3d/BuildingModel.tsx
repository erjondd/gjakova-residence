"use client";

import { useGLTF } from "@react-three/drei";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { buildingConfig, statusColors } from "@/config/building";
import type { FloorBand } from "@/lib/three/floorBands";
import { collectMeshNames, findMeshesByNames, prepareBuilding, type BuildingFrame, type PrepareOptions } from "@/lib/three/modelUtils";
import { scheduleBvh } from "@/lib/three/bvh";
import { createSchematicBuilding } from "@/lib/three/schematic";
import type { Apartment, MeshMapping } from "@/types";
import { client } from "@/clients";

export interface BuildingModelProps {
  bands: FloorBand[];
  selectedFloor: number | null;
  floorApartments: Apartment[];
  selectedApartmentId: string | null;
  meshMap: MeshMapping;
  interactive: boolean;
  onReady: (info: { frame: BuildingFrame; meshNames: string[]; mappedApartmentIds: string[]; apartmentCenters: Record<string, [number, number, number]>; object: THREE.Object3D; sourceUrl: string | null }) => void;
  /** Walk-through mode: no section cut, so ceilings and upper floors stay in place. */
  walking?: boolean;
  onSelectApartment?: (id: string) => void;
}

const NO_CLIP = 1e5;

function BuildingObject({ source, prepareOptions, sourceUrl = null, ...props }: BuildingModelProps & { source: THREE.Object3D; prepareOptions?: PrepareOptions; sourceUrl?: string | null }) {
  const { bands, floorApartments, selectedApartmentId, meshMap, interactive, onReady, onSelectApartment, walking } = props;
  const selectedFloor = walking ? null : props.selectedFloor;
  const H = buildingConfig.normalizedHeight;

  const prepared = useMemo(() => prepareBuilding(source, H, prepareOptions), [source, H, prepareOptions]);

  // Clipping planes: `main` keeps everything below the cut, `ghost` keeps everything above it.
  const planes = useMemo(
    () => ({ main: new THREE.Plane(new THREE.Vector3(0, -1, 0), NO_CLIP), ghost: new THREE.Plane(new THREE.Vector3(0, 1, 0), -NO_CLIP) }),
    [],
  );

  const ghostMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#c9c3ba",
        transparent: true,
        opacity: 0.07,
        depthWrite: false,
        roughness: 1,
        clippingPlanes: [planes.ghost],
      }),
    [planes],
  );

  const ghost = useMemo(() => {
    const g = prepared.object.clone(true);
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.material = ghostMaterial;
        m.castShadow = false;
        m.receiveShadow = false;
        m.raycast = () => undefined; // ghost never intercepts clicks
      }
    });
    g.visible = false;
    return g;
  }, [prepared, ghostMaterial]);

  // Mesh mappings ------------------------------------------------------------
  const floorMeshes = useMemo(() => {
    const map = new Map<number, THREE.Mesh[]>();
    Object.entries(meshMap.floors).forEach(([level, names]) => {
      const meshes = findMeshesByNames(prepared.object, names);
      if (meshes.length) map.set(Number(level), meshes);
    });
    return map;
  }, [prepared, meshMap.floors]);
  const useFloorMeshes = floorMeshes.size > 0;

  const apartmentMeshes = useMemo(() => {
    const map = new Map<string, THREE.Mesh[]>();
    Object.entries(meshMap.apartments).forEach(([id, names]) => {
      const meshes = findMeshesByNames(prepared.object, names);
      if (meshes.length) map.set(id, meshes);
    });
    return map;
  }, [prepared, meshMap.apartments]);

  const meshToApartment = useMemo(() => {
    const map = new Map<string, string>();
    apartmentMeshes.forEach((meshes, id) => meshes.forEach((m) => map.set(m.uuid, id)));
    return map;
  }, [apartmentMeshes]);

  // Clipping setup (only in band mode)
  useEffect(() => {
    if (useFloorMeshes) return;
    prepared.materials.forEach((m) => {
      m.clippingPlanes = [planes.main];
      m.needsUpdate = true;
    });
  }, [prepared, planes, useFloorMeshes]);

  // Report geometry + model structure
  useEffect(() => {
    const centers: Record<string, [number, number, number]> = {};
    apartmentMeshes.forEach((meshes, id) => {
      const box = new THREE.Box3();
      meshes.forEach((m) => box.expandByObject(m));
      const c = box.getCenter(new THREE.Vector3());
      centers[id] = [c.x, c.y, c.z];
    });
    onReady({
      frame: prepared.frame,
      meshNames: collectMeshNames(prepared.object),
      mappedApartmentIds: [...apartmentMeshes.keys()],
      apartmentCenters: centers,
      object: prepared.object,
      sourceUrl,
    });
  }, [prepared, apartmentMeshes, onReady, sourceUrl]);

  // Floor isolation via mapped floor meshes (visibility / ghosting, non-destructive)
  useEffect(() => {
    if (!useFloorMeshes) return;
    const swapped: Array<[THREE.Mesh, THREE.Material | THREE.Material[]]> = [];
    if (selectedFloor != null) {
      floorMeshes.forEach((meshes, level) => {
        if (level <= selectedFloor) return;
        meshes.forEach((m) => {
          swapped.push([m, m.material]);
          m.material = ghostMaterial;
          m.castShadow = false;
        });
      });
    }
    return () => {
      swapped.forEach(([m, mat]) => {
        m.material = mat;
        m.castShadow = true;
      });
    };
  }, [useFloorMeshes, floorMeshes, selectedFloor, ghostMaterial]);

  // Status tint on mapped apartment meshes
  const statusMaterials = useMemo(() => {
    const make = (color: string, emissive = 0.15) =>
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: emissive, transparent: true, opacity: 0.85, roughness: 0.6, clippingPlanes: useFloorMeshes ? [] : [planes.main] });
    return {
      available: make(statusColors.available),
      reserved: make(statusColors.reserved),
      sold: make(statusColors.sold),
      selected: make(client.colors.accentLight, 0.45),
    };
  }, [planes, useFloorMeshes]);

  useEffect(() => {
    const swapped: Array<[THREE.Mesh, THREE.Material | THREE.Material[]]> = [];
    floorApartments.forEach((apt) => {
      const meshes = apartmentMeshes.get(apt.id);
      if (!meshes) return;
      const mat = apt.id === selectedApartmentId ? statusMaterials.selected : statusMaterials[apt.status];
      meshes.forEach((m) => {
        swapped.push([m, m.material]);
        m.material = mat;
      });
    });
    return () => swapped.forEach(([m, mat]) => (m.material = mat));
  }, [floorApartments, apartmentMeshes, selectedApartmentId, statusMaterials]);

  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);

  // Shadows are rendered on demand (static building): refresh them whenever the model changes.
  useEffect(() => {
    gl.shadowMap.needsUpdate = true;
    invalidate();
    // Prepare collision data in idle time so "Walk inside" opens instantly.
    return scheduleBvh(prepared.object);
  }, [prepared, gl, invalidate]);

  // Smoothly animate the section cut
  const cut = useRef(NO_CLIP);
  useFrame((state, dt) => {
    if (useFloorMeshes) return;
    const band = bands.find((b) => b.level === selectedFloor);
    const target = band ? band.max * H - 0.02 : H + 2;
    const current = cut.current >= NO_CLIP ? H + 2 : cut.current;
    const next = THREE.MathUtils.damp(current, target, 5, dt);
    cut.current = next;
    const clipping = next < H + 1;
    planes.main.constant = clipping ? next : NO_CLIP;
    planes.ghost.constant = clipping ? -next : -NO_CLIP;
    ghost.visible = clipping;
    if (Math.abs(next - target) > 0.005) {
      // keep animating (render-on-demand) and keep shadows in sync with the cut
      state.invalidate();
      gl.shadowMap.needsUpdate = true;
    }
  });

  useEffect(
    () => () => {
      prepared.materials.forEach((m) => m.dispose());
    },
    [prepared],
  );
  useEffect(() => () => ghostMaterial.dispose(), [ghostMaterial]);
  useEffect(() => () => Object.values(statusMaterials).forEach((m) => m.dispose()), [statusMaterials]);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!interactive || !onSelectApartment) return;
    const id = meshToApartment.get(e.object.uuid);
    if (id && floorApartments.some((a) => a.id === id)) {
      e.stopPropagation();
      onSelectApartment(id);
    }
  };
  const handleOver = (e: ThreeEvent<PointerEvent>) => {
    const id = meshToApartment.get(e.object.uuid);
    if (interactive && id && floorApartments.some((a) => a.id === id)) document.body.style.cursor = "pointer";
  };

  return (
    <group>
      <primitive object={prepared.object} onClick={handleClick} onPointerOver={handleOver} onPointerOut={() => (document.body.style.cursor = "")} />
      {!useFloorMeshes && <primitive object={ghost} />}
    </group>
  );
}

/** The real building, loaded from a GLB file (Draco / Meshopt compressed files supported). */
export function GLBBuilding({ url, ...props }: BuildingModelProps & { url: string }) {
  const gltf = useGLTF(url, buildingConfig.dracoDecoderPath);
  return <BuildingObject source={gltf.scene} prepareOptions={GLB_OPTIONS} sourceUrl={url} {...props} />;
}

const GLB_OPTIONS: PrepareOptions = { footprint: buildingConfig.footprint, materialFallback: buildingConfig.materialFallback };

/** Neutral schematic massing — only used when building.glb is unavailable. */
export function SchematicBuilding(props: BuildingModelProps) {
  const { width, depth } = buildingConfig.schematic;
  const H = buildingConfig.normalizedHeight;
  const source = useMemo(() => createSchematicBuilding({ width, depth, height: H, bands: props.bands }), [width, depth, H, props.bands]);
  return <BuildingObject source={source} {...props} />;
}
