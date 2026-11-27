export const siteConfig = {
  name: "The Gjakova Residence",
  shortName: "Gjakova Residence",
  tagline: "Contemporary living in the heart of Gjakova",
  description:
    "Explore The Gjakova Residence in 3D. Select a floor, choose an apartment, explore its interior and send a purchase inquiry to the sales team.",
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
    city: "Gjakova",
    country: "Kosovo",
    /** Exact street address — shown only when configured. */
    address: process.env.NEXT_PUBLIC_SITE_ADDRESS || "",
    /** Map centre. Defaults to Gjakova city centre; replace with the building's exact coordinates. */
    lat: 42.3803,
    lng: 20.4308,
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
