import { Alert, Box, Typography } from "@mui/material";
import InquiriesList from "@/components/admin/InquiriesList";
import { requireAdmin } from "@/lib/auth/admin";
import { rowToInquiry, type InquiryRow } from "@/lib/supabase/mappers";

export const metadata = { title: "Inquiries" };

export default async function InquiriesPage() {
  const supabase = await requireAdmin();
  const [{ data, error }, { data: apts }] = await Promise.all([
    supabase.from("inquiries").select("*").order("created_at", { ascending: false }).limit(500),
    supabase.from("apartments").select("id, apartment_number, name"),
  ]);
  const inquiries = ((data ?? []) as InquiryRow[]).map(rowToInquiry);
  const names = Object.fromEntries((apts ?? []).map((a) => [a.id as string, `${a.apartment_number} · ${a.name}`]));
  return (
    <Box>
      <Typography variant="h3" sx={{ mb: 3 }}>
        Inquiries
      </Typography>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error.message}
        </Alert>
      )}
      <InquiriesList inquiries={inquiries} apartmentNames={names} />
    </Box>
  );
}
