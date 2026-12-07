import gjakova from "./gjakova";
import type { ClientConfig } from "./types";

/**
 * Fictional building for sales demos. It reuses the Gjakova 3D model; the name, colours and location
 * show how the site looks for another client. Run with NEXT_PUBLIC_CLIENT=demo.
 */
const demo: ClientConfig = {
  id: "demo",
  brand: {
    name: "Demo Residence",
    shortName: "Demo Residence",
    kicker: "",
    heroTitle: ["Demo", "Residence"],
  },
  tagline: {
    en: "New apartments in the heart of Prishtina",
    sq: "Banesa të reja në zemër të Prishtinës",
  },
  description: "Explore Demo Residence in 3D: choose a floor and an apartment, ask the AI, and send an inquiry to the sales team.",
  location: {
    city: "Prishtina",
    country: "Kosovo",
    text: {
      en: "The residence is located in {city}, the capital of Kosovo.",
      sq: "Rezidenca ndodhet në {city}, kryeqytetin e Kosovës.",
    },
    lat: 42.6629,
    lng: 21.1655,
  },
  colors: { accent: "#3d7a74", accentLight: "#6fa8a1" },
  building: gjakova.building,
};

export default demo;
