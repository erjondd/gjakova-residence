export type ApartmentStatus = "available" | "reserved" | "sold";

export const APARTMENT_STATUSES: ApartmentStatus[] = ["available", "reserved", "sold"];

export interface Apartment {
  /** Stable identifier, also used in URLs (/apartments/[id]) and in 3D mesh mappings. */
  id: string;
  /** Number shown to customers, e.g. "3B" or "PH01". */
  apartmentNumber: string;
  /** Display name, e.g. "Apartment B" or "Penthouse PH01". */
  name: string;
  /** Layout code used to find the apartment's indicative zone on the floor plate (A, B, C, D, PH01 ...). */
  unitType: string;
  floor: number;
  /** Net area in m². */
  area: number;
  bedrooms: number;
  bathrooms: number;
  /** Price in EUR. */
  price: number;
  status: ApartmentStatus;
  description: string;
  floorPlanUrl: string | null;
  interiorModelUrl: string | null;
  galleryUrls: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface Inquiry {
  id: string;
  apartmentId: string | null;
  customerName: string;
  email: string;
  phone: string | null;
  message: string | null;
  createdAt: string;
}

/** Normalised footprint rectangle inside the building's bounding box: [x0, z0, x1, z1] in 0..1. */
export type ZoneRect = [number, number, number, number];

export interface FloorDefinition {
  level: number;
  label: string;
  /** Optional manual vertical band as fractions (0..1) of the model height. */
  band?: { min: number; max: number };
}

export interface MeshMapping {
  /** apartment id -> mesh/object names inside building.glb */
  apartments: Record<string, string[]>;
  /** floor level -> mesh/object names inside building.glb */
  floors: Record<string, string[]>;
}

export interface BuildingSettings {
  modelUrl: string;
  meshMap: MeshMapping;
}
