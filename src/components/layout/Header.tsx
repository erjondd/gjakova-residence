"use client";

import CloseIcon from "@mui/icons-material/Close";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import MenuIcon from "@mui/icons-material/Menu";
import { Badge, Box, Button, Drawer, IconButton, Stack, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from "@mui/material";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { siteConfig } from "@/config/site";
import { palette } from "@/components/providers/theme";
import { useFavourites } from "@/hooks/useFavourites";
import type { DictKey } from "@/i18n/dictionaries";
import { useT } from "@/i18n/I18nProvider";

const NAV_KEYS: Record<string, DictKey> = {
  "/": "nav.home",
  "/building": "nav.building",
  "/apartments": "nav.apartments",
  "/#location": "nav.location",
  "/contact": "nav.contact",
};

export default function Header() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const { t, locale, setLocale } = useT();
  const fav = useFavourites();
  const overHero = pathname === "/" && !scrolled;
  const immersive = pathname === "/building";

  useEffect(() => {
    const onScroll = () => {
      // On the homepage the header stays transparent while the 3D story is on screen.
      const story = document.getElementById("story");
      setScrolled(story ? story.getBoundingClientRect().bottom < 90 : window.scrollY > 40);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  const dark = overHero || immersive;
  const isActive = (href: string) => (href === "/" ? pathname === "/" : !href.includes("#") && pathname.startsWith(href));

  return (
    <Box
      component="header"
      sx={{
        position: "fixed",
        inset: "0 0 auto 0",
        zIndex: 1200,
        transition: "background-color .4s ease, border-color .4s ease, backdrop-filter .4s ease",
        bgcolor: overHero ? "transparent" : immersive ? "rgba(18,18,19,0.82)" : "rgba(246,244,240,0.88)",
        backdropFilter: overHero ? "none" : "blur(14px)",
        borderBottom: "1px solid",
        borderColor: overHero ? "transparent" : dark ? "rgba(255,255,255,0.08)" : "rgba(28,28,30,0.08)",
        color: dark ? palette.white : palette.charcoal,
      }}
    >
      <Stack
        direction="row"
        sx={{ alignItems: "center", justifyContent: "space-between", height: { xs: 64, md: 76 }, px: { xs: 2.5, md: 5 }, maxWidth: 1600, mx: "auto" }}
      >
        <Link href="/" style={{ color: "inherit", textDecoration: "none" }} aria-label={`${siteConfig.name} home`}>
          <Stack sx={{ lineHeight: 1 }}>
            {siteConfig.brand.kicker && (<Typography sx={{ fontSize: 10, letterSpacing: "0.38em", fontWeight: 600, color: palette.bronzeLight }}>{siteConfig.brand.kicker}</Typography>)}
            <Typography sx={{ fontFamily: "var(--font-display)", fontSize: { xs: 22, md: 26 }, fontWeight: 500, lineHeight: 1, letterSpacing: "0.02em" }}>
              {siteConfig.shortName}
            </Typography>
          </Stack>
        </Link>

        <Stack component="nav" direction="row" spacing={0.5} sx={{ display: { xs: "none", md: "flex" }, alignItems: "center" }}>
          {siteConfig.nav.map((item) => (
            <Button
              key={item.href}
              component={Link}
              href={item.href}
              color="inherit"
              sx={{
                fontWeight: 500,
                opacity: isActive(item.href) ? 1 : 0.78,
                position: "relative",
                "&::after": {
                  content: '""',
                  position: "absolute",
                  left: 22,
                  right: 22,
                  bottom: 6,
                  height: "1px",
                  bgcolor: palette.bronzeLight,
                  transform: isActive(item.href) ? "scaleX(1)" : "scaleX(0)",
                  transition: "transform .3s ease",
                },
                "&:hover": { opacity: 1, bgcolor: "transparent" },
                "&:hover::after": { transform: "scaleX(1)" },
              }}
            >
              {t(NAV_KEYS[item.href])}
            </Button>
          ))}
          <Tooltip title={t("nav.favourites")}>
            <IconButton component={Link} href="/favourites" color="inherit" aria-label={t("nav.favourites")} sx={{ ml: 1 }}>
              <Badge badgeContent={fav.ids.length} color="secondary">
                <FavoriteBorderIcon fontSize="small" />
              </Badge>
            </IconButton>
          </Tooltip>
          <LangSwitch locale={locale} onChange={setLocale} label={t("lang.label")} dark={dark} />
          <Button component={Link} href="/building" variant="contained" color="secondary" sx={{ ml: 2 }}>
            {t("cta.explore3d")}
          </Button>
        </Stack>

        <Stack direction="row" sx={{ display: { md: "none" }, alignItems: "center" }}>
          <IconButton component={Link} href="/favourites" color="inherit" aria-label={t("nav.favourites")}>
            <Badge badgeContent={fav.ids.length} color="secondary">
              <FavoriteBorderIcon fontSize="small" />
            </Badge>
          </IconButton>
          <IconButton color="inherit" onClick={() => setOpen(true)} aria-label={t("menu.open")}>
            <MenuIcon />
          </IconButton>
        </Stack>
      </Stack>

      <Drawer anchor="right" open={open} onClose={() => setOpen(false)} slotProps={{ paper: { sx: { width: "min(86vw, 360px)", bgcolor: palette.charcoal, color: "#fff" } } }}>
        <Stack sx={{ p: 3, height: "100%" }}>
          <Stack direction="row" sx={{ justifyContent: "flex-end" }}>
            <IconButton color="inherit" onClick={() => setOpen(false)} aria-label={t("menu.close")}>
              <CloseIcon />
            </IconButton>
          </Stack>
          <Stack spacing={1} sx={{ mt: 2 }}>
            {siteConfig.nav.map((item) => (
              <Button key={item.href} component={Link} href={item.href} color="inherit" onClick={() => setOpen(false)} sx={{ justifyContent: "flex-start", fontSize: 22, fontFamily: "var(--font-display)", fontWeight: 500 }}>
                {t(NAV_KEYS[item.href])}
              </Button>
            ))}
            <Button component={Link} href="/favourites" color="inherit" onClick={() => setOpen(false)} sx={{ justifyContent: "flex-start", fontSize: 22, fontFamily: "var(--font-display)", fontWeight: 500 }}>
              {t("nav.favourites")} {fav.ids.length ? `(${fav.ids.length})` : ""}
            </Button>
          </Stack>
          <Box sx={{ flex: 1 }} />
          <Box sx={{ mb: 2 }}>
            <LangSwitch locale={locale} onChange={setLocale} label={t("lang.label")} dark />
          </Box>
          <Button component={Link} href="/building" variant="contained" color="secondary" size="large" onClick={() => setOpen(false)}>
            {t("cta.explore3d")}
          </Button>
        </Stack>
      </Drawer>
    </Box>
  );
}

function LangSwitch({ locale, onChange, label, dark }: { locale: "en" | "sq"; onChange: (l: "en" | "sq") => void; label: string; dark: boolean }) {
  return (
    <ToggleButtonGroup
      exclusive
      size="small"
      value={locale}
      onChange={(_, v) => v && onChange(v)}
      aria-label={label}
      sx={{
        ml: 1,
        "& .MuiToggleButton-root": {
          color: dark ? "rgba(255,255,255,0.7)" : "rgba(28,28,30,0.7)",
          borderColor: dark ? "rgba(255,255,255,0.2)" : "rgba(28,28,30,0.15)",
          px: 1,
          py: 0.25,
          fontSize: 12,
          fontWeight: 700,
        },
        "& .Mui-selected": { color: dark ? "#fff !important" : "#1c1c1e !important", bgcolor: "rgba(168,131,90,0.35) !important" },
      }}
    >
      <ToggleButton value="sq" lang="sq">SQ</ToggleButton>
      <ToggleButton value="en" lang="en">EN</ToggleButton>
    </ToggleButtonGroup>
  );
}
