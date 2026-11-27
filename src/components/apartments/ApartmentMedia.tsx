"use client";

import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import CloseIcon from "@mui/icons-material/Close";
import { Box, Dialog, IconButton, Stack, Typography } from "@mui/material";
import { useState } from "react";
import { useT } from "@/i18n/I18nProvider";

export function FloorPlan({ url, label }: { url: string | null; label: string }) {
  const [open, setOpen] = useState(false);
  const { t } = useT();
  if (!url) {
    return (
      <Box sx={{ border: "1px dashed", borderColor: "divider", borderRadius: 1.5, p: 5, textAlign: "center", bgcolor: "background.paper" }}>
        <Typography variant="h6">{t("apt.planSoon")}</Typography>
        <Typography variant="body2" color="text.secondary">
          {t("apt.planSoonText")}
        </Typography>
      </Box>
    );
  }
  return (
    <>
      <Box
        component="button"
        type="button"
        onClick={() => setOpen(true)}
        sx={{ display: "block", width: "100%", p: 0, border: "1px solid", borderColor: "divider", borderRadius: 1.5, bgcolor: "#fff", cursor: "zoom-in", overflow: "hidden" }}
        aria-label={`Enlarge floor plan of ${label}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={`Floor plan of ${label}`} style={{ width: "100%", height: "auto", display: "block", maxHeight: 620, objectFit: "contain" }} />
      </Box>
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="lg" fullWidth>
        <IconButton onClick={() => setOpen(false)} sx={{ position: "absolute", right: 8, top: 8, bgcolor: "rgba(255,255,255,0.9)" }} aria-label="Close">
          <CloseIcon />
        </IconButton>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={`Floor plan of ${label}`} style={{ width: "100%", height: "auto", display: "block" }} />
      </Dialog>
    </>
  );
}

export function Gallery({ urls, label }: { urls: string[]; label: string }) {
  const [index, setIndex] = useState<number | null>(null);
  const { t } = useT();
  if (!urls.length) {
    return (
      <Box sx={{ border: "1px dashed", borderColor: "divider", borderRadius: 1.5, p: 5, textAlign: "center", bgcolor: "background.paper" }}>
        <Typography variant="h6">{t("apt.gallerySoon")}</Typography>
        <Typography variant="body2" color="text.secondary">
          {t("apt.gallerySoonText")}
        </Typography>
      </Box>
    );
  }
  const go = (d: number) => setIndex((i) => (i == null ? 0 : (i + d + urls.length) % urls.length));
  return (
    <>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(3, 1fr)" }, gap: 1.5 }}>
        {urls.map((u, i) => (
          <Box
            key={u}
            component="button"
            type="button"
            onClick={() => setIndex(i)}
            aria-label={`Open image ${i + 1} of ${label}`}
            sx={{
              p: 0,
              border: 0,
              cursor: "zoom-in",
              aspectRatio: "4 / 3",
              borderRadius: 1,
              backgroundImage: `url("${u}")`,
              backgroundSize: "cover",
              backgroundPosition: "center",
              gridColumn: i === 0 ? { md: "span 2" } : undefined,
              gridRow: i === 0 ? { md: "span 2" } : undefined,
              transition: "filter .3s",
              "&:hover": { filter: "brightness(1.06)" },
            }}
          />
        ))}
      </Box>
      <Dialog open={index != null} onClose={() => setIndex(null)} maxWidth="lg" fullWidth onKeyDown={(e) => (e.key === "ArrowRight" ? go(1) : e.key === "ArrowLeft" ? go(-1) : undefined)}>
        {index != null && (
          <Box sx={{ position: "relative", bgcolor: "#111" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={urls[index]} alt={`${label} — image ${index + 1}`} style={{ width: "100%", maxHeight: "85vh", objectFit: "contain", display: "block" }} />
            <Stack direction="row" sx={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "space-between", px: 1, pointerEvents: "none" }}>
              <IconButton onClick={() => go(-1)} sx={{ pointerEvents: "auto", bgcolor: "rgba(255,255,255,0.85)" }} aria-label="Previous image">
                <ChevronLeftIcon />
              </IconButton>
              <IconButton onClick={() => go(1)} sx={{ pointerEvents: "auto", bgcolor: "rgba(255,255,255,0.85)" }} aria-label="Next image">
                <ChevronRightIcon />
              </IconButton>
            </Stack>
            <IconButton onClick={() => setIndex(null)} sx={{ position: "absolute", right: 8, top: 8, bgcolor: "rgba(255,255,255,0.85)" }} aria-label="Close">
              <CloseIcon />
            </IconButton>
          </Box>
        )}
      </Dialog>
    </>
  );
}
