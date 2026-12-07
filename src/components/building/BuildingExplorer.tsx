"use client";

import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { Box, Button, Stack, Typography, useMediaQuery, useTheme } from "@mui/material";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import ApartmentSelector from "@/components/3d/ApartmentSelector";
import BuildingViewer from "@/components/3d/BuildingViewer";
import FloorSelector from "@/components/3d/FloorSelector";
import InquiryDialog from "@/components/inquiry/InquiryDialog";
import { buildingConfig, statusColors } from "@/config/building";
import { useT } from "@/i18n/I18nProvider";
import type { Apartment, BuildingSettings } from "@/types";
import ApartmentInfoPanel from "./ApartmentInfoPanel";
import AssistantPanel from "./AssistantPanel";

interface Props {
  apartments: Apartment[];
  settings: BuildingSettings;
  initialFloor: number | null;
  initialApartmentId: string | null;
  inspect: boolean;
  dataError?: string;
  /** Show the "Ask AI" finder (only when a local model is configured on the server). */
  assistantEnabled?: boolean;
  /**
   * Homepage mode: while `active` is false the camera follows the scroll story and no UI is shown;
   * when the visitor presses "Select your apartment" the same scene becomes the explorer in place.
   */
  immersive?: {
    active: boolean;
    onExit: () => void;
    progress: RefObject<number>;
    storyFloor: number | null;
    highlightFloor: number | null;
    paused: boolean;
  };
}

const glass = {
  bgcolor: "rgba(22,22,24,0.86)",
  color: "#fff",
  backdropFilter: "blur(16px)",
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: 1.5,
  boxShadow: "0 20px 60px rgba(0,0,0,0.25)",
};

