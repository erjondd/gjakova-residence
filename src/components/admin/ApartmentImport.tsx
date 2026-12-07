"use client";

import DownloadIcon from "@mui/icons-material/DownloadOutlined";
import UploadFileIcon from "@mui/icons-material/UploadFileOutlined";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { importApartments } from "@/app/admin/actions";
import { formatPrice } from "@/config/site";
import { CSV_TEMPLATE, parseApartmentsCsv, type ParsedImport } from "@/lib/import/apartmentsCsv";

/** "Import CSV" button and dialog: upload a spreadsheet export, preview it, then add or update the apartments. */
export default function ApartmentImport({ existingIds }: { existingIds: string[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [fileName, setFileName] = useState("");
  const [parsed, setParsed] = useState<ParsedImport | null>(null);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const existing = new Set(existingIds);
  const updates = parsed?.rows.filter((r) => existing.has(r.id)).length ?? 0;
  const additions = (parsed?.rows.length ?? 0) - updates;
  const canImport = !!parsed && parsed.rows.length > 0 && parsed.errors.length === 0 && !pending;

  const reset = () => {
    setFileName("");
    setParsed(null);
    setResult(null);
  };

  const onFile = async (file: File | undefined) => {
    setResult(null);
    if (!file) return;
    setFileName(file.name);
    setParsed(parseApartmentsCsv(await file.text()));
  };

  const downloadTemplate = () => {
    const url = URL.createObjectURL(new Blob([CSV_TEMPLATE], { type: "text/csv;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "apartments-template.csv" });
    a.click();
    URL.revokeObjectURL(url);
  };

  const runImport = () => {
    if (!parsed) return;
    startTransition(async () => {
      const res = await importApartments(parsed.rows, parsed.columns);
      if (res.ok) {
        setResult({ ok: true, text: res.message ?? "Imported." });
        setParsed(null);
        router.refresh();
      } else {
        setResult({ ok: false, text: res.error });
      }
    });
  };

  return (
    <>
      <Button variant="outlined" startIcon={<UploadFileIcon />} onClick={() => { reset(); setOpen(true); }}>
        Import CSV
      </Button>
      <Dialog open={open} onClose={() => !pending && setOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Import apartments from a spreadsheet</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 1.5 }}>
            In Excel, use <b>File → Save As → CSV</b>. Required columns: apartment_number, floor, area and price. Optional: id, name,
            unit_type, bedrooms, bathrooms, status (available, reserved, sold or e lirë, e rezervuar, e shitur) and description. Apartments
            with an existing ID are updated; the rest are added. Floor plans, galleries and 3D links are not changed.
          </Typography>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 2 }}>
            <Button component="label" variant="contained" startIcon={<UploadFileIcon />} disabled={pending}>
              Choose CSV file
              <input hidden type="file" accept=".csv,text/csv" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
            </Button>
            <Button startIcon={<DownloadIcon />} onClick={downloadTemplate}>
              Download template
            </Button>
          </Box>

          {result && <Alert severity={result.ok ? "success" : "error"} sx={{ mb: 2 }}>{result.text}</Alert>}

          {parsed && (
            <>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>
                {fileName}: {parsed.rows.length} valid row{parsed.rows.length === 1 ? "" : "s"}
                {parsed.rows.length > 0 && ` (${additions} new, ${updates} updated)`}
              </Typography>
              {parsed.errors.length > 0 && (
                <Alert severity="error" sx={{ mb: 2 }}>
                  Fix these lines in the file and choose it again:
                  <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                    {parsed.errors.slice(0, 15).map((e) => (
                      <li key={`${e.line}-${e.message}`}>Line {e.line}: {e.message}</li>
                    ))}
                    {parsed.errors.length > 15 && <li>…and {parsed.errors.length - 15} more</li>}
                  </Box>
                </Alert>
              )}
              {parsed.rows.length > 0 && (
                <Box sx={{ maxHeight: 320, overflow: "auto", border: 1, borderColor: "divider", borderRadius: 1 }}>
                  <Table size="small" stickyHeader>
                    <TableHead>
                      <TableRow>
                        {["ID", "Number", "Floor", "Area", "Bedrooms", "Price", "Status", ""].map((h) => <TableCell key={h}>{h}</TableCell>)}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {parsed.rows.map((r) => (
                        <TableRow key={r.id}>
                          <TableCell>{r.id}</TableCell>
                          <TableCell>{r.apartment_number}</TableCell>
                          <TableCell>{r.floor}</TableCell>
                          <TableCell>{r.area} m²</TableCell>
                          <TableCell>{r.bedrooms}</TableCell>
                          <TableCell>{formatPrice(r.price)}</TableCell>
                          <TableCell>{r.status}</TableCell>
                          <TableCell sx={{ color: "text.secondary" }}>{existing.has(r.id) ? "update" : "new"}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Box>
              )}
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} disabled={pending}>
            Close
          </Button>
          <Button variant="contained" onClick={runImport} disabled={!canImport}>
            {pending ? "Importing…" : `Import ${parsed?.rows.length ?? 0} apartments`}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
