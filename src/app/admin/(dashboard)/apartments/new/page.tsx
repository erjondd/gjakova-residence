import { Typography } from "@mui/material";
import ApartmentForm from "@/components/admin/ApartmentForm";

export const metadata = { title: "Add apartment" };

export default function NewApartmentPage() {
  return (
    <>
      <Typography variant="h3" sx={{ mb: 3 }}>
        Add apartment
      </Typography>
      <ApartmentForm />
    </>
  );
}
