import type { MaterialFallbackConfig } from "@/lib/three/modelUtils";
import type { FloorDefinition, MeshMapping, ZoneRect } from "@/types";

/** Text shown in both site languages. */
export type Localized = { en: string; sq: string };

/**
 * Everything that differs between buildings (clients). One file per client in src/clients/,
 * selected at build time with NEXT_PUBLIC_CLIENT (see src/clients/index.ts).
 */
export interface ClientConfig {
  /** Matches the NEXT_PUBLIC_CLIENT value, e.g. "gjakova". */
  id: string;
  brand: {
    /** Full name, used in page titles, metadata, the AI assistant and the footer copyright. */
    name: string;
    /** Name without the leading article, used in the logo and the admin area. */
    shortName: string;
    /** Small line above the logo, e.g. "THE". Empty string to hide it. */
    kicker: string;
    /** Homepage title: the first line, then the second line in italics. */
    heroTitle: [string, string];
  };
  tagline: Localized;
  /** English description for search engines and link previews. */
  description: string;
  location: {
    city: string;
    country: string;
    /** Sentence for the location section; {city} is replaced with the city. */
    text: Localized;
    /** Map centre and sunlight simulation. Use the building's exact coordinates. */
    lat: number;
    lng: number;
  };
  /** Accent colour (buttons, highlights) and its lighter variant. */
  colors: { accent: string; accentLight: string };
  building: BuildingSetup;
}

/** The 3D model and how the viewer splits it into floors and apartments. See README "3D model". */
export interface BuildingSetup {
  /** Default model files. NEXT_PUBLIC_BUILDING_*_URL environment variables override them. */
  modelUrl: string;
  previewModelUrl: string;
  hdModelUrl: string;
  north: { rotationDeg: number; calibrated: boolean };
  normalizedHeight: number;
  verticalLayout: { bottomOffset: number; topOffset: number };
  floors: FloorDefinition[];
  footprint: { x: [number, number]; z: [number, number] } | null;
  materialFallback: MaterialFallbackConfig;
  meshMap: MeshMapping;
  zones: Record<string, ZoneRect>;
  camera: {
    fov: number;
    home: { position: [number, number, number]; target: [number, number, number] };
    minDistance: number;
    maxDistance: number;
  };
  schematic: { width: number; depth: number };
}
