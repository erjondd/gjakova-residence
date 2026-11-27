import { Typography } from "@mui/material";
import { notFound } from "next/navigation";
import ApartmentForm from "@/components/admin/ApartmentForm";
import { requireAdmin } from "@/lib/auth/admin";
import { rowToApartment, type ApartmentRow } from "@/lib/supabase/mappers";

export const metadata = { title: "Edit apartment" };

export default async function EditApartmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await requireAdmin();
  const { data } = await supabase.from("apartments").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const apartment = rowToApartment(data as ApartmentRow);
  return (
    <>
      <Typography variant="h3" sx={{ mb: 3 }}>
        Edit {apartment.apartmentNumber}
      </Typography>
      <ApartmentForm apartment={apartment} />
    </>
  );
}
