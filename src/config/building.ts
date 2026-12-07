import { client } from "@/clients";

/**
 * Configuration for the 3D building experience.
 *
 * The building is delivered as ONE GLB file. Nothing here modifies that file:
 * the viewer clones the scene in memory, then isolates floors either through
 *   1) mesh mappings (if the GLB contains separately named floor / apartment objects), or
 *   2) clipping planes computed from the vertical floor bands below.
 *
 * The values for each building live in its client file (src/clients/<id>.ts).
 * Open /building?inspect=1 to list every mesh name in the loaded model and use
 * them to fill `meshMap` (or edit the mapping from the admin dashboard).
 */
const setup = client.building;

export const buildingConfig = {
  ...setup,
  modelUrl: process.env.NEXT_PUBLIC_BUILDING_MODEL_URL || setup.modelUrl,
  /** Light version shown first while the detailed model loads (only used with the default model URL). */
  previewModelUrl: process.env.NEXT_PUBLIC_BUILDING_PREVIEW_URL || setup.previewModelUrl,
  /** Near-lossless version loaded in the background on desktops (only used with the default model URL). */
  hdModelUrl: process.env.NEXT_PUBLIC_BUILDING_HD_URL || setup.hdModelUrl,
  /** Local Draco decoder (copied from three.js on install). */
  dracoDecoderPath: "/draco/",
};

export function floorLabel(level: number) {
  return buildingConfig.floors.find((f) => f.level === level)?.label ?? `Floor ${level}`;
}

export const statusColors = {
  available: "#2e9d5b",
  reserved: "#e08a1e",
  sold: "#8d8d8d",
} as const;

export const statusLabels = {
  available: "Available",
  reserved: "Reserved",
  sold: "Sold",
} as const;
