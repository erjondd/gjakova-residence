import { Box, Container, Divider, Stack, Typography } from "@mui/material";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { palette } from "@/components/providers/theme";
import type { DictKey } from "@/i18n/dictionaries";
import { getT } from "@/i18n/server";

const NAV_KEYS: Record<string, DictKey> = { "/": "nav.home", "/building": "nav.building", "/apartments": "nav.apartments", "/#location": "nav.location", "/contact": "nav.contact" };

export default async function Footer() {
  const { contact, location } = siteConfig;
  const { t } = await getT();
  return (
    <Box component="footer" sx={{ position: "relative", zIndex: 1, bgcolor: palette.ink, color: "rgba(255,255,255,0.72)", pt: 8, pb: 4 }}>
      <Container maxWidth="lg">
        <Stack direction={{ xs: "column", md: "row" }} spacing={6} sx={{ justifyContent: "space-between" }}>
          <Box sx={{ maxWidth: 360 }}>
            {siteConfig.brand.kicker && (<Typography sx={{ fontSize: 10, letterSpacing: "0.38em", fontWeight: 600, color: palette.bronzeLight }}>{siteConfig.brand.kicker}</Typography>)}
            <Typography variant="h4" sx={{ color: "#fff" }}>
              {siteConfig.shortName}
            </Typography>
            <Typography variant="body2" sx={{ mt: 2 }}>
              {t("site.tagline")}. {location.city}, {location.country}.
            </Typography>
          </Box>
          <Stack direction="row" spacing={8}>
            <Stack spacing={1.2}>
              <Typography variant="overline" sx={{ color: palette.bronzeLight }}>
                {t("footer.explore")}
              </Typography>
              {siteConfig.nav.map((n) => (
                <Link key={n.href} href={n.href} style={{ color: "inherit", textDecoration: "none", fontSize: 14 }}>
                  {t(NAV_KEYS[n.href])}
                </Link>
              ))}
            </Stack>
            <Stack spacing={1.2}>
              <Typography variant="overline" sx={{ color: palette.bronzeLight }}>
                {t("footer.sales")}
              </Typography>
              {contact.email && (
                <a href={`mailto:${contact.email}`} style={{ color: "inherit", fontSize: 14 }}>
                  {contact.email}
                </a>
              )}
              {contact.phone && (
                <a href={`tel:${contact.phone.replace(/\s/g, "")}`} style={{ color: "inherit", fontSize: 14 }}>
                  {contact.phone}
                </a>
              )}
              {location.address && <Typography variant="body2">{location.address}</Typography>}
              <Link href="/contact" style={{ color: "inherit", fontSize: 14 }}>
                {t("footer.inquiry")}
              </Link>
            </Stack>
          </Stack>
        </Stack>
        <Divider sx={{ borderColor: "rgba(255,255,255,0.08)", my: 5 }} />
        <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", gap: 1, fontSize: 12 }}>
          <span>© {new Date().getFullYear()} {siteConfig.name}. {t("footer.rights")}</span>
          <span>{t("footer.disclaimer")}</span>
        </Stack>
      </Container>
    </Box>
  );
}
