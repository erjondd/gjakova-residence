"use client";

import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import { Box, Button, IconButton, Paper, Stack, TextField, Tooltip, Typography } from "@mui/material";
import { useMemo, useState } from "react";

/**
 * Developer/admin helper: lists the object names found in building.glb so they can be
 * mapped to apartment IDs and floors (config/building.ts or Admin → Building model).
 */
export default function ModelInspector({ open, onToggle, names, mapped }: { open: boolean; onToggle: () => void; names: string[]; mapped: string[] }) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => names.filter((n) => n.toLowerCase().includes(query.toLowerCase())), [names, query]);

  return (
    <Box sx={{ position: "absolute", left: 16, bottom: 16, zIndex: 7, maxWidth: "calc(100% - 32px)" }}>
      {!open ? (
        <Button variant="contained" size="small" onClick={onToggle}>
          Model inspector ({names.length})
        </Button>
      ) : (
        <Paper sx={{ width: 340, maxWidth: "100%", p: 2, maxHeight: "60vh", display: "flex", flexDirection: "column" }}>
          <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", mb: 1 }}>
            <Typography variant="h6">Model inspector</Typography>
            <Button size="small" onClick={onToggle}>
              Close
            </Button>
          </Stack>
          <Typography variant="caption" color="text.secondary" sx={{ mb: 1 }}>
            {names.length} named objects · {mapped.length} apartments mapped. Use these names in the mesh mapping.
          </Typography>
          <TextField size="small" placeholder="Filter names" value={query} onChange={(e) => setQuery(e.target.value)} sx={{ mb: 1 }} />
          <Box sx={{ overflow: "auto", flex: 1, fontFamily: "ui-monospace, monospace", fontSize: 12 }}>
            {filtered.map((n) => (
              <Stack key={n} direction="row" sx={{ alignItems: "center", justifyContent: "space-between", py: 0.25, borderBottom: "1px solid", borderColor: "divider" }}>
                <span style={{ wordBreak: "break-all" }}>{n}</span>
                <Tooltip title="Copy">
                  <IconButton size="small" onClick={() => navigator.clipboard?.writeText(n)} aria-label={`Copy ${n}`}>
                    <ContentCopyIcon sx={{ fontSize: 14 }} />
                  </IconButton>
                </Tooltip>
              </Stack>
            ))}
          </Box>
        </Paper>
      )}
    </Box>
  );
}
