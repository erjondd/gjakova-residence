import { Box, Container, Typography } from "@mui/material";
import type { Metadata } from "next";
import Link from "next/link";
import LoginForm from "@/components/admin/LoginForm";
import SetupNotice from "@/components/admin/SetupNotice";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = { title: "Admin sign in", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const safeNext = next && next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin";
  return (
    <Box sx={{ minHeight: "100vh", display: "grid", placeItems: "center", bgcolor: "#151516", px: 2 }}>
      <Container maxWidth="xs" disableGutters>
        <Box sx={{ textAlign: "center", mb: 3, color: "#fff" }}>
          {siteConfig.brand.kicker && (<Typography sx={{ fontSize: 10, letterSpacing: "0.38em", fontWeight: 600, color: "secondary.light" }}>{siteConfig.brand.kicker}</Typography>)}
          <Typography variant="h4">{siteConfig.shortName}</Typography>
          <Typography variant="overline" sx={{ color: "rgba(255,255,255,0.6)" }}>
            Administration
          </Typography>
        </Box>
        <Box sx={{ bgcolor: "background.paper", borderRadius: 1.5, p: 4 }}>{isSupabaseConfigured ? <LoginForm next={safeNext} /> : <SetupNotice compact />}</Box>
        <Box sx={{ textAlign: "center", mt: 3 }}>
          <Link href="/" style={{ color: "rgba(255,255,255,0.6)", fontSize: 14 }}>
            ← Back to the website
          </Link>
        </Box>
      </Container>
    </Box>
  );
}
