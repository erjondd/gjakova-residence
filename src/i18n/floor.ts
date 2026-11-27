import { buildingConfig } from "@/config/building";
import type { DictKey } from "./dictionaries";

type T = (key: DictKey, vars?: Record<string, string | number>) => string;

const KNOWN = new Set<string>(["floor.0", "floor.1", "floor.2"]);

/** Localised floor name: uses the translated name for known levels, "Penthouse level", or "Floor n". */
export function floorName(t: T, level: number) {
  const def = buildingConfig.floors.find((f) => f.level === level);
  if (def?.label.toLowerCase().includes("penthouse")) return t("floor.penthouse");
  const key = `floor.${level}`;
  // Named keys exist for the 3-storey configuration (ground / first / second floor).
  if (KNOWN.has(key) && buildingConfig.floors.length <= 3) return t(key as DictKey);
  return t("floor.n", { n: level });
}
