import LinkButton from "@/components/ui/LinkButton";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { Box, Button, Container, Divider, Stack, Typography } from "@mui/material";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ApartmentViewer from "@/components/3d/ApartmentViewer";
import ApartmentCard from "@/components/apartments/ApartmentCard";
import { FloorPlan, Gallery } from "@/components/apartments/ApartmentMedia";
import StatusChip from "@/components/apartments/StatusChip";
import InquiryForm from "@/components/inquiry/InquiryForm";
import SectionHeading from "@/components/ui/SectionHeading";
import { floorName } from "@/i18n/floor";
import { getT } from "@/i18n/server";
import { formatArea, formatPrice, siteConfig } from "@/config/site";
import { getApartment, getApartments } from "@/lib/data/apartments";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const apt = await getApartment(id);
  if (!apt) return { title: "Apartment not found" };
  return {
    title: `${apt.name} ${apt.apartmentNumber}`,
    description: `${apt.name} on floor ${apt.floor}: ${apt.area} m², ${apt.bedrooms} bedrooms, ${apt.bathrooms} bathrooms at ${siteConfig.name}.`,
  };
}

export default async function ApartmentPage({ params }: Params) {
  const { id } = await params;
  const [apartment, { data: all }] = await Promise.all([getApartment(id), getApartments()]);
  if (!apartment) notFound();
  const { t } = await getT();
  const floorLabel = (l: number) => floorName(t, l);

  const similar = all.filter((a) => a.id !== apartment.id && a.unitType === apartment.unitType && a.status !== "sold").slice(0, 3);
  const specs = [
    { label: t("apt.number"), value: apartment.apartmentNumber },
    { label: t("ex.floor"), value: floorLabel(apartment.floor) },
    { label: t("apt.total"), value: formatArea(apartment.area) },
    { label: t("ex.bedrooms"), value: String(apartment.bedrooms) },
    { label: t("ex.bathrooms"), value: String(apartment.bathrooms) },
  ];

  return (
    <Box sx={{ pt: { xs: 12, md: 15 }, pb: { xs: 10, md: 14 } }}>
      <Container maxWidth="lg">
        <LinkButton href="/apartments" startIcon={<ArrowBackIcon />} color="inherit" sx={{ mb: 3, opacity: 0.75 }}>
          {t("apt.all")}
        </LinkButton>

        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1.6fr 1fr" }, gap: { xs: 4, md: 8 }, alignItems: "start" }}>
          <Box>
            <Typography variant="overline" color="secondary">
              {apartment.name} · {floorLabel(apartment.floor)}
            </Typography>
            <Typography variant="h1" sx={{ fontSize: { xs: 56, md: 88 } }}>
              {apartment.apartmentNumber}
            </Typography>
            <Box sx={{ mt: 2 }}>
              <StatusChip status={apartment.status} size="medium" />
            </Box>
            <Typography sx={{ mt: 3, fontSize: 17, color: "text.secondary", maxWidth: 620, whiteSpace: "pre-line" }}>{apartment.description}</Typography>
          </Box>

          <Box sx={{ bgcolor: "background.paper", border: "1px solid", borderColor: "divider", borderRadius: 1.5, p: 3, position: { md: "sticky" }, top: { md: 100 } }}>
            <Typography variant="overline" color="text.secondary">
              {t("ex.price")}
            </Typography>
            <Typography sx={{ fontFamily: "var(--font-display)", fontSize: 44, lineHeight: 1.1 }}>{apartment.status === "sold" ? t("status.sold") : formatPrice(apartment.price)}</Typography>
            {apartment.status !== "sold" && (
              <Typography variant="caption" color="text.secondary">
                {formatPrice(Math.round(apartment.price / apartment.area))} {t("unit.perM2")}
              </Typography>
            )}
            <Divider sx={{ my: 2.5 }} />
            <Stack spacing={1.25}>
              {specs.map((s) => (
                <Stack key={s.label} direction="row" sx={{ justifyContent: "space-between" }}>
                  <Typography color="text.secondary">{s.label}</Typography>
                  <Typography sx={{ fontWeight: 600 }}>{s.value}</Typography>
                </Stack>
              ))}
            </Stack>
            <Stack spacing={1} sx={{ mt: 3 }}>
              {apartment.status !== "sold" ? (
                <Button href="#inquiry" variant="contained" color="secondary" size="large" fullWidth>
                  {apartment.status === "reserved" ? t("ex.waitlist") : t("ex.inquire")}
                </Button>
              ) : (
                <Button href="#similar" variant="contained" color="primary" size="large" fullWidth>
                  {t("apt.similarBtn")}
                </Button>
              )}
              <LinkButton href={`/building?apt=${apartment.id}`} variant="outlined" fullWidth>
                {t("apt.viewIn")}
              </LinkButton>
            </Stack>
          </Box>
        </Box>

        <Box id="interior" sx={{ mt: { xs: 8, md: 12 } }}>
          <SectionHeading overline={t("apt.interiorOver")} title={t("apt.interiorTitle")}>
            {t("apt.interiorText")}
          </SectionHeading>
          <ApartmentViewer
            apartment={apartment}
            apartments={all}
          />
        </Box>

        <Box id="floor-plan" sx={{ mt: { xs: 8, md: 12 } }}>
          <SectionHeading overline={t("apt.layout")} title={t("apt.floorPlan")} />
          <FloorPlan url={apartment.floorPlanUrl} label={`${apartment.name} ${apartment.apartmentNumber}`} />
        </Box>

        <Box id="gallery" sx={{ mt: { xs: 8, md: 12 } }}>
          <SectionHeading overline={t("apt.gallery")} title={t("apt.images")} />
          <Gallery urls={apartment.galleryUrls} label={`${apartment.name} ${apartment.apartmentNumber}`} />
        </Box>

        {apartment.status !== "sold" && (
          <Box id="inquiry" sx={{ mt: { xs: 8, md: 12 }, bgcolor: "background.paper", border: "1px solid", borderColor: "divider", borderRadius: 1.5, p: { xs: 3, md: 6 } }}>
            <SectionHeading overline={t("apt.inquiryOver")} title={t("apt.inquiryTitle", { n: apartment.apartmentNumber })}>
              {t("apt.inquiryText")}
            </SectionHeading>
            <InquiryForm apartments={all} defaultApartmentId={apartment.id} />
          </Box>
        )}

        {similar.length > 0 && (
          <Box id="similar" sx={{ mt: { xs: 8, md: 12 } }}>
            <SectionHeading overline={t("apt.similarOver")} title={t("apt.similarTitle")} />
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2,1fr)", md: "repeat(3,1fr)" }, gap: 3 }}>
              {similar.map((a) => (
                <ApartmentCard key={a.id} apartment={a} />
              ))}
            </Box>
          </Box>
        )}
      </Container>
    </Box>
  );
}
