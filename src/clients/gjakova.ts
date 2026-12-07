import type { ClientConfig } from "./types";

/** The Gjakova Residence, the original client. */
const gjakova: ClientConfig = {
  id: "gjakova",
  brand: {
    name: "The Gjakova Residence",
    shortName: "Gjakova Residence",
    kicker: "THE",
    heroTitle: ["The Gjakova", "Residence"],
  },
  tagline: {
    en: "Contemporary living in the heart of Gjakova",
    sq: "Jetesë bashkëkohore në zemër të Gjakovës",
  },
  description:
    "Explore The Gjakova Residence in 3D. Select a floor, choose an apartment, explore its interior and send a purchase inquiry to the sales team.",
  location: {
    city: "Gjakova",
    country: "Kosovo",
    text: {
      en: "The residence is located in {city}, in western Kosovo.",
      sq: "Rezidenca ndodhet në {city}, në perëndim të Kosovës.",
    },
    // Gjakova city centre; replace with the building's exact coordinates.
    lat: 42.3803,
    lng: 20.4308,
  },
  colors: { accent: "#a8835a", accentLight: "#c9a77c" },
  building: {
    modelUrl: "/models/building.glb",
    /** Light version shown first while the detailed model loads (only used with the default model URL). */
    previewModelUrl: "/models/building-preview.glb",
    /**
     * Near-lossless version loaded in the background on desktops with enough performance
     * (only used with the default model URL). Phones keep the standard model.
     */
    hdModelUrl: "/models/building-hd.glb",
    /**
     * Orientation of the model relative to true north, used by the sunlight simulation.
     * 0 means the model's −Z axis points north. Set the real value and `calibrated: true` once known.
     */
    north: { rotationDeg: 0, calibrated: false },
    /** The model is uniformly scaled so its height equals this many scene units. */
    normalizedHeight: 24,
    /**
     * Vertical layout used to derive floor bands, as fractions of the total model height.
     * bottomOffset: everything below the first configured floor (ground floor, lobby, podium).
     * topOffset: roof, parapet and plant rooms above the last floor.
     * Calibrate these against the real model (see README).
     */
    verticalLayout: { bottomOffset: 0.252, topOffset: 0.111 },
    /**
     * Floors of ES-Home-04.glb, measured from its slabs (model is Y-up, metres, site at y = -1.28, top at 10.17):
     * ground-floor slab 1.6 m / ceiling 4.3 m, first floor 4.5 / 7.3 m, second floor 7.5 m / roof from ~8.9 m.
     * `band` = fraction of total model height; `max` sits just under the slab above so the cut opens the floor.
     */
    floors: [
      { level: 0, label: "Ground floor", band: { min: 0.252, max: 0.487 } },
      { level: 1, label: "First floor", band: { min: 0.505, max: 0.749 } },
      { level: 2, label: "Second floor", band: { min: 0.767, max: 0.889 } },
    ],
    /**
     * Building footprint in the source model's units (metres). The GLB also contains the site
     * (pool, terraces, street), so the camera and apartment zones are framed on this box instead of the
     * whole scene. Measured from the upper floors: x 33.9–50.9 m, z 2.4–14.6 m. Set to null to use the full model.
     */
    footprint: { x: [33.9, 50.9], z: [2.4, 14.6] },
    /**
     * The supplied GLB lost its materials on export (every material is a black "fallback Material").
     * Until it is re-exported with materials, those surfaces get a neutral architectural finish chosen by
     * object name. Materials that come through correctly are left untouched.
     */
    materialFallback: {
      enabled: true,
      materialNames: ["fallback Material"],
      rules: [
        { match: "glass|glazing|window|vitr|xham", color: "#a9bcc6", roughness: 0.05, metalness: 0.1, opacity: 0.3 },
        { match: "pool water|water", color: "#4a95b5", roughness: 0.08, metalness: 0.1, opacity: 0.85 },
        { match: "green|grass|tree|plant|hedge|leaf", color: "#71905c", roughness: 0.95 },
        { match: "road|curbe|asphalt|sw_1", color: "#5d5d60", roughness: 0.95 },
        { match: "pool stone|pool concrete|outdoorslab|stone|tile", color: "#cfc7ba", roughness: 0.85 },
        { match: "metal|steel|ladder|canal|cylinder", color: "#8d9095", roughness: 0.35, metalness: 0.7 },
        { match: "screen", color: "#3b3936", roughness: 0.6, metalness: 0.2 },
        { match: "trio|drake|sitting|seat|chair|cord", color: "#8b7f71", roughness: 0.8 },
      ],
      default: { color: "#ebe7e1", roughness: 0.9 },
    },
    /** Default mesh mapping. Can be overridden from the admin dashboard (stored in Supabase). */
    meshMap: {
      apartments: {},
      floors: {},
    },
    /**
     * Indicative apartment zones on a floor plate, as [x0, z0, x1, z1] fractions of the building footprint
     * (x: left → right, z: back → front as seen from the default camera).
     * Used for clickable markers when the GLB has no per-apartment meshes. These are NOT surveyed
     * positions — calibrate them to the real floor plans.
     */
    zones: {
      A: [0.03, 0.03, 0.49, 0.97],
      B: [0.51, 0.03, 0.97, 0.97],
      C: [0.03, 0.03, 0.49, 0.97],
      D: [0.51, 0.03, 0.97, 0.97],
      PH01: [0.03, 0.03, 0.97, 0.97],
    },
    camera: {
      fov: 38,
      /** Default orbit view, relative to the building base centre (scene units). */
      home: { position: [30, 17, 36], target: [0, 10, 0] },
      minDistance: 6,
      maxDistance: 90,
    },
    /** Footprint of the schematic massing shown when building.glb is missing (scene units). */
    schematic: { width: 18, depth: 13 },
  },
};

export default gjakova;
