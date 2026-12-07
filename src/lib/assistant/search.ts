import { z } from "zod";
import { APARTMENT_STATUSES, type Apartment } from "@/types";

/**
 * Search criteria the AI assistant extracts from a visitor's request.
 * Every field is nullable: null means "no constraint". The search itself always runs
 * on real apartment data (server and browser), so the assistant can never invent units.
 */
export const apartmentFiltersSchema = z.object({
  minBedrooms: z.number().int().nullable(),
  maxBedrooms: z.number().int().nullable(),
  minBathrooms: z.number().int().nullable(),
  minArea: z.number().nullable(),
  maxArea: z.number().nullable(),
  minPrice: z.number().nullable(),
  maxPrice: z.number().nullable(),
  floors: z.array(z.number().int()).nullable(),
  statuses: z.array(z.enum(APARTMENT_STATUSES as [Apartment["status"], ...Apartment["status"][]])).nullable(),
  sort: z.enum(["price_asc", "price_desc", "area_desc", "floor_desc"]).nullable(),
});

export type ApartmentFilters = z.infer<typeof apartmentFiltersSchema>;
export type FilterKey = keyof ApartmentFilters;

export const EMPTY_FILTERS: ApartmentFilters = {
  minBedrooms: null,
  maxBedrooms: null,
  minBathrooms: null,
  minArea: null,
  maxArea: null,
  minPrice: null,
  maxPrice: null,
  floors: null,
  statuses: null,
  sort: null,
};

const sorters: Record<NonNullable<ApartmentFilters["sort"]>, (a: Apartment, b: Apartment) => number> = {
  price_asc: (a, b) => a.price - b.price,
  price_desc: (a, b) => b.price - a.price,
  area_desc: (a, b) => b.area - a.area,
  floor_desc: (a, b) => b.floor - a.floor,
};

/** Applies the filters to real apartment records. Pure, so the browser can re-run it when a filter is removed. */
export function searchApartments(apartments: Apartment[], f: ApartmentFilters): Apartment[] {
  const out = apartments.filter(
    (a) =>
      (f.minBedrooms == null || a.bedrooms >= f.minBedrooms) &&
      (f.maxBedrooms == null || a.bedrooms <= f.maxBedrooms) &&
      (f.minBathrooms == null || a.bathrooms >= f.minBathrooms) &&
      (f.minArea == null || a.area >= f.minArea) &&
      (f.maxArea == null || a.area <= f.maxArea) &&
      (f.minPrice == null || a.price >= f.minPrice) &&
      (f.maxPrice == null || a.price <= f.maxPrice) &&
      (!f.floors?.length || f.floors.includes(a.floor)) &&
      (!f.statuses?.length || f.statuses.includes(a.status)),
  );
  return f.sort ? out.sort(sorters[f.sort]) : out;
}

/**
 * Removes filters that cannot narrow the search, e.g. "price up to €183,000" when that is the most expensive unit,
 * or every floor of the building. Models (small local ones especially) like to fill these in; they change nothing
 * but clutter the chips the visitor has to review.
 */
export function normalizeFilters(f: ApartmentFilters, apartments: Apartment[]): ApartmentFilters {
  if (!apartments.length) return f;
  const min = (pick: (a: Apartment) => number) => Math.min(...apartments.map(pick));
  const max = (pick: (a: Apartment) => number) => Math.max(...apartments.map(pick));
  const atMost = (v: number | null, limit: number) => (v != null && v <= limit ? null : v);
  const atLeast = (v: number | null, limit: number) => (v != null && v >= limit ? null : v);
  const floors = new Set(apartments.map((a) => a.floor));
  const coversAll = <T,>(values: T[] | null, all: Iterable<T>) => (values && [...all].every((v) => values.includes(v)) ? null : values);

  return {
    ...f,
    minBedrooms: atMost(f.minBedrooms, min((a) => a.bedrooms)),
    maxBedrooms: atLeast(f.maxBedrooms, max((a) => a.bedrooms)),
    minBathrooms: atMost(f.minBathrooms, min((a) => a.bathrooms)),
    minArea: atMost(f.minArea, min((a) => a.area)),
    maxArea: atLeast(f.maxArea, max((a) => a.area)),
    minPrice: atMost(f.minPrice, min((a) => a.price)),
    maxPrice: atLeast(f.maxPrice, max((a) => a.price)),
    floors: f.floors?.length ? coversAll(f.floors, floors) : null,
    statuses: f.statuses?.length ? coversAll(f.statuses, APARTMENT_STATUSES) : null,
  };
}

/** Returns the filters with one criterion cleared (used by the removable chips). */
export function clearFilter(f: ApartmentFilters, key: FilterKey): ApartmentFilters {
  return { ...f, [key]: null };
}

/** Keys that currently constrain the search, in display order. */
export function activeFilterKeys(f: ApartmentFilters): FilterKey[] {
  return (Object.keys(EMPTY_FILTERS) as FilterKey[]).filter((k) => {
    const v = f[k];
    return Array.isArray(v) ? v.length > 0 : v != null;
  });
}
