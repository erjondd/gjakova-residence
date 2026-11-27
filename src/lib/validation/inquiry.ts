import { z } from "zod";

export const inquirySchema = z.object({
  customerName: z.string().trim().min(2, "v.name").max(120, "v.nameLong"),
  email: z.string().trim().email("v.email").max(200),
  phone: z
    .string()
    .trim()
    .min(6, "v.phone")
    .max(32, "v.phoneLong")
    .regex(/^[+()\d\s.-]+$/, "v.phoneChars"),
  apartmentId: z.string().trim().max(64).optional().or(z.literal("")),
  message: z.string().trim().max(2000, "v.message").optional().or(z.literal("")),
  /** Honeypot — must stay empty. */
  website: z.string().max(0).optional().or(z.literal("")),
});

export type InquiryInput = z.infer<typeof inquirySchema>;
