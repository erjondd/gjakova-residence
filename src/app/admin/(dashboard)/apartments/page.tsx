import LinkButton from "@/components/ui/LinkButton";
import AddIcon from "@mui/icons-material/Add";
import { Alert, Box, Stack, Typography } from "@mui/material";
import ApartmentImport from "@/components/admin/ApartmentImport";
import ApartmentsTable from "@/components/admin/ApartmentsTable";
import { requireAdmin } from "@/lib/auth/admin";
import { rowToApartment, type ApartmentRow } from "@/lib/supabase/mappers";

export const metadata = { title: "Apartments" };

export default async function AdminApartmentsPage() {
  const supabase = await requireAdmin();
  const { data, error } = await supabase.from("apartments").select("*").order("floor").order("apartment_number");
  const apartments = ((data ?? []) as ApartmentRow[]).map(rowToApartment);
  return (
    <Box>
      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 3 }}>
        <Typography variant="h3">Apartments</Typography>
        <Stack direction="row" spacing={1}>
          <ApartmentImport existingIds={apartments.map((a) => a.id)} />
          <LinkButton href="/admin/apartments/new" variant="contained" startIcon={<AddIcon />}>
            Add apartment
          </LinkButton>
        </Stack>
      </Stack>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error.message}
        </Alert>
      )}
      <ApartmentsTable apartments={apartments} />
    </Box>
  );
}
