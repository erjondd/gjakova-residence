"use client";

import { Box, Chip, type ChipProps } from "@mui/material";
import { statusColors } from "@/config/building";
import { useT } from "@/i18n/I18nProvider";
import type { ApartmentStatus } from "@/types";

export default function StatusChip({ status, size = "small", ...rest }: { status: ApartmentStatus } & Omit<ChipProps, "label" | "color">) {
  const color = statusColors[status];
  const { status: statusText } = useT();
  return (
    <Chip
      size={size}
      label={statusText(status)}
      icon={<Box component="span" sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: color, ml: "10px !important" }} />}
      sx={{ bgcolor: `${color}1f`, color: status === "sold" ? "#5a5a5a" : color, border: `1px solid ${color}55`, ...rest.sx }}
      {...rest}
    />
  );
}

export function StatusDot({ status, size = 10 }: { status: ApartmentStatus; size?: number }) {
  return <Box component="span" sx={{ display: "inline-block", width: size, height: size, borderRadius: "50%", bgcolor: statusColors[status], flexShrink: 0 }} />;
}
