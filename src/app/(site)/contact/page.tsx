import { Box, Container, Stack, Typography } from "@mui/material";
import type { Metadata } from "next";
import InquiryForm from "@/components/inquiry/InquiryForm";
import SectionHeading from "@/components/ui/SectionHeading";
import { siteConfig } from "@/config/site";
import { getT } from "@/i18n/server";
import { getApartments } from "@/lib/data/apartments";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contact",
  description: "Send a purchase inquiry or request a viewing at The Gjakova Residence.",
};

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ apartment?: string }> }) {
  const { apartment } = await searchParams;
  const { data: apartments } = await getApartments();
  const { contact, location } = siteConfig;
  const { t } = await getT();
  const details = [
    contact.email && { label: t("contact.email"), value: contact.email, href: `mailto:${contact.email}` },
    contact.phone && { label: t("contact.phone"), value: contact.phone, href: `tel:${contact.phone.replace(/\s/g, "")}` },
    { label: t("contact.location"), value: location.address || `${location.city}, ${location.country}` },
  ].filter(Boolean) as { label: string; value: string; href?: string }[];

  return (
    <Box sx={{ pt: { xs: 14, md: 18 }, pb: { xs: 10, md: 14 } }}>
      <Container maxWidth="lg">
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1.5fr" }, gap: { xs: 4, md: 10 } }}>
          <Box>
            <SectionHeading overline={t("contact.overline")} title={t("contact.title")}>
              {t("contact.text")}
            </SectionHeading>
            <Stack spacing={2.5}>
              {details.map((d) => (
                <Box key={d.label}>
                  <Typography variant="overline" color="text.secondary">
                    {d.label}
                  </Typography>
                  {d.href ? (
                    <Typography component="a" href={d.href} sx={{ display: "block", fontSize: 18, color: "text.primary" }}>
                      {d.value}
                    </Typography>
                  ) : (
                    <Typography sx={{ fontSize: 18 }}>{d.value}</Typography>
                  )}
                </Box>
              ))}
            </Stack>
          </Box>
          <Box sx={{ bgcolor: "background.paper", border: "1px solid", borderColor: "divider", borderRadius: 1.5, p: { xs: 3, md: 5 } }}>
            <InquiryForm apartments={apartments} defaultApartmentId={apartments.some((a) => a.id === apartment) ? apartment : null} />
          </Box>
        </Box>
      </Container>
    </Box>
  );
}
