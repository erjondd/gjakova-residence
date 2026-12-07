import type { Apartment, ApartmentStatus } from "@/types";
import { siteConfig } from "@/config/site";

/**
 * SAMPLE DATA — used whenever Supabase is not configured.
 * Areas and room counts follow the example unit types from the brief; prices and statuses are
 * illustrative only. Replace through the admin dashboard once Supabase is connected
 * (supabase/seed.sql contains the same records in SQL form).
 */
const unitTypes = [
  { code: "A", name: "Apartment A", area: 66, bedrooms: 1, bathrooms: 1 },
  { code: "B", name: "Apartment B", area: 76, bedrooms: 2, bathrooms: 1 },
  { code: "C", name: "Apartment C", area: 94, bedrooms: 2, bathrooms: 2 },
  { code: "D", name: "Apartment D", area: 88, bedrooms: 2, bathrooms: 2 },
] as const;

const penthouses = [
  { code: "PH01", name: "Penthouse PH01", area: 126, bedrooms: 3, bathrooms: 2 },
  { code: "PH02", name: "Penthouse PH02", area: 148, bedrooms: 3, bathrooms: 3 },
] as const;

const BASE_RATE = 1050; // EUR per m², illustrative
const PENTHOUSE_RATE = 1450;

const roundTo = (value: number, step: number) => Math.round(value / step) * step;

const floorNames = ["the ground floor", "the first floor", "the second floor"];

function describe(name: string, area: number, bedrooms: number, bathrooms: number, floor: number) {
  const bed = bedrooms === 1 ? "one bedroom" : `${bedrooms} bedrooms`;
  const bath = bathrooms === 1 ? "one bathroom" : `${bathrooms} bathrooms`;
  return `${name} on ${floorNames[floor] ?? `floor ${floor}`} of ${siteConfig.name}: ${area} m² with ${bed} and ${bath}. Detailed specifications, finishes and the final floor plan are available from the sales team.`;
}

/**
 * Illustrative split for the 3-storey ES-Home-04 model (ground, first and second floor).
 * The real unit layout is not known yet — replace these records (or the Supabase rows) with the actual units.
 */
const layout: Array<{ floor: number; type: (typeof unitTypes)[number] | (typeof penthouses)[number]; status: ApartmentStatus; penthouse?: boolean }> = [
  { floor: 0, type: unitTypes[0], status: "available" },
  { floor: 0, type: unitTypes[1], status: "reserved" },
  { floor: 1, type: unitTypes[2], status: "available" },
  { floor: 1, type: unitTypes[3], status: "sold" },
  { floor: 2, type: penthouses[0], status: "available", penthouse: true },
];

export const sampleApartments: Apartment[] = layout.map(({ floor, type: t, status, penthouse }): Apartment => ({
  id: penthouse ? t.code.toLowerCase() : `f${floor}-${t.code.toLowerCase()}`,
  apartmentNumber: t.code,
  name: t.name,
  unitType: t.code,
  floor,
  area: t.area,
  bedrooms: t.bedrooms,
  bathrooms: t.bathrooms,
  price: penthouse ? roundTo(t.area * PENTHOUSE_RATE, 1000) : roundTo(t.area * BASE_RATE * (1 + 0.015 * floor), 500),
  status,
  description: describe(t.name, t.area, t.bedrooms, t.bathrooms, floor),
  floorPlanUrl: null,
  interiorModelUrl: penthouse ? `/models/apartments/${t.code.toLowerCase()}.glb` : `/models/apartments/apartment-${t.code.toLowerCase()}.glb`,
  galleryUrls: [],
}));
