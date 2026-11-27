import { z } from "zod";

const optionalUrl = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => v === "" || v.startsWith("/") || /^https?:\/\//.test(v), "Use an absolute URL or a path starting with /")
  .transform((v) => (v === "" ? null : v))
  .nullable();

export const apartmentSchema = z.object({
  id: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9-]{0,62}$/, "Lowercase letters, numbers and dashes only (e.g. f3-b)."),
  apartmentNumber: z.string().trim().min(1, "Required").max(20),
  name: z.string().trim().min(1, "Required").max(80),
  unitType: z.string().trim().max(20),
  floor: z.coerce.number().int().min(0).max(199),
  area: z.coerce.number().positive("Must be greater than 0").max(10000),
  bedrooms: z.coerce.number().int().min(0).max(20),
  bathrooms: z.coerce.number().int().min(0).max(20),
  price: z.coerce.number().min(0).max(100_000_000),
  status: z.enum(["available", "reserved", "sold"]),
  description: z.string().trim().max(5000),
  floorPlanUrl: optionalUrl,
  interiorModelUrl: optionalUrl,
  galleryUrls: z.array(z.string().trim().min(1).max(1000)).max(40),
});

export type ApartmentFormInput = z.input<typeof apartmentSchema>;
export type ApartmentFormValues = z.output<typeof apartmentSchema>;

export const meshMapSchema = z.object({
  apartments: z.record(z.string(), z.array(z.string())).default({}),
  floors: z.record(z.string(), z.array(z.string())).default({}),
});
