"use client";

import ApartmentIcon from "@mui/icons-material/Apartment";
import DashboardIcon from "@mui/icons-material/Dashboard";
import LogoutIcon from "@mui/icons-material/Logout";
import MailIcon from "@mui/icons-material/MailOutlineOutlined";
import MenuIcon from "@mui/icons-material/Menu";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import ViewInArIcon from "@mui/icons-material/ViewInAr";
import { Box, Button, Drawer, IconButton, List, ListItemButton, ListItemIcon, ListItemText, Stack, Typography } from "@mui/material";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { signOut } from "@/app/admin/actions";
import { palette } from "@/components/providers/theme";
import { siteConfig } from "@/config/site";

const nav = [
  { href: "/admin", label: "Overview", icon: <DashboardIcon fontSize="small" /> },
  { href: "/admin/apartments", label: "Apartments", icon: <ApartmentIcon fontSize="small" /> },
  { href: "/admin/inquiries", label: "Inquiries", icon: <MailIcon fontSize="small" /> },
  { href: "/admin/building", label: "Building model", icon: <ViewInArIcon fontSize="small" /> },
];

const WIDTH = 248;

export default function AdminShell({ email, children }: { email?: string; children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const sidebar = (
    <Stack sx={{ height: "100%", bgcolor: palette.charcoal, color: "#fff", p: 2 }}>
      <Box sx={{ px: 1, py: 1.5 }}>
        {siteConfig.brand.kicker && (<Typography sx={{ fontSize: 9, letterSpacing: "0.38em", fontWeight: 600, color: palette.bronzeLight }}>{siteConfig.brand.kicker}</Typography>)}
        <Typography sx={{ fontFamily: "var(--font-display)", fontSize: 22, lineHeight: 1 }}>{siteConfig.shortName}</Typography>
        <Typography variant="caption" sx={{ opacity: 0.5 }}>
          Administration
        </Typography>
      </Box>
      <List sx={{ mt: 2 }}>
        {nav.map((n) => {
          const active = n.href === "/admin" ? pathname === "/admin" : pathname.startsWith(n.href);
          return (
            <ListItemButton
              key={n.href}
              component={Link}
              href={n.href}
              onClick={() => setOpen(false)}
              selected={active}
              sx={{ borderRadius: 1, mb: 0.5, "&.Mui-selected": { bgcolor: "rgba(168,131,90,0.22)" }, "&.Mui-selected:hover": { bgcolor: "rgba(168,131,90,0.3)" } }}
            >
              <ListItemIcon sx={{ color: active ? palette.bronzeLight : "rgba(255,255,255,0.6)", minWidth: 36 }}>{n.icon}</ListItemIcon>
              <ListItemText primary={n.label} slotProps={{ primary: { sx: { fontSize: 14, fontWeight: 600 } } }} />
            </ListItemButton>
          );
        })}
      </List>
      <Box sx={{ flex: 1 }} />
      <Button component={Link} href="/" target="_blank" color="inherit" endIcon={<OpenInNewIcon fontSize="small" />} sx={{ justifyContent: "flex-start", opacity: 0.75 }}>
        View website
      </Button>
      <Typography variant="caption" sx={{ px: 1, mt: 1, opacity: 0.5, wordBreak: "break-all" }}>
        {email}
      </Typography>
      <Box component="form" action={signOut}>
        <Button type="submit" color="inherit" startIcon={<LogoutIcon fontSize="small" />} sx={{ justifyContent: "flex-start", opacity: 0.75, width: "100%" }}>
          Sign out
        </Button>
      </Box>
    </Stack>
  );

  return (
    <Box sx={{ display: "flex", minHeight: "100vh", bgcolor: "#f3f1ed" }}>
      <Box component="aside" sx={{ width: WIDTH, flexShrink: 0, display: { xs: "none", md: "block" }, position: "sticky", top: 0, height: "100vh" }}>
        {sidebar}
      </Box>
      <Drawer open={open} onClose={() => setOpen(false)} slotProps={{ paper: { sx: { width: WIDTH } } }} sx={{ display: { md: "none" } }}>
        {sidebar}
      </Drawer>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Stack direction="row" sx={{ display: { md: "none" }, alignItems: "center", px: 2, py: 1, bgcolor: palette.charcoal, color: "#fff" }}>
          <IconButton color="inherit" onClick={() => setOpen(true)} aria-label="Open admin menu">
            <MenuIcon />
          </IconButton>
          <Typography sx={{ ml: 1, fontWeight: 600 }}>Admin</Typography>
        </Stack>
        <Box sx={{ p: { xs: 2, md: 4 }, maxWidth: 1280, mx: "auto" }}>{children}</Box>
      </Box>
    </Box>
  );
}
