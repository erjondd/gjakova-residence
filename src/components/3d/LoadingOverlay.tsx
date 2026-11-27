"use client";

import { Box, LinearProgress, Typography } from "@mui/material";

export default function LoadingOverlay({ visible, progress, dark = false, label = "Loading 3D model" }: { visible: boolean; progress?: number; dark?: boolean; label?: string }) {
  return (
    <Box
      aria-live="polite"
      aria-busy={visible}
      sx={{
        position: "absolute",
        inset: 0,
        display: "grid",
        placeItems: "center",
        pointerEvents: visible ? "auto" : "none",
        opacity: visible ? 1 : 0,
        transition: "opacity .6s ease",
        bgcolor: dark ? "#151516" : "#e9e6e1",
        zIndex: 4,
      }}
    >
      <Box sx={{ width: 220, textAlign: "center", color: dark ? "rgba(255,255,255,0.8)" : "text.secondary" }}>
        <Typography variant="overline" sx={{ display: "block", mb: 1.5, color: "secondary.main" }}>
          {label}
        </Typography>
        <LinearProgress
          variant={progress != null && progress > 0 ? "determinate" : "indeterminate"}
          value={progress ?? 0}
          color="secondary"
          sx={{ height: 2, bgcolor: dark ? "rgba(255,255,255,0.08)" : "rgba(28,28,30,0.08)" }}
        />
        {progress != null && progress > 0 && (
          <Typography variant="caption" sx={{ display: "block", mt: 1 }}>
            {Math.round(progress)}%
          </Typography>
        )}
      </Box>
    </Box>
  );
}
