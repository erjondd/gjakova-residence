import "server-only";

import nodemailer from "nodemailer";
import { formatArea, formatPrice, siteConfig } from "@/config/site";
import { getApartment } from "@/lib/data/apartments";

/**
 * Emails the sales team when a visitor sends an inquiry, so leads are answered quickly.
 * Works with any SMTP provider (Gmail app password, Microsoft 365, the hosting company's mail server).
 * Off unless SMTP_HOST and INQUIRY_NOTIFY_TO are set; a failed email never blocks the inquiry itself.
 */

export interface InquiryForEmail {
  apartment_id: string | null;
  customer_name: string;
  email: string;
  phone: string | null;
  message: string | null;
}

export const inquiryEmailEnabled = () => Boolean(process.env.SMTP_HOST && process.env.INQUIRY_NOTIFY_TO);

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function sendInquiryEmail(inquiry: InquiryForEmail, siteUrl: string) {
  if (!inquiryEmailEnabled()) return;
  try {
    const apartment = inquiry.apartment_id ? await getApartment(inquiry.apartment_id) : null;
    const aptLine = apartment
      ? `${apartment.name} (floor ${apartment.floor}, ${formatArea(apartment.area)}, ${formatPrice(apartment.price)}, ${apartment.status})`
      : "General inquiry (no apartment selected)";

    const lines: [string, string][] = [
      ["Name", inquiry.customer_name],
      ["Email", inquiry.email],
      ["Phone", inquiry.phone || "—"],
      ["Apartment", aptLine],
      ["Message", inquiry.message || "—"],
    ];
    const adminUrl = `${siteUrl.replace(/\/+$/, "")}/admin/inquiries`;

    const port = Number(process.env.SMTP_PORT || 587);
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
    });

    await transport.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: process.env.INQUIRY_NOTIFY_TO,
      // "Reply" in the mail app goes straight to the customer.
      replyTo: inquiry.email,
      subject: `New inquiry: ${apartment ? apartment.name : "general"} · ${inquiry.customer_name} · ${siteConfig.shortName}`,
      text: `${lines.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nAll inquiries: ${adminUrl}`,
      html: `<h2 style="font-family:sans-serif">New inquiry · ${esc(siteConfig.name)}</h2>
<table style="font-family:sans-serif;font-size:14px;border-collapse:collapse">
${lines.map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#666;vertical-align:top">${k}</td><td style="padding:4px 0;white-space:pre-wrap">${esc(v)}</td></tr>`).join("\n")}
</table>
<p style="font-family:sans-serif;font-size:14px">Reply to this email to answer the customer, or <a href="${esc(adminUrl)}">open all inquiries</a>.</p>`,
    });
  } catch (err) {
    console.error("[inquiries] notification email failed:", err);
  }
}
