"use client";

import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import ViewInArIcon from "@mui/icons-material/ViewInAr";
import { Box, Button, Container, Stack, Typography } from "@mui/material";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { STORY_STEPS } from "@/components/3d/BuildingViewer";
import BuildingExplorer from "@/components/building/BuildingExplorer";
import { buildingConfig, statusColors } from "@/config/building";
import { useT } from "@/i18n/I18nProvider";
import { formatArea, siteConfig } from "@/config/site";
import type { Apartment, BuildingSettings } from "@/types";

interface Props {
  apartments: Apartment[];
  settings: BuildingSettings;
  dataError?: string;
  assistantEnabled?: boolean;
}

/** Scroll position (in viewport heights) where the floor "scan" starts and the cut-away floor appears. */
const SCAN_START = 1.55;
const SCAN_END = 2.55;
const CUT_FROM = 2.6;

/**
 * Immersive homepage: one fixed, full-screen 3D scene behind the page. Scrolling flies the camera
 * through a sequence of shots; "Select your apartment in 3D" turns the same scene into the
 * interactive explorer in place (no page change).
 */
export default function HomeExperience({ apartments, settings, dataError, assistantEnabled }: Props) {
  const progress = useRef(0);
  const { t, status: statusText } = useT();
  const storyRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);
  const [highlightFloor, setHighlightFloor] = useState<number | null>(null);
  const [cut, setCut] = useState(false);
  const [paused, setPaused] = useState(false);
  const [step, setStep] = useState(0);

  const floors = useMemo(() => [...buildingConfig.floors].sort((a, b) => a.level - b.level), []);
  const available = apartments.filter((a) => a.status === "available");
  const areas = apartments.map((a) => a.area);

  // Floor shown cut open in the story: the one with the most available apartments.
  const featureFloor = useMemo(() => {
    let best = floors[Math.floor(floors.length / 2)]?.level ?? null;
    let max = -1;
    floors.forEach((f) => {
      const n = apartments.filter((a) => a.floor === f.level && a.status === "available").length;
      if (n >= max) {
        max = n;
        best = f.level;
      }
    });
    return best;
  }, [apartments, floors]);

  useEffect(() => {
    const onScroll = () => {
      const vh = window.innerHeight || 1;
      const p = window.scrollY / vh;
      progress.current = Math.min(p, STORY_STEPS - 1);
      if (p >= SCAN_START && p < SCAN_END) {
        const idx = Math.min(floors.length - 1, Math.floor(((p - SCAN_START) / (SCAN_END - SCAN_START)) * floors.length));
        setHighlightFloor(floors[idx].level);
      } else setHighlightFloor(null);
      setCut(p >= CUT_FROM);
      setStep(Math.round(p));
      const storyHeight = storyRef.current?.offsetHeight ?? vh * STORY_STEPS;
      setPaused(window.scrollY > storyHeight + 20);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [floors]);

  const savedScroll = useRef(0);
  const enter = useCallback(() => {
    savedScroll.current = window.scrollY;
    setCut(true);
    setActive(true);
  }, []);
  const exit = useCallback(() => {
    setActive(false);
    // Focus/scrollIntoView inside the explorer can move the locked page; put it back where it was.
    requestAnimationFrame(() => window.scrollTo({ top: savedScroll.current, behavior: "instant" as ScrollBehavior }));
  }, []);

  useEffect(() => {
    document.documentElement.style.overflow = active ? "hidden" : "";
    document.body.dataset.immersive = active ? "explore" : "";
    return () => {
      document.documentElement.style.overflow = "";
      document.body.dataset.immersive = "";
    };
  }, [active]);

  const stats = [
    { value: String(apartments.length), label: t("home.stat.residences") },
    { value: String(floors.length), label: t("home.stat.floors") },
    { value: areas.length ? `${Math.min(...areas)}–${Math.max(...areas)}` : "—", label: t("home.stat.size") },
    { value: String(available.length), label: t("home.stat.available") },
  ];

  return (
    <>
      {/* Fixed 3D layer */}
      <Box sx={{ position: "fixed", inset: 0, zIndex: active ? 1100 : 0, visibility: paused && !active ? "hidden" : "visible", bgcolor: "#151516" }}>
        <BuildingExplorer
          apartments={apartments}
          settings={settings}
          initialFloor={null}
          initialApartmentId={null}
          inspect={false}
          dataError={active ? dataError : undefined}
          assistantEnabled={assistantEnabled}
          immersive={{ active, onExit: exit, progress, storyFloor: cut || active ? featureFloor : null, highlightFloor, paused: paused && !active }}
        />
      </Box>
      {/* Legibility gradient for the story text */}
      <Box
        aria-hidden
        sx={{
          position: "fixed",
          inset: 0,
          zIndex: 0,
          pointerEvents: "none",
          opacity: active || paused ? 0 : 1,
          transition: "opacity .6s ease",
          background: {
            xs: "linear-gradient(180deg, rgba(21,21,22,0.92) 0%, rgba(21,21,22,0.55) 34%, rgba(21,21,22,0) 60%)",
            md: "linear-gradient(90deg, rgba(21,21,22,0.94) 0%, rgba(21,21,22,0.6) 32%, rgba(21,21,22,0) 58%)",
          },
        }}
      />

      {/* Scroll story */}
      <Box
        id="story"
        ref={storyRef}
        sx={{ position: "relative", zIndex: 1, pointerEvents: "none", color: "#fff", opacity: active ? 0 : 1, visibility: active ? "hidden" : "visible", transition: "opacity .5s ease, visibility .5s" }}
      >
        <StorySection visible={step === 0}>
          <Typography variant="overline" sx={overline}>
            <Line /> {siteConfig.location.city}, {siteConfig.location.country}
          </Typography>
          <Typography variant="h1" sx={{ fontSize: { xs: 48, sm: 68, md: 92 }, mt: 1.5 }}>
            {siteConfig.brand.heroTitle[0]}
            <br />
            <Box component="span" sx={{ fontStyle: "italic", color: "secondary.light" }}>
              {siteConfig.brand.heroTitle[1]}
            </Box>
          </Typography>
          <Typography sx={lead}>{t("home.lead", { tagline: t("site.tagline") })}</Typography>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mt: 4 }}>
            <Button onClick={enter} variant="contained" color="secondary" size="large" startIcon={<ViewInArIcon />}>
              {t("home.select3d")}
            </Button>
            <Button component={Link} href="/apartments" variant="outlined" color="inherit" size="large" sx={{ borderColor: "rgba(255,255,255,0.3)" }}>
              {t("home.viewApartments")}
            </Button>
          </Stack>
          <Stack direction="row" spacing={1} sx={{ mt: 5, alignItems: "center", color: "rgba(255,255,255,0.55)", fontSize: 13 }}>
            <KeyboardArrowDownIcon fontSize="small" sx={{ animation: "nudge 1.8s ease-in-out infinite" }} /> <span>{t("home.scroll")}</span>
          </Stack>
        </StorySection>

        <StorySection visible={step === 1}>
          <Typography variant="overline" sx={overline}>
            <Line /> {t("home.residence")}
          </Typography>
          <Typography variant="h2" sx={h2}>
            {t("home.newAddress", { city: siteConfig.location.city })}
          </Typography>
          <Typography sx={lead}>
            {t("home.count", { n: apartments.length, min: areas.length ? formatArea(Math.min(...areas)) : "—", max: areas.length ? formatArea(Math.max(...areas)) : "—" })}
          </Typography>
        </StorySection>

        <StorySection visible={step === 2}>
          <Typography variant="overline" sx={overline}>
            <Line /> {t("home.floorByFloor")}
          </Typography>
          <Typography variant="h2" sx={h2}>
            {t("home.floorsTitle", { n: floors.length })}
          </Typography>
          <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", mt: 4, maxWidth: 460, borderTop: "1px solid rgba(255,255,255,0.14)", borderLeft: "1px solid rgba(255,255,255,0.14)" }}>
            {stats.map((s) => (
              <Box key={s.label} sx={{ p: { xs: 2, md: 2.5 }, borderRight: "1px solid rgba(255,255,255,0.14)", borderBottom: "1px solid rgba(255,255,255,0.14)", bgcolor: "rgba(21,21,22,0.35)", backdropFilter: "blur(6px)" }}>
                <Typography sx={{ fontFamily: "var(--font-display)", fontSize: { xs: 34, md: 44 }, lineHeight: 1 }}>{s.value}</Typography>
                <Typography sx={{ fontSize: 13, color: "rgba(255,255,255,0.6)", mt: 0.75 }}>{s.label}</Typography>
              </Box>
            ))}
          </Box>
        </StorySection>

        <StorySection visible={step === 3}>
          <Typography variant="overline" sx={overline}>
            <Line /> {t("home.live")}
          </Typography>
          <Typography variant="h2" sx={h2}>
            {t("home.choose")}
          </Typography>
          <Typography sx={lead}>{t("home.chooseText")}</Typography>
          <Stack direction="row" spacing={2.5} sx={{ mt: 3 }}>
            {(["available", "reserved", "sold"] as const).map((s) => (
              <Stack key={s} direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <Box sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: statusColors[s] }} />
                <Typography sx={{ fontSize: 14 }}>{statusText(s)}</Typography>
              </Stack>
            ))}
          </Stack>
        </StorySection>

        <StorySection visible={step === 4}>
          <Typography variant="overline" sx={overline}>
            <Line /> {t("home.availableNow", { n: available.length })}
          </Typography>
          <Typography variant="h2" sx={h2}>
            {t("home.stepInside")}
          </Typography>
          <Typography sx={lead}>{t("home.stepInsideText")}</Typography>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mt: 4 }}>
            <Button onClick={enter} variant="contained" color="secondary" size="large" startIcon={<ViewInArIcon />}>
              {t("home.select3d")}
            </Button>
            <Button component={Link} href="/building" color="inherit" size="large" endIcon={<ArrowForwardIcon />}>
              {t("home.fullscreen")}
            </Button>
          </Stack>
        </StorySection>
      </Box>
    </>
  );
}

const overline = { color: "secondary.light", display: "flex", alignItems: "center", gap: 1.5 } as const;
const h2 = { fontSize: { xs: 40, md: 64 }, mt: 1 } as const;
const lead = { mt: 2.5, fontSize: { xs: 16, md: 19 }, color: "rgba(255,255,255,0.74)", maxWidth: 480 } as const;

function Line() {
  return <Box component="span" sx={{ width: 36, height: "1px", bgcolor: "secondary.light", display: "inline-block" }} />;
}

/** One full-height step of the story; its text fades in while it is the current step. */
function StorySection({ children, visible }: { children: ReactNode; visible: boolean }) {
  return (
    <Box component="section" sx={{ height: "100svh", minHeight: 560, display: "flex", alignItems: { xs: "flex-start", md: "center" }, pt: { xs: 12, md: 0 } }}>
      <Container maxWidth="xl">
        <Box
          sx={{
            maxWidth: 600,
            pointerEvents: visible ? "auto" : "none",
            opacity: visible ? 1 : 0,
            transform: visible ? "none" : "translateY(28px)",
            transition: "opacity .9s ease, transform .9s cubic-bezier(.2,.7,.2,1)",
          }}
        >
          {children}
        </Box>
      </Container>
    </Box>
  );
}
