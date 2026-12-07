"use client";

import { Edges, Html } from "@react-three/drei";
import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import { buildingConfig, statusColors } from "@/config/building";
import { useT } from "@/i18n/I18nProvider";
import type { FloorBand } from "@/lib/three/floorBands";
import type { BuildingFrame } from "@/lib/three/modelUtils";
import type { Apartment, ZoneRect } from "@/types";
import { client } from "@/clients";

export function zoneBox(frame: BuildingFrame, band: FloorBand, rect: ZoneRect) {
  const H = buildingConfig.normalizedHeight;
  const [x0, z0, x1, z1] = rect;
  const x = (frame.cx ?? 0) - frame.width / 2 + ((x0 + x1) / 2) * frame.width;
  const z = (frame.cz ?? 0) - frame.depth / 2 + ((z0 + z1) / 2) * frame.depth;
  const w = (x1 - x0) * frame.width;
  const d = (z1 - z0) * frame.depth;
  const yMin = band.min * H;
  const h = (band.max - band.min) * H;
  return { center: [x, yMin + h * 0.45, z] as [number, number, number], size: [w, h * 0.82, d] as [number, number, number], top: yMin + h };
}

interface Props {
  frame: BuildingFrame;
  bands: FloorBand[];
  selectedFloor: number | null;
  hoveredFloor: number | null;
  onHoverFloor: (level: number | null) => void;
  onSelectFloor: (level: number) => void;
  /** Apartments on the selected floor that have no mesh mapping (shown as indicative zones). */
  zoneApartments: Apartment[];
  /** Apartments on the selected floor (all), for labels. */
  floorApartments: Apartment[];
  apartmentCenters: Record<string, [number, number, number]>;
  selectedApartmentId: string | null;
  onSelectApartment: (id: string) => void;
  floorStats: Record<number, { available: number; total: number }>;
}

const setCursor = (v: string) => {
  document.body.style.cursor = v;
};

/**
 * DOM label rendered inside the canvas wrapper. A native pointerdown listener stops the
 * event before OrbitControls captures the pointer (which would otherwise swallow the click).
 */
function AptTag({ apt, selected, onSelect, onHover }: { apt: Apartment; selected: boolean; onSelect: () => void; onHover: (h: boolean) => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const stop = (e: Event) => e.stopPropagation();
    el.addEventListener("pointerdown", stop);
    el.addEventListener("wheel", stop, { passive: true });
    return () => {
      el.removeEventListener("pointerdown", stop);
      el.removeEventListener("wheel", stop);
    };
  }, []);
  return (
    <button
      ref={ref}
      type="button"
      className={`apt-tag${selected ? " is-selected" : ""}`}
      onClick={onSelect}
      onPointerEnter={() => onHover(true)}
      onPointerLeave={() => onHover(false)}
      aria-label={`${apt.name} ${apt.apartmentNumber}, ${apt.area} m², ${apt.status}`}
      aria-pressed={selected}
    >
      <i style={{ background: statusColors[apt.status] }} />
      {apt.apartmentNumber}
      <small>{apt.area} m²</small>
    </button>
  );
}

