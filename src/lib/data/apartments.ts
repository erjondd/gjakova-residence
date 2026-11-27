import "server-only";

import { buildingConfig } from "@/config/building";
import { sampleApartments } from "@/data/sample-apartments";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { rowToApartment, type ApartmentRow } from "@/lib/supabase/mappers";
import { createPublicClient } from "@/lib/supabase/server";
import type { Apartment, BuildingSettings, MeshMapping } from "@/types";

export interface DataResult<T> {
  data: T;
  source: "supabase" | "sample";
  error?: string;
}

const sortApartments = (list: Apartment[]) =>
  [...list].sort((a, b) => a.floor - b.floor || a.apartmentNumber.localeCompare(b.apartmentNumber, "en", { numeric: true }));

export async function getApartments(): Promise<DataResult<Apartment[]>> {
  if (!isSupabaseConfigured) return { data: sortApartments(sampleApartments), source: "sample" };
  const supabase = createPublicClient();
  const { data, error } = await supabase.from("apartments").select("*");
  if (error) {
    console.error("[apartments] Supabase error:", error.message);
    return { data: [], source: "supabase", error: "Apartment data is temporarily unavailable." };
  }
  return { data: sortApartments((data as ApartmentRow[]).map(rowToApartment)), source: "supabase" };
}

export async function getApartment(id: string): Promise<Apartment | null> {
  if (!isSupabaseConfigured) return sampleApartments.find((a) => a.id === id) ?? null;
  const supabase = createPublicClient();
  const { data, error } = await supabase.from("apartments").select("*").eq("id", id).maybeSingle();
  if (error) {
    console.error("[apartments] Supabase error:", error.message);
    return null;
  }
  return data ? rowToApartment(data as ApartmentRow) : null;
}

function normaliseMeshMap(value: unknown): MeshMapping {
  const v = (value ?? {}) as Partial<MeshMapping>;
  return {
    apartments: { ...buildingConfig.meshMap.apartments, ...(v.apartments ?? {}) },
    floors: { ...buildingConfig.meshMap.floors, ...(v.floors ?? {}) },
  };
}

/** Building model URL + mesh mapping (admin overrides stored in Supabase `site_settings`). */
export async function getBuildingSettings(): Promise<BuildingSettings> {
  const fallback: BuildingSettings = { modelUrl: buildingConfig.modelUrl, meshMap: normaliseMeshMap(null) };
  if (!isSupabaseConfigured) return fallback;
  const supabase = createPublicClient();
  const { data, error } = await supabase.from("site_settings").select("key, value").in("key", ["building_model_url", "building_mesh_map"]);
  if (error || !data) return fallback;
  const map = Object.fromEntries(data.map((r) => [r.key as string, r.value as unknown]));
  return {
    modelUrl: typeof map.building_model_url === "string" && map.building_model_url ? map.building_model_url : fallback.modelUrl,
    meshMap: normaliseMeshMap(map.building_mesh_map),
  };
}
