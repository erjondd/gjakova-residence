import { Alert, Box, Container } from "@mui/material";
import type { Metadata } from "next";
import ApartmentsBrowser from "@/components/apartments/ApartmentsBrowser";
import SectionHeading from "@/components/ui/SectionHeading";
import { getT } from "@/i18n/server";
import { getApartments } from "@/lib/data/apartments";
import { siteConfig } from "@/config/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Apartments",
  description: `Browse all apartments and penthouses at ${siteConfig.name} with live availability.`,
};

export default async function ApartmentsPage() {
  const { data: apartments, error, source } = await getApartments();
  const { t } = await getT();
  return (
    <Box sx={{ pt: { xs: 14, md: 18 }, pb: { xs: 10, md: 14 } }}>
      <Container maxWidth="lg">
        <SectionHeading overline={t("apts.overline")} title={t("apts.title")}>
          {t("apts.text")}
        </SectionHeading>
        {error && (
          <Alert severity="warning" sx={{ mb: 3 }}>
            {error}
          </Alert>
        )}
        {source === "sample" && (
          <Alert severity="info" sx={{ mb: 3 }}>
            {t("apts.sample")}
          </Alert>
        )}
        <ApartmentsBrowser apartments={apartments} />
      </Container>
    </Box>
  );
}