export default function FloorOverlays(props: Props) {
  const { frame, bands, selectedFloor, hoveredFloor, onHoverFloor, onSelectFloor, zoneApartments, floorApartments, apartmentCenters, selectedApartmentId, onSelectApartment, floorStats } = props;
  const H = buildingConfig.normalizedHeight;
  const [hoveredApt, setHoveredApt] = useState<string | null>(null);
  const { t, floor } = useT();
  const pad = 0.35;
  const selectedBand = bands.find((b) => b.level === selectedFloor);

  return (
    <group>
      {/* Clickable floor bands (overview mode) */}
      {selectedFloor == null &&
        bands.map((b) => {
          const h = (b.max - b.min) * H;
          const hovered = hoveredFloor === b.level;
          const stats = floorStats[b.level];
          return (
            <mesh
              key={b.level}
              position={[frame.cx ?? 0, b.min * H + h / 2, frame.cz ?? 0]}
              onPointerOver={(e: ThreeEvent<PointerEvent>) => {
                e.stopPropagation();
                onHoverFloor(b.level);
                setCursor("pointer");
              }}
              onPointerOut={() => {
                onHoverFloor(null);
                setCursor("");
              }}
              onClick={(e: ThreeEvent<MouseEvent>) => {
                e.stopPropagation();
                onSelectFloor(b.level);
              }}
            >
              <boxGeometry args={[frame.width + pad * 2, h * 0.96, frame.depth + pad * 2]} />
              <meshBasicMaterial color={client.colors.accentLight} transparent opacity={hovered ? 0.28 : 0} depthWrite={false} />
              {hovered && (
                <>
                  <Edges color={client.colors.accent} />
                  <Html position={[frame.width / 2 + pad + 0.4, 0, 0]} center={false} zIndexRange={[4, 0]} style={{ pointerEvents: "none" }}>
                    <div className="floor-tip">
                      <strong>{floor(b.level)}</strong>
                      {stats && (
                        <span>{t("ex.availableOf", { a: stats.available, t: stats.total })}</span>
                      )}
                    </div>
                  </Html>
                </>
              )}
            </mesh>
          );
        })}

      {/* Selected floor outline */}
      {selectedBand && (
        <mesh position={[frame.cx ?? 0, ((selectedBand.min + selectedBand.max) / 2) * H, frame.cz ?? 0]} raycast={() => undefined}>
          <boxGeometry args={[frame.width + pad * 2, (selectedBand.max - selectedBand.min) * H, frame.depth + pad * 2]} />
          <meshBasicMaterial visible={false} />
          <Edges color={client.colors.accent} lineWidth={1.5} />
        </mesh>
      )}

      {/* Indicative apartment zones for apartments without mesh mapping */}
      {selectedBand &&
        zoneApartments.map((apt) => {
          const rect = buildingConfig.zones[apt.unitType];
          if (!rect) return null;
          const box = zoneBox(frame, selectedBand, rect);
          const selected = apt.id === selectedApartmentId;
          const hovered = apt.id === hoveredApt;
          const color = statusColors[apt.status];
          return (
            <mesh
              key={apt.id}
              position={box.center}
              onPointerOver={(e: ThreeEvent<PointerEvent>) => {
                e.stopPropagation();
                setHoveredApt(apt.id);
                setCursor("pointer");
              }}
              onPointerOut={() => {
                setHoveredApt(null);
                setCursor("");
              }}
              onClick={(e: ThreeEvent<MouseEvent>) => {
                e.stopPropagation();
                onSelectApartment(apt.id);
              }}
            >
              <boxGeometry args={box.size} />
              <meshStandardMaterial
                color={color}
                emissive={color}
                emissiveIntensity={selected ? 0.55 : hovered ? 0.35 : 0.12}
                transparent
                opacity={selected ? 0.62 : hovered ? 0.5 : 0.34}
                depthWrite={false}
              />
              <Edges color={selected ? "#ffffff" : color} />
            </mesh>
          );
        })}

      {/* Labels for every apartment on the selected floor */}
      {selectedBand &&
        floorApartments.map((apt) => {
          const rect = buildingConfig.zones[apt.unitType];
          const pos: [number, number, number] | null = apartmentCenters[apt.id]
            ? [apartmentCenters[apt.id][0], selectedBand.max * H + 0.6, apartmentCenters[apt.id][2]]
            : rect
              ? (() => {
                  const b = zoneBox(frame, selectedBand, rect);
                  return [b.center[0], b.top + 0.6, b.center[2]] as [number, number, number];
                })()
              : null;
          if (!pos) return null;
          const selected = apt.id === selectedApartmentId;
          return (
            <Html key={`label-${apt.id}`} position={pos} center zIndexRange={[4, 0]}>
              <AptTag
                apt={apt}
                selected={selected}
                onSelect={() => onSelectApartment(apt.id)}
                onHover={(h) => setHoveredApt(h ? apt.id : null)}
              />
            </Html>
          );
        })}
    </group>
  );
}
