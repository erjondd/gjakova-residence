"use client";

import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import CloseIcon from "@mui/icons-material/Close";
import { Box, Button, Chip, CircularProgress, IconButton, InputBase, Stack, Typography, useMediaQuery, useTheme } from "@mui/material";
import { useMemo, useState, type FormEvent } from "react";
import { formatArea, formatPrice } from "@/config/site";
import { useT } from "@/i18n/I18nProvider";
import type { DictKey } from "@/i18n/dictionaries";
import { activeFilterKeys, clearFilter, searchApartments, type ApartmentFilters, type FilterKey } from "@/lib/assistant/search";
import type { Apartment } from "@/types";

interface Props {
  apartments: Apartment[];
  selectedId: string | null;
  onSelectApartment: (id: string) => void;
  onSelectFloor: (level: number | null) => void;
  /** Glass panel style shared with the explorer. */
  glass: Record<string, unknown>;
}

interface AssistantResponse {
  reply: string;
  filters: ApartmentFilters;
  matchIds: string[];
}

export default function AssistantPanel({ apartments, selectedId, onSelectApartment, onSelectFloor, glass }: Props) {
  const { t, floor, status, locale } = useT();
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up("md"), { noSsr: true });
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reply, setReply] = useState<string | null>(null);
  const [filters, setFilters] = useState<ApartmentFilters | null>(null);

  // Results are always recomputed locally from the filters, so removing a chip updates them instantly.
  const matches = useMemo(() => (filters ? searchApartments(apartments, filters) : []), [apartments, filters]);

  const focusResults = (list: Apartment[]) => {
    const levels = new Set(list.map((a) => a.floor));
    if (list.length === 1) onSelectApartment(list[0].id);
    else if (levels.size === 1) onSelectFloor(list[0].floor);
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    const message = input.trim();
    if (!message || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, currentFilters: filters, locale }),
      });
      const data = (await res.json()) as Partial<AssistantResponse> & { error?: string };
      if (!res.ok || !data.filters) throw new Error(data.error || "The assistant could not answer right now.");
      setReply(data.reply ?? null);
      setFilters(data.filters);
      setInput("");
      focusResults(searchApartments(apartments, data.filters));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  // "Exactly 2 bedrooms" is one chip, not "2+ bedrooms" and "Up to 2 bedrooms".
  const exactBedrooms = (f: ApartmentFilters) => f.minBedrooms != null && f.minBedrooms === f.maxBedrooms;
  const chipKeys = (f: ApartmentFilters) => activeFilterKeys(f).filter((k) => !(k === "maxBedrooms" && exactBedrooms(f)));
  const removeChip = (f: ApartmentFilters, key: FilterKey) => {
    const next = clearFilter(f, key);
    return key === "minBedrooms" && exactBedrooms(f) ? clearFilter(next, "maxBedrooms") : next;
  };

  const chipLabel = (key: FilterKey, f: ApartmentFilters): string => {
    if (key === "minBedrooms" && exactBedrooms(f)) return t("ai.f.bedrooms", { v: f.minBedrooms! });
    switch (key) {
      case "floors":
        return (f.floors ?? []).map((l) => floor(l)).join(", ");
      case "statuses":
        return (f.statuses ?? []).map((s) => status(s)).join(", ");
      case "sort":
        return t(`ai.sort.${f.sort}` as DictKey);
      case "minPrice":
      case "maxPrice":
        return t(`ai.f.${key}`, { v: formatPrice(f[key]!) });
      case "minArea":
      case "maxArea":
        return t(`ai.f.${key}`, { v: formatArea(f[key]!) });
      default:
        return t(`ai.f.${key}` as DictKey, { v: f[key] as number });
    }
  };

  const reset = () => {
    setFilters(null);
    setReply(null);
    setError(null);
    setInput("");
  };

  if (!open) {
    return (
      <Button
        onClick={() => setOpen(true)}
        startIcon={<AutoAwesomeIcon />}
        sx={{
          position: "absolute",
          zIndex: 6,
          ...glass,
          color: "#fff",
          px: 2,
          top: { xs: 124, md: "auto" },
          right: { xs: 12, md: "auto" },
          bottom: { md: 20 },
          left: { md: "50%" },
          transform: { md: "translateX(-50%)" },
        }}
      >
        {t("ai.button")}
      </Button>
    );
  }

  return (
    <Box
      role="dialog"
      aria-label={t("ai.title")}
      sx={{
        position: "absolute",
        zIndex: 7,
        ...glass,
        p: 2,
        width: { xs: "calc(100% - 24px)", md: 380 },
        left: { xs: 12, md: "50%" },
        transform: { md: "translateX(-50%)" },
        top: { xs: 124, md: "auto" },
        bottom: { md: 20 },
        maxHeight: { xs: "50svh", md: "calc(100% - 140px)" },
        overflowY: "auto",
      }}
    >
      <Stack direction="row" sx={{ alignItems: "center", mb: 1 }}>
        <AutoAwesomeIcon sx={{ fontSize: 18, mr: 1, color: "secondary.light" }} />
        <Typography sx={{ fontWeight: 600, flex: 1 }}>{t("ai.title")}</Typography>
        {filters && (
          <Button size="small" onClick={reset} sx={{ color: "rgba(255,255,255,0.7)", minWidth: 0, mr: 0.5 }}>
            {t("ai.clear")}
          </Button>
        )}
        <IconButton size="small" onClick={() => setOpen(false)} aria-label={t("ai.close")} sx={{ color: "#fff" }}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </Stack>

      {!filters && !error && <Typography sx={{ fontSize: 13, opacity: 0.7, mb: 1.5 }}>{t("ai.hint")}</Typography>}

      {reply && <Typography sx={{ fontSize: 14, mb: 1.5 }}>{reply}</Typography>}

      {filters && (
        <>
          {chipKeys(filters).length > 0 && (
            <>
              <Typography sx={{ fontSize: 12, opacity: 0.6, mb: 0.75 }}>{t("ai.understood")}</Typography>
              <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.75, mb: 1.5 }}>
                {chipKeys(filters).map((key) => (
                  <Chip
                    key={key}
                    size="small"
                    label={chipLabel(key, filters)}
                    onDelete={() => {
                      setFilters(removeChip(filters, key));
                      // The AI's summary no longer matches once the visitor corrects a filter.
                      setReply(null);
                    }}
                    sx={{ bgcolor: "rgba(255,255,255,0.12)", color: "#fff", "& .MuiChip-deleteIcon": { color: "rgba(255,255,255,0.6)" } }}
                  />
                ))}
              </Stack>
            </>
          )}

          <Typography variant="overline" sx={{ color: "secondary.light" }}>
            {t("ai.results", { n: matches.length })}
          </Typography>
          {matches.length === 0 ? (
            <Typography sx={{ fontSize: 13, opacity: 0.75, mb: 1.5 }}>{t("ai.noResults")}</Typography>
          ) : (
            <Stack spacing={0.75} sx={{ mb: 1.5 }}>
              {matches.slice(0, 8).map((a) => (
                <Box
                  key={a.id}
                  component="button"
                  type="button"
                  onClick={() => {
                    onSelectApartment(a.id);
                    // On phones the panel would cover the apartment details, so step out of the way.
                    if (!isDesktop) setOpen(false);
                  }}
                  sx={{
                    all: "unset",
                    cursor: "pointer",
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 1,
                    px: 1.25,
                    py: 1,
                    borderRadius: 1,
                    fontSize: 13,
                    bgcolor: a.id === selectedId ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.06)",
                    "&:hover, &:focus-visible": { bgcolor: "rgba(255,255,255,0.14)" },
                  }}
                >
                  <span>
                    <b>{a.name}</b> · {floor(a.floor)} · {a.bedrooms} {t("ex.bedrooms").toLowerCase()} · {formatArea(a.area)}
                  </span>
                  <span>{a.status === "sold" ? status("sold") : formatPrice(a.price)}</span>
                </Box>
              ))}
            </Stack>
          )}
        </>
      )}

      {error && <Typography sx={{ fontSize: 13, color: "#ffb4a8", mb: 1.5 }}>{error}</Typography>}

      <Box component="form" onSubmit={submit} sx={{ display: "flex", gap: 1, alignItems: "center" }}>
        <InputBase
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t("ai.placeholder")}
          inputProps={{ maxLength: 500, "aria-label": t("ai.placeholder") }}
          autoFocus
          sx={{ flex: 1, color: "#fff", fontSize: 14, px: 1.25, py: 0.75, borderRadius: 1, bgcolor: "rgba(255,255,255,0.08)" }}
        />
        <Button type="submit" variant="contained" color="secondary" disabled={loading || !input.trim()} sx={{ minWidth: 88 }}>
          {loading ? <CircularProgress size={18} color="inherit" aria-label={t("ai.thinking")} /> : t("ai.send")}
        </Button>
      </Box>
    </Box>
  );
}
