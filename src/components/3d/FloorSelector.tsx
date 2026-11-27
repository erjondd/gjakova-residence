"use client";

import { Box, ButtonBase, Stack, Typography } from "@mui/material";
import { useEffect, useRef } from "react";
import { statusColors } from "@/config/building";
import { useT } from "@/i18n/I18nProvider";
import type { Apartment, FloorDefinition } from "@/types";

interface Props {
  floors: FloorDefinition[];
  apartments: Apartment[];
  selectedFloor: number | null;
  onSelectFloor: (level: number | null) => void;
  orientation?: "vertical" | "horizontal";
}

/** Floor list (top floor first) with per-status availability indicators. */
export default function FloorSelector({ floors, apartments, selectedFloor, onSelectFloor, orientation = "vertical" }: Props) {
  const { t, floor } = useT();
  const sorted = [...floors].sort((a, b) => b.level - a.level);
  const vertical = orientation === "vertical";
  const counts = (level: number) => {
    const list = apartments.filter((a) => a.floor === level);
    return {
      total: list.length,
      available: list.filter((a) => a.status === "available").length,
      reserved: list.filter((a) => a.status === "reserved").length,
      sold: list.filter((a) => a.status === "sold").length,
    };
  };

  const items = vertical ? sorted : [...sorted].reverse();

  return (
    <Box role="listbox" aria-label={t("ex.selectFloor")}>
      <Stack direction={vertical ? "column" : "row"} spacing={vertical ? 0.5 : 1} sx={{ overflowX: vertical ? "visible" : "auto", pb: vertical ? 0 : 0.5, scrollbarWidth: "none" }}>
        <FloorButton label={t("ex.allFloors")} sub={t("ex.overview")} selected={selectedFloor == null} onClick={() => onSelectFloor(null)} vertical={vertical} />
        {items.map((f) => {
          const c = counts(f.level);
          return (
            <FloorButton
              key={f.level}
              label={floor(f.level)}
              short={f.label.toLowerCase().includes("penthouse") ? "PH" : f.level === 0 ? "G" : String(f.level).padStart(2, "0")}
              sub={c.total ? t("ex.availableOf", { a: c.available, t: c.total }) : t("ex.noUnits")}
              selected={selectedFloor === f.level}
              onClick={() => onSelectFloor(f.level)}
              vertical={vertical}
              counts={c}
            />
          );
        })}
      </Stack>
    </Box>
  );
}

function FloorButton({
  label,
  short,
  sub,
  selected,
  onClick,
  vertical,
  counts,
}: {
  label: string;
  short?: string;
  sub: string;
  selected: boolean;
  onClick: () => void;
  vertical: boolean;
  counts?: { total: number; available: number; reserved: number; sold: number };
}) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Keep the selected floor visible in the horizontal (mobile) list.
    if (selected && !vertical) ref.current?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [selected, vertical]);
  return (
    <ButtonBase
      ref={ref}
      role="option"
      aria-selected={selected}
      onClick={onClick}
      sx={{
        justifyContent: "flex-start",
        textAlign: "left",
        px: 1.5,
        py: vertical ? 1 : 0.9,
        gap: 1.5,
        flexShrink: 0,
        borderRadius: 1,
        border: "1px solid",
        borderColor: selected ? "secondary.main" : "transparent",
        bgcolor: selected ? "rgba(168,131,90,0.16)" : "transparent",
        color: "inherit",
        transition: "all .25s ease",
        "&:hover": { bgcolor: selected ? "rgba(168,131,90,0.2)" : "rgba(255,255,255,0.06)" },
        minWidth: vertical ? 0 : 140,
      }}
    >
      <Typography sx={{ fontFamily: "var(--font-display)", fontSize: 26, lineHeight: 1, width: 34, color: selected ? "secondary.light" : "inherit", opacity: short ? 1 : 0.6 }}>
        {short ?? "—"}
      </Typography>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: 13, fontWeight: 600, lineHeight: 1.3 }} noWrap>
          {label}
        </Typography>
        <Typography sx={{ fontSize: 11, opacity: 0.65 }} noWrap>
          {sub}
        </Typography>
        {counts && counts.total > 0 && (
          <Stack direction="row" spacing={0.4} sx={{ mt: 0.6 }} aria-hidden>
            {(["available", "reserved", "sold"] as const).flatMap((s) =>
              Array.from({ length: counts[s] }, (_, i) => <Box key={`${s}${i}`} sx={{ width: 10, height: 3, borderRadius: 1, bgcolor: statusColors[s] }} />),
            )}
          </Stack>
        )}
      </Box>
    </ButtonBase>
  );
}
