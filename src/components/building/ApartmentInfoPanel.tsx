"use client";

import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CloseIcon from "@mui/icons-material/Close";
import FavoriteIcon from "@mui/icons-material/Favorite";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import ViewInArIcon from "@mui/icons-material/ViewInAr";
import { Box, Button, Divider, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import Link from "next/link";
import StatusChip from "@/components/apartments/StatusChip";
import { useFavourites } from "@/hooks/useFavourites";
import { useT } from "@/i18n/I18nProvider";
import { formatArea, formatPrice } from "@/config/site";
import type { Apartment } from "@/types";

export default function ApartmentInfoPanel({ apartment, onClose, onInquire }: { apartment: Apartment; onClose: () => void; onInquire: () => void }) {
  const { t, floor } = useT();
  const fav = useFavourites();
  const saved = fav.has(apartment.id);
  const specs = [
    { label: t("ex.floor"), value: floor(apartment.floor) },
    { label: t("ex.area"), value: formatArea(apartment.area) },
    { label: t("ex.bedrooms"), value: String(apartment.bedrooms) },
    { label: t("ex.bathrooms"), value: String(apartment.bathrooms) },
  ];
  return (
    <Box className="fade-up">
      <Stack direction="row" sx={{ alignItems: "flex-start", justifyContent: "space-between" }}>
        <Box>
          <Typography variant="overline" sx={{ color: "secondary.light" }}>
            {apartment.name}
          </Typography>
          <Typography variant="h3" sx={{ fontSize: 40, lineHeight: 1 }}>
            {apartment.apartmentNumber}
          </Typography>
        </Box>
        <Stack direction="row">
          <Tooltip title={saved ? t("apt.saved") : t("apt.save")}>
            <IconButton onClick={() => fav.toggle(apartment.id)} size="small" sx={{ color: saved ? "#e57373" : "inherit", opacity: saved ? 1 : 0.8 }} aria-pressed={saved} aria-label={saved ? t("apt.saved") : t("apt.save")}>
              {saved ? <FavoriteIcon fontSize="small" /> : <FavoriteBorderIcon fontSize="small" />}
            </IconButton>
          </Tooltip>
          <IconButton onClick={onClose} size="small" sx={{ color: "inherit", opacity: 0.7 }} aria-label={t("ex.closeDetails")}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Stack>
      </Stack>
      <Box sx={{ mt: 1.5 }}>
        <StatusChip status={apartment.status} />
      </Box>
      <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.5, mt: 2.5 }}>
        {specs.map((s) => (
          <Box key={s.label}>
            <Typography sx={{ fontSize: 11, opacity: 0.6, letterSpacing: "0.08em", textTransform: "uppercase" }}>{s.label}</Typography>
            <Typography sx={{ fontSize: 17, fontWeight: 600 }}>{s.value}</Typography>
          </Box>
        ))}
      </Box>
      <Divider sx={{ my: 2, borderColor: "rgba(255,255,255,0.1)" }} />
      <Typography sx={{ fontSize: 11, opacity: 0.6, letterSpacing: "0.08em", textTransform: "uppercase" }}>{t("ex.price")}</Typography>
      <Typography sx={{ fontFamily: "var(--font-display)", fontSize: 32, color: "secondary.light", lineHeight: 1.2 }}>
        {apartment.status === "sold" ? t("status.sold") : formatPrice(apartment.price)}
      </Typography>
      <Stack spacing={1} sx={{ mt: 2.5 }}>
        {apartment.status !== "sold" && (
          <Button variant="contained" color="secondary" onClick={onInquire} fullWidth>
            {apartment.status === "reserved" ? t("ex.waitlist") : t("ex.inquire")}
          </Button>
        )}
        <Stack direction="row" spacing={1}>
          <Button component={Link} href={`/apartments/${apartment.id}#interior`} variant="outlined" color="inherit" startIcon={<ViewInArIcon />} sx={{ flex: 1, borderColor: "rgba(255,255,255,0.25)" }}>
            {t("ex.interior")}
          </Button>
          <Button component={Link} href={`/apartments/${apartment.id}`} variant="outlined" color="inherit" endIcon={<ArrowForwardIcon />} sx={{ flex: 1, borderColor: "rgba(255,255,255,0.25)" }}>
            {t("ex.details")}
          </Button>
        </Stack>
      </Stack>
    </Box>
  );
}
