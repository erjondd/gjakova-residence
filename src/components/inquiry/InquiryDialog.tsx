"use client";

import CloseIcon from "@mui/icons-material/Close";
import { Dialog, DialogContent, DialogTitle, IconButton, Typography } from "@mui/material";
import { useT } from "@/i18n/I18nProvider";
import type { Apartment } from "@/types";
import InquiryForm from "./InquiryForm";

export default function InquiryDialog({
  open,
  onClose,
  apartments,
  apartmentId,
  container,
}: {
  open: boolean;
  onClose: () => void;
  apartments: Apartment[];
  apartmentId?: string | null;
  /** Mount inside this element (needed while the 3D viewer is fullscreen). */
  container?: () => HTMLElement | null;
}) {
  const apt = apartments.find((a) => a.id === apartmentId);
  const { t } = useT();
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth container={container}>
      <DialogTitle sx={{ pr: 6 }}>
        <Typography variant="overline" color="secondary" component="div">
          {t("inq.dialogOver")}
        </Typography>
        <Typography variant="h4" component="div">
          {apt ? `${apt.name} · ${apt.apartmentNumber}` : t("inq.dialogTitle")}
        </Typography>
        <IconButton onClick={onClose} sx={{ position: "absolute", right: 12, top: 12 }} aria-label={t("common.close")}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        <InquiryForm apartments={apartments} defaultApartmentId={apartmentId} dense />
      </DialogContent>
    </Dialog>
  );
}
