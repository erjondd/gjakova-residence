"use client";

import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlineOutlined";
import DownloadIcon from "@mui/icons-material/Download";
import MailOutlineIcon from "@mui/icons-material/MailOutlineOutlined";
import PhoneIcon from "@mui/icons-material/Phone";
import { Alert, Box, Button, Card, CardContent, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, Snackbar, Stack, TextField, Tooltip, Typography } from "@mui/material";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { deleteInquiry } from "@/app/admin/actions";
import type { Inquiry } from "@/types";

export default function InquiriesList({ inquiries, apartmentNames }: { inquiries: Inquiry[]; apartmentNames: Record<string, string> }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [toDelete, setToDelete] = useState<Inquiry | null>(null);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);

  const list = useMemo(
    () =>
      inquiries.filter((q) => {
        if (filter === "general" && q.apartmentId) return false;
        if (filter !== "all" && filter !== "general" && q.apartmentId !== filter) return false;
        const s = query.toLowerCase();
        return !s || [q.customerName, q.email, q.phone, q.message].some((v) => v?.toLowerCase().includes(s));
      }),
    [inquiries, filter, query],
  );

  const exportCsv = () => {
    const esc = (v: string | null | undefined) => `"${(v ?? "").replace(/"/g, '""')}"`;
    const rows = [["Date", "Name", "Email", "Phone", "Apartment", "Message"], ...list.map((q) => [q.createdAt, q.customerName, q.email, q.phone, q.apartmentId ? apartmentNames[q.apartmentId] ?? q.apartmentId : "General", q.message])];
    const blob = new Blob([rows.map((r) => r.map(esc).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `inquiries-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mb: 2 }}>
        <TextField size="small" placeholder="Search name, email, phone, message" value={query} onChange={(e) => setQuery(e.target.value)} sx={{ maxWidth: 360 }} />
        <TextField select size="small" value={filter} onChange={(e) => setFilter(e.target.value)} sx={{ minWidth: 220 }} label="Apartment">
          <MenuItem value="all">All inquiries</MenuItem>
          <MenuItem value="general">General inquiries</MenuItem>
          {Object.entries(apartmentNames).map(([id, name]) => (
            <MenuItem key={id} value={id}>
              {name}
            </MenuItem>
          ))}
        </TextField>
        <Box sx={{ flex: 1 }} />
        <Button variant="outlined" startIcon={<DownloadIcon />} onClick={exportCsv} disabled={!list.length}>
          Export CSV
        </Button>
      </Stack>

      {list.length === 0 ? (
        <Card>
          <CardContent>
            <Typography color="text.secondary">{inquiries.length ? "No inquiries match the filters." : "No inquiries yet."}</Typography>
          </CardContent>
        </Card>
      ) : (
        <Stack spacing={1.5}>
          {list.map((q) => (
            <Card key={q.id}>
              <CardContent>
                <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", gap: 1 }}>
                  <Box>
                    <Typography variant="h6">{q.customerName}</Typography>
                    <Stack direction="row" spacing={2} sx={{ flexWrap: "wrap", mt: 0.5 }}>
                      <Typography component="a" href={`mailto:${q.email}`} variant="body2" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, color: "text.primary" }}>
                        <MailOutlineIcon sx={{ fontSize: 16 }} /> {q.email}
                      </Typography>
                      {q.phone && (
                        <Typography component="a" href={`tel:${q.phone.replace(/\s/g, "")}`} variant="body2" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, color: "text.primary" }}>
                          <PhoneIcon sx={{ fontSize: 16 }} /> {q.phone}
                        </Typography>
                      )}
                    </Stack>
                  </Box>
                  <Stack direction="row" spacing={1} sx={{ alignItems: "flex-start" }}>
                    <Box sx={{ textAlign: { sm: "right" } }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {q.apartmentId ? apartmentNames[q.apartmentId] ?? q.apartmentId : "General inquiry"}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {new Date(q.createdAt).toLocaleString("en-GB")}
                      </Typography>
                    </Box>
                    <Tooltip title="Delete inquiry">
                      <IconButton size="small" onClick={() => setToDelete(q)} aria-label="Delete inquiry">
                        <DeleteOutlineIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </Stack>
                </Stack>
                {q.message && (
                  <Typography variant="body2" sx={{ mt: 1.5, whiteSpace: "pre-line", color: "text.secondary" }}>
                    {q.message}
                  </Typography>
                )}
              </CardContent>
            </Card>
          ))}
        </Stack>
      )}

      <Dialog open={!!toDelete} onClose={() => setToDelete(null)}>
        <DialogTitle>Delete this inquiry?</DialogTitle>
        <DialogContent>
          <Typography>The inquiry from {toDelete?.customerName} will be permanently deleted. This cannot be undone.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setToDelete(null)}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            disabled={pending}
            onClick={() => {
              const q = toDelete!;
              setToDelete(null);
              startTransition(async () => {
                const r = await deleteInquiry(q.id);
                setToast(r.ok ? { ok: true, text: "Inquiry deleted." } : { ok: false, text: r.error });
                if (r.ok) router.refresh();
              });
            }}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
      <Snackbar open={!!toast} autoHideDuration={4000} onClose={() => setToast(null)}>
        {toast ? (
          <Alert severity={toast.ok ? "success" : "error"} variant="filled" onClose={() => setToast(null)}>
            {toast.text}
          </Alert>
        ) : undefined}
      </Snackbar>
    </>
  );
}
