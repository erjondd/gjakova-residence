"use client";

import { createTheme } from "@mui/material/styles";
import { client } from "@/clients";

export const palette = {
  charcoal: "#1c1c1e",
  charcoalSoft: "#2a2a2d",
  ink: "#121213",
  white: "#ffffff",
  ivory: "#f6f4f0",
  warmGrey: "#8b857e",
  warmGreyLight: "#e7e3dd",
  /** Accent colours come from the client file. */
  bronze: client.colors.accent,
  bronzeLight: client.colors.accentLight,
};

const display = "var(--font-display), 'Cormorant Garamond', Georgia, serif";
const body = "var(--font-body), 'Manrope', system-ui, -apple-system, Segoe UI, sans-serif";

export const theme = createTheme({
  cssVariables: true,
  palette: {
    mode: "light",
    primary: { main: palette.charcoal, contrastText: palette.white },
    secondary: { main: palette.bronze, light: palette.bronzeLight, contrastText: palette.white },
    background: { default: palette.ivory, paper: palette.white },
    text: { primary: palette.charcoal, secondary: "#5f5a54" },
    divider: "rgba(28,28,30,0.1)",
    success: { main: "#2e9d5b" },
    warning: { main: "#e08a1e" },
  },
  shape: { borderRadius: 4 },
  typography: {
    fontFamily: body,
    h1: { fontFamily: display, fontWeight: 500, letterSpacing: "-0.01em", lineHeight: 1.02 },
    h2: { fontFamily: display, fontWeight: 500, letterSpacing: "-0.01em", lineHeight: 1.08 },
    h3: { fontFamily: display, fontWeight: 500, lineHeight: 1.1 },
    h4: { fontFamily: display, fontWeight: 500 },
    h5: { fontFamily: display, fontWeight: 600 },
    h6: { fontWeight: 600, fontSize: "1rem", letterSpacing: "0.01em" },
    overline: { fontWeight: 600, letterSpacing: "0.22em", fontSize: "0.7rem", lineHeight: 2 },
    button: { textTransform: "none", fontWeight: 600, letterSpacing: "0.02em" },
    body1: { lineHeight: 1.7 },
    body2: { lineHeight: 1.6 },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 2, paddingInline: 22, paddingBlock: 10 },
        sizeSmall: { paddingInline: 14, paddingBlock: 6 },
      },
    },
    MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
    MuiCard: { defaultProps: { elevation: 0 }, styleOverrides: { root: { border: "1px solid rgba(28,28,30,0.08)" } } },
    MuiChip: { styleOverrides: { root: { fontWeight: 600, borderRadius: 2 } } },
    MuiTextField: { defaultProps: { variant: "outlined", fullWidth: true } },
    MuiTooltip: { styleOverrides: { tooltip: { backgroundColor: palette.charcoal, fontSize: 12 } } },
  },
});
