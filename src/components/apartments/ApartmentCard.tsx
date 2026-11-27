"use client";

import ArrowOutwardIcon from "@mui/icons-material/ArrowOutward";
import FavoriteIcon from "@mui/icons-material/Favorite";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import { Box, Card, CardActionArea, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import Link from "next/link";
import { formatArea, formatPrice } from "@/config/site";
import type { Apartment } from "@/types";
import StatusChip from "./StatusChip";
import { useFavourites } from "@/hooks/useFavourites";
import { useT } from "@/i18n/I18nProvider";

export default function ApartmentCard({ apartment, dark = false }: { apartment: Apartment; dark?: boolean }) {
  const a = apartment;
  const { t, floor } = useT();
  const fav = useFavourites();
  const saved = fav.has(a.id);
  const image = a.galleryUrls[0] ?? a.floorPlanUrl;
  return (
    <Card
      sx={{
        height: "100%",
        bgcolor: dark ? "rgba(255,255,255,0.03)" : "background.paper",
        color: dark ? "#fff" : "inherit",
        borderColor: dark ? "rgba(255,255,255,0.08)" : undefined,
        transition: "transform .35s ease, box-shadow .35s ease",
        "&:hover": { transform: "translateY(-4px)", boxShadow: "0 18px 40px rgba(0,0,0,0.12)" },
      }}
    >
      <CardActionArea component={Link} href={`/apartments/${a.id}`} sx={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "stretch" }}>
        <Box
          sx={{
            position: "relative",
            aspectRatio: "16 / 10",
            bgcolor: dark ? "#232326" : "#efebe5",
            backgroundImage: image ? `url("${image}")` : undefined,
            backgroundSize: image === a.floorPlanUrl ? "contain" : "cover",
            backgroundRepeat: "no-repeat",
            backgroundPosition: "center",
            overflow: "hidden",
          }}
        >
          {!image && (
            <Stack sx={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center" }}>
              <Typography sx={{ fontFamily: "var(--font-display)", fontSize: 64, lineHeight: 1, color: dark ? "rgba(255,255,255,0.85)" : "#1c1c1e" }}>{a.apartmentNumber}</Typography>
              <Typography variant="overline" sx={{ color: "secondary.main" }}>
                {floor(a.floor)}
              </Typography>
            </Stack>
          )}
          <Box sx={{ position: "absolute", top: 12, left: 12 }}>
            <StatusChip status={a.status} sx={{ bgcolor: "rgba(255,255,255,0.92)" }} />
          </Box>
          <Tooltip title={saved ? t("apt.saved") : t("apt.save")}>
            <IconButton
              component="span"
              role="button"
              aria-pressed={saved}
              aria-label={saved ? t("apt.saved") : t("apt.save")}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                fav.toggle(a.id);
              }}
              onMouseDown={(e) => e.stopPropagation()}
              sx={{ position: "absolute", top: 8, right: 8, bgcolor: "rgba(255,255,255,0.92)", color: saved ? "#c0392b" : "#1c1c1e", "&:hover": { bgcolor: "#fff" } }}
              size="small"
            >
              {saved ? <FavoriteIcon fontSize="small" /> : <FavoriteBorderIcon fontSize="small" />}
            </IconButton>
          </Tooltip>
        </Box>
        <Box sx={{ p: 2.5, flex: 1, display: "flex", flexDirection: "column" }}>
          <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "baseline" }}>
            <Typography variant="h5">{a.name}</Typography>
            <Typography sx={{ fontSize: 13, opacity: 0.6 }}>{t("apts.no")} {a.apartmentNumber}</Typography>
          </Stack>
          <Typography sx={{ fontSize: 14, opacity: 0.7, mt: 0.5 }}>
            {formatArea(a.area)} · {a.bedrooms} {a.bedrooms === 1 ? t("unit.bedroom") : t("unit.bedrooms")} · {a.bathrooms} {a.bathrooms === 1 ? t("unit.bath") : t("unit.baths")}
          </Typography>
          <Box sx={{ flex: 1 }} />
          <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mt: 2 }}>
            <Typography sx={{ fontWeight: 700, fontSize: 18 }}>{a.status === "sold" ? t("status.sold") : formatPrice(a.price)}</Typography>
            <ArrowOutwardIcon fontSize="small" sx={{ color: "secondary.main" }} />
          </Stack>
        </Box>
      </CardActionArea>
    </Card>
  );
}
