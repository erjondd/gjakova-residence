import { Box, Typography } from "@mui/material";
import type { ReactNode } from "react";

export default function SectionHeading({ overline, title, children, align = "left", light = false }: { overline: string; title: ReactNode; children?: ReactNode; align?: "left" | "center"; light?: boolean }) {
  return (
    <Box sx={{ textAlign: align, maxWidth: align === "center" ? 720 : 640, mx: align === "center" ? "auto" : 0, mb: { xs: 4, md: 6 } }}>
      <Typography variant="overline" sx={{ color: "secondary.main", display: "flex", alignItems: "center", gap: 1.5, justifyContent: align === "center" ? "center" : "flex-start" }}>
        <Box component="span" sx={{ width: 28, height: "1px", bgcolor: "secondary.main" }} />
        {overline}
      </Typography>
      <Typography variant="h2" sx={{ fontSize: { xs: 38, md: 54 }, mt: 1, color: light ? "#fff" : "text.primary" }}>
        {title}
      </Typography>
      {children && (
        <Typography sx={{ mt: 2, fontSize: 17, color: light ? "rgba(255,255,255,0.7)" : "text.secondary" }} component="div">
          {children}
        </Typography>
      )}
    </Box>
  );
}
