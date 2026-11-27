"use client";

import { Button, type ButtonProps } from "@mui/material";
import Link from "next/link";

/**
 * MUI Button rendered as a Next.js Link. Server Components cannot pass the Link
 * component as a prop, so they use this client wrapper instead.
 */
export default function LinkButton({ href, ...props }: Omit<ButtonProps, "href"> & { href: string }) {
  return <Button component={Link} href={href} {...props} />;
}
