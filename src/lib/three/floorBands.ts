import type { FloorDefinition } from "@/types";

export interface FloorBand {
  level: number;
  label: string;
  /** Bottom of the floor band, as fraction (0..1) of model height. */
  min: number;
  /** Top of the floor band, as fraction (0..1) of model height. */
  max: number;
}

/**
 * Derive vertical floor bands for a single-mesh building.
 * Floors without a manual `band` are distributed evenly between bottomOffset and (1 - topOffset).
 */
export function computeFloorBands(
  floors: FloorDefinition[],
  layout: { bottomOffset: number; topOffset: number },
): FloorBand[] {
  const sorted = [...floors].sort((a, b) => a.level - b.level);
  const usable = 1 - layout.bottomOffset - layout.topOffset;
  const step = usable / Math.max(sorted.length, 1);
  return sorted.map((f, i) => ({
    level: f.level,
    label: f.label,
    min: f.band?.min ?? layout.bottomOffset + i * step,
    max: f.band?.max ?? layout.bottomOffset + (i + 1) * step,
  }));
}
