"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutlineOutlined";
import { Alert, Box, Button, CircularProgress, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useT } from "@/i18n/I18nProvider";
import { inquirySchema, type InquiryInput } from "@/lib/validation/inquiry";
import type { Apartment } from "@/types";

interface Props {
  apartments: Pick<Apartment, "id" | "apartmentNumber" | "name" | "floor" | "status">[];
  defaultApartmentId?: string | null;
  onSuccess?: () => void;
  dense?: boolean;
}

export default function InquiryForm({ apartments, defaultApartmentId, onSuccess, dense = false }: Props) {
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const { t, tMaybe, floor, status: statusText, locale } = useT();
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<InquiryInput>({
    resolver: zodResolver(inquirySchema),
    defaultValues: { customerName: "", email: "", phone: "", apartmentId: defaultApartmentId ?? "", message: "", website: "" },
  });

  const onSubmit = async (values: InquiryInput) => {
    setResult(null);
    try {
      const res = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const body = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!res.ok) {
        // validation errors come back as dictionary keys; other server messages are English
        const translated = tMaybe(body.error);
        throw new Error(translated && translated !== body.error ? translated : (locale === "en" && body.error) || t("inq.failed"));
      }
      setResult({ ok: true, message: t("inq.thanks") });
      reset({ customerName: "", email: "", phone: "", apartmentId: values.apartmentId, message: "", website: "" });
      onSuccess?.();
    } catch (err) {
      setResult({ ok: false, message: err instanceof Error ? err.message : t("inq.failed") });
    }
  };

  if (result?.ok) {
    return (
      <Stack spacing={2} sx={{ alignItems: "flex-start", py: 2 }} role="status">
        <CheckCircleOutlineIcon color="success" sx={{ fontSize: 40 }} />
        <Typography variant="h5">{t("inq.sent")}</Typography>
        <Typography color="text.secondary">{result.message}</Typography>
        <Button variant="outlined" onClick={() => setResult(null)}>
          {t("inq.another")}
        </Button>
      </Stack>
    );
  }

  const gap = dense ? 1.5 : 2;

  return (
    <Box component="form" noValidate onSubmit={handleSubmit(onSubmit)}>
      <Stack spacing={gap}>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap }}>
          <Controller
            name="customerName"
            control={control}
            render={({ field }) => <TextField {...field} label={t("inq.name")} autoComplete="name" required error={!!errors.customerName} helperText={tMaybe(errors.customerName?.message)} />}
          />
          <Controller
            name="email"
            control={control}
            render={({ field }) => <TextField {...field} type="email" label={t("inq.email")} autoComplete="email" required error={!!errors.email} helperText={tMaybe(errors.email?.message)} />}
          />
          <Controller
            name="phone"
            control={control}
            render={({ field }) => <TextField {...field} type="tel" label={t("inq.phone")} autoComplete="tel" required error={!!errors.phone} helperText={tMaybe(errors.phone?.message)} />}
          />
          <Controller
            name="apartmentId"
            control={control}
            render={({ field }) => (
              <TextField {...field} select label={t("inq.apartment")} error={!!errors.apartmentId} helperText={tMaybe(errors.apartmentId?.message)}>
                <MenuItem value="">{t("inq.general")}</MenuItem>
                {apartments.map((a) => (
                  <MenuItem key={a.id} value={a.id} disabled={a.status === "sold"}>
                    {a.apartmentNumber} · {a.name} · {floor(a.floor)}
                    {a.status !== "available" ? ` (${statusText(a.status)})` : ""}
                  </MenuItem>
                ))}
              </TextField>
            )}
          />
        </Box>
        <Controller
          name="message"
          control={control}
          render={({ field }) => (
            <TextField {...field} label={t("inq.message")} multiline minRows={dense ? 3 : 4} placeholder={t("inq.placeholder")} error={!!errors.message} helperText={tMaybe(errors.message?.message)} />
          )}
        />
        {/* Honeypot field for bots — hidden from people and assistive technology */}
        <Controller
          name="website"
          control={control}
          render={({ field }) => (
            <Box aria-hidden sx={{ position: "absolute", left: -9999, width: 1, height: 1, overflow: "hidden" }}>
              <input {...field} tabIndex={-1} autoComplete="off" />
            </Box>
          )}
        />
        {result && !result.ok && <Alert severity="error">{result.message}</Alert>}
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "center" }, justifyContent: "space-between" }}>
          <Typography variant="caption" color="text.secondary" sx={{ maxWidth: 380 }}>
            {t("inq.note")}
          </Typography>
          <Button type="submit" variant="contained" color="secondary" size="large" disabled={isSubmitting} startIcon={isSubmitting ? <CircularProgress size={16} color="inherit" /> : null}>
            {isSubmitting ? t("inq.sending") : t("inq.send")}
          </Button>
        </Stack>
      </Stack>
    </Box>
  );
}
