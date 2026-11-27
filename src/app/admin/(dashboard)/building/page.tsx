import { Box, Typography } from "@mui/material";
import BuildingSettingsForm from "@/components/admin/BuildingSettingsForm";
import { buildingConfig } from "@/config/building";
import { requireAdmin } from "@/lib/auth/admin";

export const metadata = { title: "Building model" };

export default async function BuildingSettingsPage() {
  const supabase = await requireAdmin();
  const { data } = await supabase.from("site_settings").select("key, value").in("key", ["building_model_url", "building_mesh_map"]);
  const map = Object.fromEntries((data ?? []).map((r) => [r.key as string, r.value as unknown]));
  const storedUrl = typeof map.building_model_url === "string" ? map.building_model_url : "";
  const meshMap = (map.building_mesh_map as object | undefined) ?? buildingConfig.meshMap;
  return (
    <Box>
      <Typography variant="h3" sx={{ mb: 1 }}>
        Building model
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3, maxWidth: 760 }}>
        Replace the 3D building and map its objects to apartments and floors. The original GLB file is never modified — the website clones it in the browser.
      </Typography>
      <BuildingSettingsForm storedUrl={storedUrl} defaultUrl={buildingConfig.modelUrl} meshMap={JSON.stringify(meshMap, null, 2)} />
    </Box>
  );
}
