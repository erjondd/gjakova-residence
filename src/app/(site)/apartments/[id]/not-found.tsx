import LinkButton from "@/components/ui/LinkButton";
import { Box, Container, Typography } from "@mui/material";
import { getT } from "@/i18n/server";

export default async function ApartmentNotFound() {
  const { t } = await getT();
  return (
    <Box sx={{ pt: 20, pb: 16 }}>
      <Container maxWidth="sm" sx={{ textAlign: "center" }}>
        <Typography variant="overline" color="secondary">
          404
        </Typography>
        <Typography variant="h2">{t("apt.notFound")}</Typography>
        <Typography color="text.secondary" sx={{ mt: 2, mb: 4 }}>
          {t("apt.notFoundText")}
        </Typography>
        <LinkButton href="/apartments" variant="contained">
          {t("apt.browse")}
        </LinkButton>
      </Container>
    </Box>
  );
}
