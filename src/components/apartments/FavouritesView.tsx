"use client";

import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlineOutlined";
import { Box, Button, Checkbox, Chip, IconButton, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tooltip, Typography } from "@mui/material";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { formatArea, formatPrice } from "@/config/site";
import { useFavourites } from "@/hooks/useFavourites";
import type { DictKey } from "@/i18n/dictionaries";
import { useT } from "@/i18n/I18nProvider";
import type { Apartment } from "@/types";
import ApartmentCard from "./ApartmentCard";
import StatusChip from "./StatusChip";

const MAX_COMPARE = 4;

/** Saved apartments (this device) and a side-by-side comparison of up to four of them. */
export default function FavouritesView({ apartments }: { apartments: Apartment[] }) {
  const { t, floor } = useT();
  const fav = useFavourites();
  const saved = useMemo(() => fav.ids.map((id) => apartments.find((a) => a.id === id)).filter((a): a is Apartment => !!a), [fav.ids, apartments]);
  const [picked, setPicked] = useState<string[]>([]);

  // Default: compare the first saved apartments; drop ones that were un-saved.
  useEffect(() => {
    setPicked((p) => {
      const still = p.filter((id) => fav.ids.includes(id));
      return still.length ? still : saved.slice(0, MAX_COMPARE).map((a) => a.id);
    });
  }, [fav.ids, saved]);

  const compared = saved.filter((a) => picked.includes(a.id));
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= MAX_COMPARE ? p : [...p, id]));

  if (!saved.length) {
    return (
      <Box sx={{ border: "1px dashed", borderColor: "divider", borderRadius: 1.5, p: 5, textAlign: "center", bgcolor: "background.paper" }}>
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          {t("fav.empty")}
        </Typography>
        <Button component={Link} href="/apartments" variant="contained">
          {t("apt.browse")}
        </Button>
      </Box>
    );
  }

  const ppm = (a: Apartment) => a.price / a.area;
  const forSale = compared.filter((a) => a.status !== "sold");
  const bestPpm = forSale.length ? Math.min(...forSale.map(ppm)) : null;
  const bestArea = compared.length ? Math.max(...compared.map((a) => a.area)) : null;

  const rows: { key: DictKey; render: (a: Apartment) => React.ReactNode }[] = [
    { key: "fav.row.status", render: (a) => <StatusChip status={a.status} /> },
    { key: "fav.row.price", render: (a) => (a.status === "sold" ? t("status.sold") : <b>{formatPrice(a.price)}</b>) },
    {
      key: "fav.row.pricePerM2",
      render: (a) =>
        a.status === "sold" ? (
          "—"
        ) : (
          <>
            {formatPrice(Math.round(ppm(a)))}
            {bestPpm != null && compared.length > 1 && ppm(a) === bestPpm && <Chip size="small" color="success" label={t("fav.best")} sx={{ ml: 1 }} />}
          </>
        ),
    },
    {
      key: "fav.row.area",
      render: (a) => (
        <>
          {formatArea(a.area)}
          {bestArea != null && compared.length > 1 && a.area === bestArea && <Chip size="small" color="success" label={t("fav.best")} sx={{ ml: 1 }} />}
        </>
      ),
    },
    { key: "fav.row.floor", render: (a) => floor(a.floor) },
    { key: "fav.row.bedrooms", render: (a) => a.bedrooms },
    { key: "fav.row.bathrooms", render: (a) => a.bathrooms },
  ];

  return (
    <Box>
      <Stack direction="row" sx={{ justifyContent: "flex-end", mb: 2 }}>
        <Button color="inherit" onClick={fav.clear} startIcon={<DeleteOutlineIcon />}>
          {t("fav.clear")}
        </Button>
      </Stack>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(3, 1fr)" }, gap: 3 }}>
        {saved.map((a) => (
          <Box key={a.id}>
            <ApartmentCard apartment={a} />
            <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", mt: 1 }}>
              <Box component="label" sx={{ display: "flex", alignItems: "center", cursor: "pointer", fontSize: 14 }}>
                <Checkbox checked={picked.includes(a.id)} onChange={() => toggle(a.id)} disabled={!picked.includes(a.id) && picked.length >= MAX_COMPARE} color="secondary" />
                {t("apt.compare")}
              </Box>
              <Tooltip title={t("fav.remove")}>
                <IconButton onClick={() => fav.remove(a.id)} aria-label={`${t("fav.remove")} ${a.apartmentNumber}`}>
                  <DeleteOutlineIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Stack>
          </Box>
        ))}
      </Box>

      <Typography variant="h3" sx={{ mt: 8, mb: 3, fontSize: { xs: 32, md: 44 } }}>
        {t("fav.compareTitle")}
      </Typography>
      {compared.length < 2 ? (
        <Typography color="text.secondary">{t("fav.pick")}</Typography>
      ) : (
        <TableContainer sx={{ bgcolor: "background.paper", border: "1px solid", borderColor: "divider", borderRadius: 1.5 }}>
          <Table sx={{ minWidth: 560 }}>
            <TableHead>
              <TableRow>
                <TableCell />
                {compared.map((a) => (
                  <TableCell key={a.id}>
                    <Typography component={Link} href={`/apartments/${a.id}`} sx={{ fontFamily: "var(--font-display)", fontSize: 28, color: "text.primary", textDecoration: "none" }}>
                      {a.apartmentNumber}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {a.name}
                    </Typography>
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.key}>
                  <TableCell sx={{ color: "text.secondary", whiteSpace: "nowrap" }}>{t(r.key)}</TableCell>
                  {compared.map((a) => (
                    <TableCell key={a.id}>{r.render(a)}</TableCell>
                  ))}
                </TableRow>
              ))}
              <TableRow>
                <TableCell />
                {compared.map((a) => (
                  <TableCell key={a.id}>
                    <Stack direction="row" spacing={1}>
                      <Button component={Link} href={`/building?apt=${a.id}`} size="small" variant="outlined">
                        3D
                      </Button>
                      <Button component={Link} href={`/apartments/${a.id}`} size="small">
                        {t("ex.details")}
                      </Button>
                    </Stack>
                  </TableCell>
                ))}
              </TableRow>
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}
