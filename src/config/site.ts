import { client } from "@/clients";

/** Site-wide settings. Building-specific text and colours come from the client file (src/clients/<id>.ts). */
export const siteConfig = {
  name: client.brand.name,
  shortName: client.brand.shortName,
  brand: client.brand,
  tagline: client.tagline.en,
  description: client.description,
  currency: "EUR",
  locale: "en-GB",
  nav: [
    { label: "Home", href: "/" },
    { label: "The Building", href: "/building" },
    { label: "Apartments", href: "/apartments" },
    { label: "Location", href: "/#location" },
    { label: "Contact", href: "/contact" },
  ],
  contact: {
    email: process.env.NEXT_PUBLIC_SALES_EMAIL || "",
    phone: process.env.NEXT_PUBLIC_SALES_PHONE || "",
  },
  location: {
    city: client.location.city,
    country: client.location.country,
    /** Exact street address — shown only when configured. */
    address: process.env.NEXT_PUBLIC_SITE_ADDRESS || "",
    /** Map centre and sunlight simulation. */
    lat: client.location.lat,
    lng: client.location.lng,
  },
} as const;

export function formatPrice(value: number) {
  return new Intl.NumberFormat(siteConfig.locale, {
    style: "currency",
    currency: siteConfig.currency,
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatArea(value: number) {
  return `${new Intl.NumberFormat(siteConfig.locale, { maximumFractionDigits: 1 }).format(value)} m²`;
}
