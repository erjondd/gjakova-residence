import type { Metadata } from "next";
import BuildingExplorer from "@/components/building/BuildingExplorer";
import { assistantEnabled } from "@/lib/assistant/ollama";
import { getApartments, getBuildingSettings } from "@/lib/data/apartments";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "The Building — 3D Explorer",
  description: "Rotate the building, select a floor and choose an apartment in 3D.",
};

export default async function BuildingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const [{ data: apartments, error }, settings] = await Promise.all([getApartments(), getBuildingSettings()]);
  const floorParam = Number(Array.isArray(sp.floor) ? sp.floor[0] : sp.floor);
  const apt = Array.isArray(sp.apt) ? sp.apt[0] : sp.apt;
  const inspect = sp.inspect === "1";

  return (
    <BuildingExplorer
      apartments={apartments}
      settings={settings}
      initialFloor={Number.isFinite(floorParam) && floorParam > 0 ? floorParam : null}
      initialApartmentId={apt ?? null}
      inspect={inspect}
      dataError={error}
      assistantEnabled={assistantEnabled()}
    />
  );
}
