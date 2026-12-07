import LinkButton from "@/components/ui/LinkButton";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { Alert, Box, Button, Container, Stack, Typography } from "@mui/material";
import ApartmentCard from "@/components/apartments/ApartmentCard";
import HomeExperience from "@/components/home/HomeExperience";
import InquiryForm from "@/components/inquiry/InquiryForm";
import SectionHeading from "@/components/ui/SectionHeading";
import { formatArea, siteConfig } from "@/config/site";
import { getT } from "@/i18n/server";
import { assistantEnabled } from "@/lib/assistant/ollama";
import { getApartments, getBuildingSettings } from "@/lib/data/apartments";
import type { Apartment } from "@/types";

export const dynamic = "force-dynamic";

function pickFeatured(apartments: Apartment[]) {
  // One available apartment per layout, largest layouts first, max 3.
  const byType = new Map<string, Apartment>();
  apartments
    .filter((a) => a.status === "available")
    .forEach((a) => {
      if (!byType.has(a.unitType)) byType.set(a.unitType, a);
    });
  return [...byType.values()].sort((a, b) => b.area - a.area).slice(0, 3);
}

export default async function HomePage() {
  const [{ data: apartments, error, source }, settings] = await Promise.all([getApartments(), getBuildingSettings()]);
  const { t } = await getT();
  const featured = pickFeatured(apartments);
  const areas = apartments.map((a) => a.area);
  const { lat, lng } = siteConfig.location;
  const d = 0.012;
  const mapSrc = `https://www.openstreetmap.org/export/embed.html?bbox=${lng - d * 1.6},${lat - d},${lng + d * 1.6},${lat + d}&layer=mapnik&marker=${lat},${lng}`;


  return (
    <>
      <HomeExperience apartments={apartments} settings={settings} dataError={error} assistantEnabled={assistantEnabled()} />

      {/* Content below the story covers the fixed 3D layer */}
      <Box sx={{ position: "relative", zIndex: 1, bgcolor: "background.default" }}>
      {source === "sample" && (
        <Container maxWidth="lg" sx={{ pt: 4 }}>
          <Alert severity="info">{t("home.sample")}</Alert>
        </Container>
      )}
      {/* Featured apartments */}
      <Box component="section" sx={{ py: { xs: 10, md: 16 } }}>
        <Container maxWidth="lg">
          <Stack direction={{ xs: "column", md: "row" }} sx={{ justifyContent: "space-between", alignItems: { md: "flex-end" } }}>
            <SectionHeading overline={t("home.featured")} title={t("home.featuredTitle")}>
              {t("home.featuredText")}
            </SectionHeading>
            <LinkButton href="/apartments" endIcon={<ArrowForwardIcon />} sx={{ mb: { xs: 4, md: 6 }, alignSelf: { xs: "flex-start", md: "auto" } }}>
              {t("home.allApartments")}
            </LinkButton>
          </Stack>
          {featured.length ? (
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", md: "repeat(3, 1fr)" }, gap: 3 }}>
              {featured.map((a) => (
                <ApartmentCard key={a.id} apartment={a} />
              ))}
            </Box>
          ) : (
            <Typography color="text.secondary">{t("home.noneAvailable")}</Typography>
          )}
          <Typography variant="body2" color="text.secondary" sx={{ mt: 3 }}>
            {t("home.layouts", { min: areas.length ? formatArea(Math.min(...areas)) : "—", max: areas.length ? formatArea(Math.max(...areas)) : "—" })}
          </Typography>
        </Container>
      </Box>

      {/* Location */}
      <Box id="location" component="section" sx={{ py: { xs: 10, md: 14 }, bgcolor: "background.paper", borderTop: "1px solid", borderBottom: "1px solid", borderColor: "divider" }}>
        <Container maxWidth="lg">
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1.4fr" }, gap: { xs: 4, md: 8 }, alignItems: "center" }}>
            <Box>
              <SectionHeading overline={t("home.location")} title={`${siteConfig.location.city}, ${siteConfig.location.country}`}>
                {t("home.locationText", { city: siteConfig.location.city })}{" "}
                {siteConfig.location.address ? t("home.address", { address: siteConfig.location.address }) : t("home.addressAsk")}
              </SectionHeading>
              <Button component="a" href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`} target="_blank" rel="noopener noreferrer" variant="outlined" endIcon={<ArrowForwardIcon />}>
                {t("home.openMap")}
              </Button>
            </Box>
            <Box sx={{ position: "relative", aspectRatio: { xs: "4 / 3", md: "16 / 10" }, borderRadius: 1.5, overflow: "hidden", border: "1px solid", borderColor: "divider", bgcolor: "#e9e6e1" }}>
              <iframe title={t("home.mapTitle", { city: siteConfig.location.city })} src={mapSrc} loading="lazy" style={{ border: 0, width: "100%", height: "100%", filter: "grayscale(0.85) contrast(1.05)" }} referrerPolicy="no-referrer" />
            </Box>
          </Box>
        </Container>
      </Box>

      {/* Contact */}
      <Box id="contact" component="section" sx={{ py: { xs: 10, md: 16 } }}>
        <Container maxWidth="md">
          <SectionHeading overline={t("home.contact")} title={t("home.contactTitle")} align="center">
            {t("home.contactText")}
          </SectionHeading>
          <Box sx={{ bgcolor: "background.paper", border: "1px solid", borderColor: "divider", borderRadius: 1.5, p: { xs: 3, md: 5 } }}>
            <InquiryForm apartments={apartments} />
          </Box>
        </Container>
      </Box>
      </Box>
    </>
  );
}
