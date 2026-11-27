import { Box, Button, Container, Typography } from "@mui/material";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import SetupNotice from "@/components/admin/SetupNotice";
import { getAdminContext } from "@/lib/auth/admin";
import { signOut } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin" }, robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getAdminContext();

  if (ctx.status === "not-configured") {
    return (
      <Container maxWidth="sm" sx={{ py: 12 }}>
        <Typography variant="h3" sx={{ mb: 3 }}>
          Admin dashboard
        </Typography>
        <SetupNotice />
      </Container>
    );
  }
  if (ctx.status === "signed-out") redirect("/admin/login");
  if (ctx.status === "forbidden") {
    return (
      <Container maxWidth="sm" sx={{ py: 12 }}>
        <Typography variant="h3">Access denied</Typography>
        <Typography color="text.secondary" sx={{ my: 2 }}>
          {ctx.email} is signed in but is not an administrator. Ask an existing administrator to add this account to <code>admin_users</code>.
        </Typography>
        <Box component="form" action={signOut}>
          <Button type="submit" variant="contained">
            Sign out
          </Button>
        </Box>
      </Container>
    );
  }

  return <AdminShell email={ctx.email}>{children}</AdminShell>;
}
