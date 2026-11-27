import LinkButton from "@/components/ui/LinkButton";
import { Alert, Box, Card, CardContent, Stack, Typography } from "@mui/material";
import { statusColors, statusLabels } from "@/config/building";
import { formatPrice } from "@/config/site";
import { requireAdmin } from "@/lib/auth/admin";
import { rowToApartment, rowToInquiry, type ApartmentRow, type InquiryRow } from "@/lib/supabase/mappers";

export const metadata = { title: "Overview" };

export default async function AdminOverview() {
  const supabase = await requireAdmin();
  const [{ data: aptRows, error: aptErr }, { data: inqRows, count, error: inqErr }] = await Promise.all([
    supabase.from("apartments").select("*"),
    supabase.from("inquiries").select("*", { count: "exact" }).order("created_at", { ascending: false }).limit(5),
  ]);
  const apartments = ((aptRows ?? []) as ApartmentRow[]).map(rowToApartment);
  const inquiries = ((inqRows ?? []) as InquiryRow[]).map(rowToInquiry);
  const byStatus = (["available", "reserved", "sold"] as const).map((s) => ({ s, n: apartments.filter((a) => a.status === s).length }));
  const availableValue = apartments.filter((a) => a.status === "available").reduce((sum, a) => sum + a.price, 0);

  return (
    <Box>
      <Typography variant="h3" sx={{ mb: 3 }}>
        Overview
      </Typography>
      {(aptErr || inqErr) && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {aptErr?.message || inqErr?.message}
        </Alert>
      )}
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(5, 1fr)" }, gap: 2 }}>
        <Stat label="Apartments" value={String(apartments.length)} />
        {byStatus.map(({ s, n }) => (
          <Stat key={s} label={statusLabels[s]} value={String(n)} color={statusColors[s]} />
        ))}
        <Stat label="Inquiries" value={String(count ?? 0)} />
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
        Listed value of available apartments: <strong>{formatPrice(availableValue)}</strong>
      </Typography>

      <Card sx={{ mt: 4 }}>
        <CardContent>
          <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 2 }}>
            <Typography variant="h5">Latest inquiries</Typography>
            <LinkButton href="/admin/inquiries" size="small">
              View all
            </LinkButton>
          </Stack>
          {inquiries.length === 0 ? (
            <Typography color="text.secondary">No inquiries yet.</Typography>
          ) : (
            <Stack divider={<Box sx={{ borderTop: "1px solid", borderColor: "divider" }} />}>
              {inquiries.map((q) => (
                <Stack key={q.id} direction={{ xs: "column", sm: "row" }} sx={{ py: 1.5, justifyContent: "space-between", gap: 1 }}>
                  <Box>
                    <Typography sx={{ fontWeight: 600 }}>{q.customerName}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {q.email} · {q.phone}
                    </Typography>
                  </Box>
                  <Typography variant="body2" color="text.secondary">
                    {q.apartmentId ? `Apartment ${apartments.find((a) => a.id === q.apartmentId)?.apartmentNumber ?? q.apartmentId}` : "General"} · {new Date(q.createdAt).toLocaleString("en-GB")}
                  </Typography>
                </Stack>
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <Card>
      <CardContent>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          {color && <Box sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: color }} />}
          <Typography variant="body2" color="text.secondary">
            {label}
          </Typography>
        </Stack>
        <Typography sx={{ fontFamily: "var(--font-display)", fontSize: 40, lineHeight: 1.1 }}>{value}</Typography>
      </CardContent>
    </Card>
  );
}
