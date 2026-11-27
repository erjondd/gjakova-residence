"use client";

import { Alert, Box, Button, Card, CardContent, CircularProgress, Stack, TextField, Typography } from "@mui/material";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveBuildingSettings } from "@/app/admin/actions";
import { STORAGE_BUCKETS } from "@/lib/supabase/env";
import { uploadPublicFile } from "@/lib/supabase/upload";
import { UploadButton } from "./ApartmentForm";

const EXAMPLE = `{
  "apartments": { "f1-a": ["Apt_1A"], "ph01": ["Penthouse_01"] },
  "floors": { "1": ["Level_01"], "7": ["Level_07"] }
}`;

export default function BuildingSettingsForm({ storedUrl, defaultUrl, meshMap }: { storedUrl: string; defaultUrl: string; meshMap: string }) {
  const router = useRouter();
  const [url, setUrl] = useState(storedUrl);
  const [mapping, setMapping] = useState(meshMap);
  const [uploading, setUploading] = useState(false);
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  let jsonError: string | null = null;
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(mapping || "{}");
  } catch (e) {
    jsonError = e instanceof Error ? e.message : "Invalid JSON";
  }

  const onUpload = async (files: FileList | null) => {
    if (!files?.[0]) return;
    setUploading(true);
    setResult(null);
    try {
      setUrl(await uploadPublicFile(STORAGE_BUCKETS.models, files[0], "building"));
      setResult({ ok: true, text: "Model uploaded. Save to publish it on the website." });
    } catch (e) {
      setResult({ ok: false, text: `Upload failed: ${e instanceof Error ? e.message : "unknown error"}` });
    } finally {
      setUploading(false);
    }
  };

  const save = () =>
    startTransition(async () => {
      const r = await saveBuildingSettings({ modelUrl: url, meshMap: parsed });
      setResult(r.ok ? { ok: true, text: r.message ?? "Saved." } : { ok: false, text: r.error });
      if (r.ok) router.refresh();
    });

  return (
    <Stack spacing={3}>
      <Card>
        <CardContent>
          <Typography variant="h5" sx={{ mb: 1 }}>
            Building GLB
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Leave empty to use the default <code>{defaultUrl}</code>. Use Draco or Meshopt compression and keep the file under ~30 MB for good mobile performance.
          </Typography>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "flex-start" } }}>
            <TextField size="small" label="Model URL" value={url} onChange={(e) => setUrl(e.target.value)} placeholder={defaultUrl} />
            <UploadButton label="Upload .glb" accept=".glb,model/gltf-binary" busy={uploading} onFiles={onUpload} />
          </Stack>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Typography variant="h5" sx={{ mb: 1 }}>
            Mesh mapping
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Map apartment IDs and floor numbers to object names inside the GLB. Open{" "}
            <Link href="/building?inspect=1" target="_blank">
              the 3D explorer with the model inspector
            </Link>{" "}
            to see every object name. Apartments without a mapping use indicative zones; floors without a mapping are isolated with clipping planes.
          </Typography>
          <TextField
            multiline
            minRows={10}
            value={mapping}
            onChange={(e) => setMapping(e.target.value)}
            error={!!jsonError}
            helperText={jsonError ?? "JSON"}
            slotProps={{ htmlInput: { style: { fontFamily: "ui-monospace, monospace", fontSize: 13 }, spellCheck: false } }}
          />
          <Box component="details" sx={{ mt: 1.5, fontSize: 13 }}>
            <summary>Example</summary>
            <Box component="pre" sx={{ bgcolor: "#f5f3ef", p: 1.5, borderRadius: 1, overflow: "auto" }}>
              {EXAMPLE}
            </Box>
          </Box>
        </CardContent>
      </Card>

      {result && <Alert severity={result.ok ? "success" : "error"}>{result.text}</Alert>}
      <Stack direction="row" spacing={1.5} sx={{ justifyContent: "flex-end" }}>
        <Button
          onClick={() => {
            setUrl("");
            setMapping(JSON.stringify({ apartments: {}, floors: {} }, null, 2));
          }}
        >
          Reset to defaults
        </Button>
        <Button variant="contained" onClick={save} disabled={pending || uploading || !!jsonError} startIcon={pending ? <CircularProgress size={16} color="inherit" /> : null}>
          Save building settings
        </Button>
      </Stack>
    </Stack>
  );
}
