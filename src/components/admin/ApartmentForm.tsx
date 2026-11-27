"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import CloseIcon from "@mui/icons-material/Close";
import UploadIcon from "@mui/icons-material/UploadFile";
import { Alert, Box, Button, Card, CardContent, CircularProgress, IconButton, MenuItem, Stack, TextField, Typography } from "@mui/material";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { saveApartment } from "@/app/admin/actions";
import { statusLabels } from "@/config/building";
import { STORAGE_BUCKETS } from "@/lib/supabase/env";
import { uploadPublicFile } from "@/lib/supabase/upload";
import { apartmentSchema, type ApartmentFormInput, type ApartmentFormValues } from "@/lib/validation/apartment";
import { APARTMENT_STATUSES, type Apartment } from "@/types";

export default function ApartmentForm({ apartment }: { apartment?: Apartment }) {
  const router = useRouter();
  const mode = apartment ? "update" : "create";
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ApartmentFormInput, unknown, ApartmentFormValues>({
    resolver: zodResolver(apartmentSchema),
    defaultValues: apartment
      ? { ...apartment, floorPlanUrl: apartment.floorPlanUrl ?? "", interiorModelUrl: apartment.interiorModelUrl ?? "" }
      : { id: "", apartmentNumber: "", name: "", unitType: "", floor: 1, area: 0, bedrooms: 1, bathrooms: 1, price: 0, status: "available", description: "", floorPlanUrl: "", interiorModelUrl: "", galleryUrls: [] },
  });

  const gallery = watch("galleryUrls") ?? [];
  const floorPlan = watch("floorPlanUrl");
  const folder = (watch("id") as string) || "unassigned";

  const upload = async (kind: "floorPlan" | "model" | "gallery", files: FileList | null) => {
    if (!files?.length) return;
    setError(null);
    setUploading(kind);
    try {
      if (kind === "floorPlan") setValue("floorPlanUrl", await uploadPublicFile(STORAGE_BUCKETS.floorPlans, files[0], folder), { shouldDirty: true });
      if (kind === "model") setValue("interiorModelUrl", await uploadPublicFile(STORAGE_BUCKETS.models, files[0], `apartments/${folder}`), { shouldDirty: true });
      if (kind === "gallery") {
        const urls: string[] = [];
        for (const f of Array.from(files)) urls.push(await uploadPublicFile(STORAGE_BUCKETS.gallery, f, folder));
        setValue("galleryUrls", [...gallery, ...urls], { shouldDirty: true });
      }
    } catch (e) {
      setError(`Upload failed: ${e instanceof Error ? e.message : "unknown error"}`);
    } finally {
      setUploading(null);
    }
  };

  const onSubmit = async (values: ApartmentFormValues) => {
    setError(null);
    const res = await saveApartment(values, mode, apartment?.id);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    router.push("/admin/apartments");
    router.refresh();
  };

  const num = (name: "floor" | "area" | "bedrooms" | "bathrooms" | "price", label: string, step = 1) => (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <TextField {...field} value={field.value ?? ""} type="number" label={label} slotProps={{ htmlInput: { step, min: 0 } }} error={!!errors[name]} helperText={errors[name]?.message} />
      )}
    />
  );

  return (
    <Box component="form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <Stack spacing={3}>
        <Card>
          <CardContent>
            <Typography variant="h5" sx={{ mb: 2 }}>
              Details
            </Typography>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", md: "repeat(4, 1fr)" }, gap: 2 }}>
              <Controller
                name="id"
                control={control}
                render={({ field }) => (
                  <TextField {...field} label="ID (URL)" disabled={mode === "update"} error={!!errors.id} helperText={errors.id?.message ?? (mode === "update" ? "Cannot be changed" : "e.g. f3-b")} />
                )}
              />
              <Controller name="apartmentNumber" control={control} render={({ field }) => <TextField {...field} label="Apartment number" error={!!errors.apartmentNumber} helperText={errors.apartmentNumber?.message} />} />
              <Controller name="name" control={control} render={({ field }) => <TextField {...field} label="Name" error={!!errors.name} helperText={errors.name?.message ?? "e.g. Apartment B"} />} />
              <Controller name="unitType" control={control} render={({ field }) => <TextField {...field} label="Layout code" helperText="Matches a 3D zone: A, B, C, D, PH01…" />} />
              {num("floor", "Floor")}
              {num("area", "Area (m²)", 0.1)}
              {num("bedrooms", "Bedrooms")}
              {num("bathrooms", "Bathrooms")}
              {num("price", "Price (EUR)", 500)}
              <Controller
                name="status"
                control={control}
                render={({ field }) => (
                  <TextField {...field} select label="Availability">
                    {APARTMENT_STATUSES.map((s) => (
                      <MenuItem key={s} value={s}>
                        {statusLabels[s]}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              />
            </Box>
            <Controller
              name="description"
              control={control}
              render={({ field }) => <TextField {...field} label="Description" multiline minRows={4} sx={{ mt: 2 }} error={!!errors.description} helperText={errors.description?.message} />}
            />
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <Typography variant="h5" sx={{ mb: 2 }}>
              Media
            </Typography>
            <Stack spacing={3}>
              <Box>
                <Typography variant="h6" sx={{ mb: 1 }}>
                  Floor plan
                </Typography>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "flex-start" } }}>
                  <Controller name="floorPlanUrl" control={control} render={({ field }) => <TextField {...field} value={field.value ?? ""} label="Floor plan URL" size="small" error={!!errors.floorPlanUrl} helperText={errors.floorPlanUrl?.message} />} />
                  <UploadButton label="Upload image" accept="image/png,image/jpeg,image/webp,image/svg+xml" busy={uploading === "floorPlan"} onFiles={(f) => upload("floorPlan", f)} />
                </Stack>
                {floorPlan ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={floorPlan} alt="Floor plan preview" style={{ marginTop: 12, maxHeight: 220, maxWidth: "100%", border: "1px solid #ddd", borderRadius: 4, background: "#fff" }} />
                ) : null}
              </Box>

              <Box>
                <Typography variant="h6" sx={{ mb: 1 }}>
                  Interior 3D model (GLB)
                </Typography>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "flex-start" } }}>
                  <Controller
                    name="interiorModelUrl"
                    control={control}
                    render={({ field }) => <TextField {...field} value={field.value ?? ""} label="Interior model URL" size="small" error={!!errors.interiorModelUrl} helperText={errors.interiorModelUrl?.message ?? "Leave empty if no interior model exists"} />}
                  />
                  <UploadButton label="Upload .glb" accept=".glb,model/gltf-binary" busy={uploading === "model"} onFiles={(f) => upload("model", f)} />
                </Stack>
              </Box>

              <Box>
                <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 1 }}>
                  <Typography variant="h6">Gallery ({gallery.length})</Typography>
                  <UploadButton label="Add images" accept="image/png,image/jpeg,image/webp" multiple busy={uploading === "gallery"} onFiles={(f) => upload("gallery", f)} />
                </Stack>
                {gallery.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    No images yet.
                  </Typography>
                ) : (
                  <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 1.5 }}>
                    {gallery.map((url, i) => (
                      <Box key={url} sx={{ position: "relative", aspectRatio: "4/3", borderRadius: 1, backgroundImage: `url("${url}")`, backgroundSize: "cover", backgroundPosition: "center", border: "1px solid", borderColor: "divider" }}>
                        <IconButton
                          size="small"
                          onClick={() => setValue("galleryUrls", gallery.filter((_, j) => j !== i), { shouldDirty: true })}
                          sx={{ position: "absolute", top: 4, right: 4, bgcolor: "rgba(255,255,255,0.9)" }}
                          aria-label={`Remove image ${i + 1}`}
                        >
                          <CloseIcon fontSize="small" />
                        </IconButton>
                      </Box>
                    ))}
                  </Box>
                )}
              </Box>
            </Stack>
          </CardContent>
        </Card>

        {error && <Alert severity="error">{error}</Alert>}
        <Stack direction="row" spacing={1.5} sx={{ justifyContent: "flex-end" }}>
          <Button component={Link} href="/admin/apartments">
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={isSubmitting || !!uploading} startIcon={isSubmitting ? <CircularProgress size={16} color="inherit" /> : null}>
            {mode === "create" ? "Create apartment" : "Save changes"}
          </Button>
        </Stack>
      </Stack>
    </Box>
  );
}

export function UploadButton({ label, accept, multiple, busy, onFiles }: { label: string; accept: string; multiple?: boolean; busy: boolean; onFiles: (files: FileList | null) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button variant="outlined" onClick={() => ref.current?.click()} disabled={busy} startIcon={busy ? <CircularProgress size={16} /> : <UploadIcon />} sx={{ whiteSpace: "nowrap", flexShrink: 0 }}>
        {busy ? "Uploading…" : label}
      </Button>
      <input
        ref={ref}
        type="file"
        hidden
        accept={accept}
        multiple={multiple}
        onChange={(e) => {
          onFiles(e.target.files);
          e.target.value = "";
        }}
      />
    </>
  );
}
