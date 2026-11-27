import type { Apartment, ApartmentStatus, Inquiry } from "@/types";

export interface ApartmentRow {
  id: string;
  apartment_number: string;
  name: string | null;
  unit_type: string | null;
  floor: number;
  area: number | string;
  bedrooms: number;
  bathrooms: number;
  price: number | string;
  status: ApartmentStatus;
  description: string | null;
  floor_plan_url: string | null;
  interior_model_url: string | null;
  gallery_urls: string[] | null;
  created_at: string;
  updated_at: string;
}

export interface InquiryRow {
  id: string;
  apartment_id: string | null;
  customer_name: string;
  email: string;
  phone: string | null;
  message: string | null;
  created_at: string;
}

export function rowToApartment(row: ApartmentRow): Apartment {
  return {
    id: row.id,
    apartmentNumber: row.apartment_number,
    name: row.name || `Apartment ${row.apartment_number}`,
    unitType: row.unit_type || "",
    floor: Number(row.floor),
    area: Number(row.area),
    bedrooms: Number(row.bedrooms),
    bathrooms: Number(row.bathrooms),
    price: Number(row.price),
    status: row.status,
    description: row.description || "",
    floorPlanUrl: row.floor_plan_url,
    interiorModelUrl: row.interior_model_url,
    galleryUrls: row.gallery_urls ?? [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function apartmentToRow(a: Apartment) {
  return {
    id: a.id,
    apartment_number: a.apartmentNumber,
    name: a.name,
    unit_type: a.unitType,
    floor: a.floor,
    area: a.area,
    bedrooms: a.bedrooms,
    bathrooms: a.bathrooms,
    price: a.price,
    status: a.status,
    description: a.description,
    floor_plan_url: a.floorPlanUrl,
    interior_model_url: a.interiorModelUrl,
    gallery_urls: a.galleryUrls,
  };
}

export function rowToInquiry(row: InquiryRow): Inquiry {
  return {
    id: row.id,
    apartmentId: row.apartment_id,
    customerName: row.customer_name,
    email: row.email,
    phone: row.phone,
    message: row.message,
    createdAt: row.created_at,
  };
}
