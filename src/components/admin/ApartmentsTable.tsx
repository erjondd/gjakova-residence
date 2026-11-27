"use client";

import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlineOutlined";
import EditIcon from "@mui/icons-material/Edit";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import SaveIcon from "@mui/icons-material/Save";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteApartment, quickUpdateApartment, type ActionResult } from "@/app/admin/actions";
import { statusColors, statusLabels } from "@/config/building";
import { formatArea } from "@/config/site";
import { APARTMENT_STATUSES, type Apartment, type ApartmentStatus } from "@/types";

export default function ApartmentsTable({ apartments }: { apartments: Apartment[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);
  const [toDelete, setToDelete] = useState<Apartment | null>(null);

  const run = (fn: () => Promise<ActionResult>, success: string) =>
    startTransition(async () => {
      const res = await fn();
      setToast(res.ok ? { ok: true, text: success } : { ok: false, text: res.error });
      if (res.ok) router.refresh();
    });

  if (!apartments.length) {
    return (
      <Paper sx={{ p: 4, textAlign: "center" }}>
        <Typography color="text.secondary">No apartments yet. Add one, or run supabase/seed.sql to import the sample listing.</Typography>
      </Paper>
    );
  }

  return (
    <>
      <TableContainer component={Paper} sx={{ border: "1px solid", borderColor: "divider" }}>
        <Table size="small" sx={{ minWidth: 860 }}>
          <TableHead>
            <TableRow>
              <TableCell>No.</TableCell>
              <TableCell>Name</TableCell>
              <TableCell align="right">Floor</TableCell>
              <TableCell align="right">Area</TableCell>
              <TableCell align="right">Bd / Ba</TableCell>
              <TableCell>Price (EUR)</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {apartments.map((a) => {
              const draft = prices[a.id];
              const dirty = draft != null && Number(draft) !== a.price;
              return (
                <TableRow key={a.id} hover>
                  <TableCell sx={{ fontWeight: 700 }}>{a.apartmentNumber}</TableCell>
                  <TableCell>
                    {a.name}
                    <Typography variant="caption" sx={{ display: "block", color: "text.secondary" }}>
                      {a.id}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">{a.floor}</TableCell>
                  <TableCell align="right">{formatArea(a.area)}</TableCell>
                  <TableCell align="right">
                    {a.bedrooms} / {a.bathrooms}
                  </TableCell>
                  <TableCell sx={{ minWidth: 190 }}>
                    <TextField
                      size="small"
                      type="number"
                      value={draft ?? String(a.price)}
                      onChange={(e) => setPrices((p) => ({ ...p, [a.id]: e.target.value }))}
                      slotProps={{
                        htmlInput: { min: 0, step: 500, "aria-label": `Price of ${a.apartmentNumber}` },
                        input: {
                          endAdornment: dirty ? (
                            <InputAdornment position="end">
                              <IconButton
                                size="small"
                                disabled={pending || !(Number(draft) >= 0)}
                                onClick={() =>
                                  run(async () => {
                                    const r = await quickUpdateApartment(a.id, { price: Number(draft) });
                                    if (r.ok) setPrices(({ [a.id]: _omit, ...rest }) => rest);
                                    return r;
                                  }, `Price of ${a.apartmentNumber} updated.`)
                                }
                                aria-label="Save price"
                              >
                                <SaveIcon fontSize="small" />
                              </IconButton>
                            </InputAdornment>
                          ) : undefined,
                        },
                      }}
                    />
                  </TableCell>
                  <TableCell>
                    <Select
                      size="small"
                      value={a.status}
                      disabled={pending}
                      onChange={(e) => run(() => quickUpdateApartment(a.id, { status: e.target.value as ApartmentStatus }), `${a.apartmentNumber} marked as ${statusLabels[e.target.value as ApartmentStatus].toLowerCase()}.`)}
                      inputProps={{ "aria-label": `Status of ${a.apartmentNumber}` }}
                      sx={{ minWidth: 140 }}
                      renderValue={(v) => (
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                          <Box sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: statusColors[v] }} />
                          {statusLabels[v]}
                        </Box>
                      )}
                    >
                      {APARTMENT_STATUSES.map((s) => (
                        <MenuItem key={s} value={s}>
                          {statusLabels[s]}
                        </MenuItem>
                      ))}
                    </Select>
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                    <Tooltip title="View on website">
                      <IconButton component={Link} href={`/apartments/${a.id}`} target="_blank" size="small" aria-label="View on website">
                        <OpenInNewIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Edit">
                      <IconButton component={Link} href={`/admin/apartments/${a.id}`} size="small" aria-label={`Edit ${a.apartmentNumber}`}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <IconButton size="small" onClick={() => setToDelete(a)} aria-label={`Delete ${a.apartmentNumber}`}>
                        <DeleteOutlineIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={!!toDelete} onClose={() => setToDelete(null)}>
        <DialogTitle>Delete apartment {toDelete?.apartmentNumber}?</DialogTitle>
        <DialogContent>
          <Typography>This permanently removes the apartment from the website. Inquiries linked to it are kept but lose the apartment reference. This cannot be undone.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setToDelete(null)}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            disabled={pending}
            onClick={() => {
              const a = toDelete!;
              setToDelete(null);
              run(() => deleteApartment(a.id), `Apartment ${a.apartmentNumber} deleted.`);
            }}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={!!toast} autoHideDuration={4000} onClose={() => setToast(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
        {toast ? (
          <Alert severity={toast.ok ? "success" : "error"} onClose={() => setToast(null)} variant="filled">
            {toast.text}
          </Alert>
        ) : undefined}
      </Snackbar>
    </>
  );
}
