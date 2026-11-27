import { Box, Container } from "@mui/material";
import type { Metadata } from "next";
import FavouritesView from "@/components/apartments/FavouritesView";
import SectionHeading from "@/components/ui/SectionHeading";
import { getT } from "@/i18n/server";
import { getApartments } from "@/lib/data/apartments";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Saved apartments",
  robots: { index: false },
};

export default async function FavouritesPage() {
  const [{ data: apartments }, { t }] = await Promise.all([getApartments(), getT()]);
  return (
    <Box sx={{ pt: { xs: 14, md: 18 }, pb: { xs: 10, md: 14 } }}>
      <Container maxWidth="lg">
        <SectionHeading overline={t("nav.favourites")} title={t("fav.title")}>
          {t("fav.text")}
        </SectionHeading>
        <FavouritesView apartments={apartments} />
      </Container>
    </Box>
  );
}
