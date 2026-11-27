"use client";

import { Box, Button, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { useMemo, useState } from "react";
import { useT } from "@/i18n/I18nProvider";
import type { Apartment, ApartmentStatus } from "@/types";
import ApartmentCard from "./ApartmentCard";

type Sort = "floor" | "price-asc" | "price-desc" | "area-desc";

export default function ApartmentsBrowser({ apartments }: { apartments: Apartment[] }) {
  const [status, setStatus] = useState<ApartmentStatus | "all">("all");
  const [bedrooms, setBedrooms] = useState<number | "all">("all");
  const [floor, setFloor] = useState<number | "all">("all");
  const [sort, setSort] = useState<Sort>("floor");
  const { t, floor: floorText, status: statusText } = useT();

  const floors = useMemo(() => [...new Set(apartments.map((a) => a.floor))].sort((a, b) => a - b), [apartments]);
  const bedroomOptions = useMemo(() => [...new Set(apartments.map((a) => a.bedrooms))].sort((a, b) => a - b), [apartments]);

  const list = useMemo(() => {
    const filtered = apartments.filter(
      (a) => (status === "all" || a.status === status) && (bedrooms === "all" || a.bedrooms === bedrooms) && (floor === "all" || a.floor === floor),
    );
    const sorters: Record<Sort, (a: Apartment, b: Apartment) => number> = {
      floor: (a, b) => a.floor - b.floor || a.apartmentNumber.localeCompare(b.apartmentNumber),
      "price-asc": (a, b) => a.price - b.price,
      "price-desc": (a, b) => b.price - a.price,
      "area-desc": (a, b) => b.area - a.area,
    };
    return [...filtered].sort(sorters[sort]);
  }, [apartments, status, bedrooms, floor, sort]);

  const reset = () => {
    setStatus("all");
    setBedrooms("all");
    setFloor("all");
    setSort("floor");
  };

  return (
    <Box>
      <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ mb: 4, alignItems: { md: "center" }, justifyContent: "space-between" }}>
        <ToggleButtonGroup exclusive size="small" value={status} onChange={(_, v) => v && setStatus(v)} aria-label={t("fav.row.status")}>
          <ToggleButton value="all">{t("apts.all")}</ToggleButton>
          {(["available", "reserved", "sold"] as const).map((s) => (
            <ToggleButton key={s} value={s}>
              {statusText(s)}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        <Stack direction="row" spacing={1.5} sx={{ flexWrap: "wrap", rowGap: 1.5 }}>
          <TextField select fullWidth={false} size="small" label={t("apts.floor")} value={floor} onChange={(e) => setFloor(e.target.value === "all" ? "all" : Number(e.target.value))} sx={{ minWidth: 120 }}>
            <MenuItem value="all">{t("apts.allFloors")}</MenuItem>
            {floors.map((f) => (
              <MenuItem key={f} value={f}>
                {floorText(f)}
              </MenuItem>
            ))}
          </TextField>
          <TextField select fullWidth={false} size="small" label={t("apts.bedrooms")} value={bedrooms} onChange={(e) => setBedrooms(e.target.value === "all" ? "all" : Number(e.target.value))} sx={{ minWidth: 120 }}>
            <MenuItem value="all">{t("apts.any")}</MenuItem>
            {bedroomOptions.map((b) => (
              <MenuItem key={b} value={b}>
                {b}
              </MenuItem>
            ))}
          </TextField>
          <TextField select fullWidth={false} size="small" label={t("apts.sort")} value={sort} onChange={(e) => setSort(e.target.value as Sort)} sx={{ minWidth: 170 }}>
            <MenuItem value="floor">{t("apts.sortFloor")}</MenuItem>
            <MenuItem value="price-asc">{t("apts.sortPriceAsc")}</MenuItem>
            <MenuItem value="price-desc">{t("apts.sortPriceDesc")}</MenuItem>
            <MenuItem value="area-desc">{t("apts.sortArea")}</MenuItem>
          </TextField>
        </Stack>
      </Stack>

      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {t("apts.showing", { n: list.length, t: apartments.length })}
      </Typography>

      {list.length ? (
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(3, 1fr)" }, gap: 3 }}>
          {list.map((a) => (
            <ApartmentCard key={a.id} apartment={a} />
          ))}
        </Box>
      ) : (
        <Stack sx={{ py: 8, alignItems: "center" }} spacing={2}>
          <Typography color="text.secondary">{t("apts.none")}</Typography>
          <Button variant="outlined" onClick={reset}>
            {t("apts.clear")}
          </Button>
        </Stack>
      )}
    </Box>
  );
}