export default function BuildingExplorer({ apartments, settings, initialFloor, initialApartmentId, inspect, dataError, assistantEnabled, immersive }: Props) {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up("md"), { noSsr: true });
  const initialApt = apartments.find((a) => a.id === initialApartmentId) ?? null;
  const [selectedFloor, setSelectedFloor] = useState<number | null>(initialApt?.floor ?? initialFloor);
  const [selectedId, setSelectedId] = useState<string | null>(initialApt?.id ?? null);
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [walking, setWalking] = useState(false);
  const { t, floor, status: statusText } = useT();
  const rootRef = useRef<HTMLDivElement>(null);
  // Panels depend on the viewport size, so render them after hydration only.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const floorApartments = useMemo(() => apartments.filter((a) => a.floor === selectedFloor), [apartments, selectedFloor]);
  const selected = apartments.find((a) => a.id === selectedId) ?? null;

  const storyMode = !!immersive && !immersive.active;
  const immersiveActive = immersive?.active ?? false;
  const storyFloor = immersive?.storyFloor ?? null;

  // Entering the explorer from the homepage story continues from the floor shown in the story.
  useEffect(() => {
    if (!immersive) return;
    if (immersiveActive) setSelectedFloor(storyFloor);
    else {
      setSelectedFloor(null);
      setSelectedId(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [immersiveActive]);

  // Keep the URL shareable (?floor=3&apt=f3-b) without triggering navigation (explorer page only).
  useEffect(() => {
    if (immersive) return;
    const params = new URLSearchParams(window.location.search);
    if (selectedFloor != null) params.set("floor", String(selectedFloor));
    else params.delete("floor");
    if (selectedId) params.set("apt", selectedId);
    else params.delete("apt");
    const qs = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFloor, selectedId]);

  const selectFloor = useCallback((level: number | null) => {
    setSelectedFloor(level);
    setSelectedId(null);
  }, []);

  const selectApartment = useCallback(
    (id: string | null) => {
      setSelectedId(id);
      const apt = apartments.find((a) => a.id === id);
      if (apt) setSelectedFloor(apt.floor);
    },
    [apartments],
  );

  // Keyboard: Esc steps back out (apartment → floor → overview)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || inquiryOpen || storyMode || walking) return;
      if (selectedId) setSelectedId(null);
      else if (selectedFloor != null) setSelectedFloor(null);
      else if (immersive?.active) immersive.onExit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId, selectedFloor, inquiryOpen, storyMode, immersive, walking]);

  const floorPanel = (
    <>
      <Typography variant="overline" sx={{ color: "secondary.light", px: 1.5 }}>
        {t("ex.selectFloor")}
      </Typography>
      <FloorSelector floors={buildingConfig.floors} apartments={apartments} selectedFloor={selectedFloor} onSelectFloor={selectFloor} orientation={isDesktop ? "vertical" : "horizontal"} />
    </>
  );

  const detailPanel = selected ? (
    <ApartmentInfoPanel apartment={selected} onClose={() => setSelectedId(null)} onInquire={() => setInquiryOpen(true)} />
  ) : selectedFloor != null ? (
    <Box className="fade-up" key={selectedFloor}>
      <Typography variant="overline" sx={{ color: "secondary.light" }}>
        {t("ex.available", { n: floorApartments.filter((a) => a.status === "available").length })}
      </Typography>
      <Typography variant="h4" sx={{ mb: 1.5 }}>
        {floor(selectedFloor)}
      </Typography>
      <ApartmentSelector apartments={floorApartments} selectedId={selectedId} onSelect={selectApartment} dense={!isDesktop} />
      <Typography sx={{ fontSize: 12, opacity: 0.6, mt: 1.5 }}>{t("ex.pickHelp")}</Typography>
    </Box>
  ) : (
    <Box>
      <Typography variant="overline" sx={{ color: "secondary.light" }}>
        {t("ex.interactive")}
      </Typography>
      <Typography variant="h4" sx={{ mb: 1 }}>
        {t("ex.exploreTitle")}
      </Typography>
      <Typography sx={{ fontSize: 14, opacity: 0.75 }}>
        {t("ex.exploreHelp")}
      </Typography>
    </Box>
  );

  return (
    <Box ref={rootRef} sx={{ height: immersive ? "100%" : "100svh", minHeight: immersive ? 0 : 560, position: "relative" }}>
      <BuildingViewer
        apartments={apartments}
        settings={settings}
        mode="explore"
        selectedFloor={storyMode ? storyFloor : selectedFloor}
        selectedApartmentId={storyMode ? null : selectedId}
        onSelectFloor={selectFloor}
        onSelectApartment={selectApartment}
        inspect={inspect}
        dark={!!immersive}
        showToolbar={!storyMode}
        story={storyMode ? { progress: immersive!.progress, highlightFloor: immersive!.highlightFloor } : null}
        paused={immersive?.paused ?? false}
        onWalkChange={setWalking}
      >
        {!storyMode && !walking && (
        <>
        {immersive && (
          <Button
            onClick={immersive.onExit}
            startIcon={<ArrowBackIcon />}
            sx={{ position: "absolute", left: { xs: 12, md: 20 }, top: { xs: 124, md: 96 }, zIndex: 6, ...glass, color: "#fff", px: 2, display: { xs: "inline-flex" } }}
          >
            {t("ex.back")}
          </Button>
        )}
        {/* Status legend */}
        <Stack
          direction="row"
          spacing={2}
          sx={{ position: "absolute", top: { xs: 76, md: 96 }, left: { xs: 12, md: "50%" }, transform: { md: "translateX(-50%)" }, zIndex: 5, ...glass, px: 2, py: 1 }}
        >
          {(["available", "reserved", "sold"] as const).map((s) => (
            <Stack key={s} direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
              <Box sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: statusColors[s] }} />
              <Typography sx={{ fontSize: 12 }}>{statusText(s)}</Typography>
            </Stack>
          ))}
        </Stack>

        {assistantEnabled && mounted && !dataError && apartments.length > 0 && (
          <AssistantPanel apartments={apartments} selectedId={selectedId} onSelectApartment={selectApartment} onSelectFloor={selectFloor} glass={glass} />
        )}

        {dataError && (
          <Box sx={{ position: "absolute", top: { xs: 120, md: 140 }, left: "50%", transform: "translateX(-50%)", zIndex: 5, ...glass, px: 2, py: 1, fontSize: 13 }}>{dataError}</Box>
        )}

        {!mounted ? null : isDesktop ? (
          <>
            <Box sx={{ position: "absolute", left: 20, top: immersive ? 150 : 96, bottom: 20, width: 250, zIndex: 5, display: "flex", flexDirection: "column" }}>
              <Box sx={{ ...glass, p: 1, py: 1.5, overflowY: "auto", maxHeight: "100%" }}>{floorPanel}</Box>
            </Box>
            <Box sx={{ position: "absolute", right: 76, top: 96, width: 340, maxHeight: "calc(100% - 116px)", overflowY: "auto", zIndex: 5, ...glass, p: 2.5 }}>{detailPanel}</Box>
          </>
        ) : (
          <Box sx={{ position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 5, ...glass, borderRadius: "16px 16px 0 0", p: 1.5, pb: "max(12px, env(safe-area-inset-bottom))", maxHeight: "46svh", overflowY: "auto" }}>
            <Box sx={{ mx: -0.5 }}>{floorPanel}</Box>
            <Box sx={{ px: 1, pt: 1.5 }}>{detailPanel}</Box>
          </Box>
        )}
        </>
        )}
      </BuildingViewer>

      <InquiryDialog
        open={inquiryOpen}
        onClose={() => setInquiryOpen(false)}
        apartments={apartments}
        apartmentId={selectedId}
        container={() => (document.fullscreenElement as HTMLElement | null) ?? document.body}
      />
    </Box>
  );
}
