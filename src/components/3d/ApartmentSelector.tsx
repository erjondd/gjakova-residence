"use client";

import { Box, ButtonBase, Stack, Typography } from "@mui/material";
import { statusColors } from "@/config/building";
import { useT } from "@/i18n/I18nProvider";
import { formatArea, formatPrice } from "@/config/site";
import type { Apartment } from "@/types";

/** List of apartments on the selected floor. */
export default function ApartmentSelector({
  apartments,
  selectedId,
  onSelect,
  dense = false,
}: {
  apartments: Apartment[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  dense?: boolean;
}) {
  const { t, status: statusText } = useT();
  if (!apartments.length) {
    return (
      <Typography variant="body2" sx={{ opacity: 0.7, py: 1 }}>
        {t("ex.noApartments")}
      </Typography>
    );
  }
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: dense ? "repeat(auto-fill, minmax(150px, 1fr))" : "1fr", gap: 0.75 }}>
      {apartments.map((a) => {
        const selected = a.id === selectedId;
        return (
          <ButtonBase
            key={a.id}
            onClick={() => onSelect(a.id)}
            aria-pressed={selected}
            sx={{
              display: "block",
              textAlign: "left",
              p: 1.25,
              borderRadius: 1,
              border: "1px solid",
              borderColor: selected ? "secondary.main" : "rgba(255,255,255,0.1)",
              bgcolor: selected ? "rgba(168,131,90,0.18)" : "rgba(255,255,255,0.03)",
              transition: "all .2s ease",
              "&:hover": { borderColor: "secondary.light" },
            }}
          >
            <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", gap: 1 }}>
              <Typography sx={{ fontWeight: 700, fontSize: 14 }}>{a.apartmentNumber}</Typography>
              <Stack direction="row" spacing={0.6} sx={{ alignItems: "center" }}>
                <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: statusColors[a.status] }} />
                <Typography sx={{ fontSize: 11, opacity: 0.75 }}>{statusText(a.status)}</Typography>
              </Stack>
            </Stack>
            <Typography sx={{ fontSize: 12, opacity: 0.7, mt: 0.25 }}>
              {formatArea(a.area)} · {a.bedrooms} {t("unit.bd")} · {a.bathrooms} {t("unit.ba")}
            </Typography>
            {a.status !== "sold" && <Typography sx={{ fontSize: 13, fontWeight: 600, mt: 0.5, color: "secondary.light" }}>{formatPrice(a.price)}</Typography>}
          </ButtonBase>
        );
      })}
    </Box>
  );
}
