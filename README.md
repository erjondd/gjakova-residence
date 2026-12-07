Vercel link: https://gjakova-residence.vercel.app/

# The Gjakova Residence — Interactive 3D Real Estate Platform

Next.js (App Router) · TypeScript · React Three Fiber / three.js / drei · MUI · Supabase · React Hook Form + Zod

Visitors can rotate the building in 3D, isolate a floor, pick an apartment, view its specifications and interior,
and send a purchase / reservation inquiry. Administrators manage apartments, prices, availability, media,
the building model and inquiries from a protected dashboard.

> This is an inquiry and reservation-request platform. It does not take payments or transfer property.

---

## Quick start

```bash
npm install          # also copies the Draco decoder to public/draco
npm run dev          # http://localhost:3000
```

Without any configuration the site runs on **sample data** (`src/data/sample-apartments.ts`) and shows a
clearly labelled **schematic massing** until `public/models/building.glb` exists. Inquiries are saved to
`.data/inquiries.json` in development when Supabase is not configured.

| Route                        | What it is                                                                               |
| ---------------------------- | ---------------------------------------------------------------------------------------- |
| `/`                          | Landing page: 3D hero, intro + statistics, featured apartments, location, inquiry form   |
| `/building`                  | Full-screen 3D explorer (floor selector, apartment selector, info panel, inquiry dialog) |
| `/building?floor=3&apt=f3-b` | Deep link to a floor / apartment                                                         |
| `/building?inspect=1`        | Same, plus the **model inspector** listing every object name in the GLB                  |
| `/apartments`                | Filterable list (status, floor, bedrooms, sort)                                          |
| `/apartments/[id]`           | Apartment page: specs, price, 3D interior, floor plan, gallery, inquiry form             |
| `/contact`                   | Inquiry form (`?apartment=f3-b` preselects an apartment)                                 |
| `/admin`                     | Admin dashboard (Supabase auth)                                                          |

---

## 1. The building model

Put the model at **`public/models/building.glb`** (or set `NEXT_PUBLIC_BUILDING_MODEL_URL`, or upload it in
**Admin → Building model**, which stores it in Supabase Storage).

The model is never modified. In the browser it is cloned, its materials are cloned, and it is scaled so that its
height equals `buildingConfig.normalizedHeight` with the base centred at the origin.

### Floor isolation — two techniques

All settings live in [`src/config/building.ts`](src/config/building.ts).

1. **Clipping (default, works with any single-mesh GLB).** Floors are vertical _bands_ expressed as fractions of the
   model height. `verticalLayout.bottomOffset` is the part below the first listed floor (ground floor/lobby),
   `topOffset` the roof/parapet; the floors in between are split evenly. When a floor is selected, everything above
   it is cut away with a clipping plane and shown as a faint ghost. If storey heights differ, give a floor an explicit
   `band: { min, max }`.
2. **Mesh mapping (when the GLB has separately named objects).** Open `/building?inspect=1`, copy object names
   and map them in Admin → Building model (or `buildingConfig.meshMap`):

   ```json
   {
     "apartments": { "f1-a": ["Apt_1A"], "ph01": ["Penthouse_01"] },
     "floors": { "1": ["Level_01"], "7": ["Level_07"] }
   }
   ```

   Mapped floors are isolated by ghosting objects of the floors above (no clipping). Mapped apartments are tinted by
   status and become directly clickable.

Apartments **without** a mesh mapping are shown as translucent, clickable **indicative zones**
(`buildingConfig.zones`, keyed by the apartment's _layout code_ — A, B, C, D, PH01, PH02 — as fractions of the
footprint). **These zones are placeholders: calibrate them against the real floor plans** (or switch to mesh mapping)
before going live.

### Current model: ES-Home-04

Three web versions of `ES-Home-04.glb` (158 MB, 10.3 M triangles) are served, each replacing the previous one
once it has loaded:

| File | Size | Use | Tolerance |
| --- | --- | --- | --- |
| `building-preview.glb` | 1.5 MB | shown instantly | coarse, merged |
| `building.glb` | 5.3 MB | standard, phones and tablets | 0.06 % of object size |
| `building-hd.glb` | 12.5 MB | desktops with good performance, loaded in the background | 0.01 % (near-lossless) |

The HD step is skipped on touch devices, on the scroll story and whenever the adaptive quality drops.
Most of the original size is extremely dense furniture (one outdoor chair alone has 536k vertices), not architecture.

```bash
# standard
npx gltf-transform optimize ES-Home-04.glb public/models/building.glb --compress meshopt   --simplify true --simplify-ratio 0.12 --simplify-error 0.0006 --texture-compress false   --instance true --join false --flatten false --palette false
# HD
npx gltf-transform optimize ES-Home-04.glb public/models/building-hd.glb --compress meshopt   --simplify true --simplify-ratio 0.5 --simplify-error 0.0001 --texture-compress false   --instance true --join false --flatten false --palette false
# preview
npx gltf-transform optimize ES-Home-04.glb public/models/building-preview.glb --compress meshopt   --simplify true --simplify-ratio 0.004 --simplify-error 0.03 --texture-compress false   --instance true --join true --flatten true --palette false
```

Calibration measured from the model's slabs (Y-up, metres): ground-floor slab 1.6 m, first floor 4.5 m,
second floor 7.5 m, roof from ~8.9 m; the building core spans x 33.9–50.9 m, z 2.4–14.6 m within a site that also
contains the pool, terraces and street. These values are in `src/config/building.ts` (`floors[].band`, `footprint`).

**The source file lost its materials on export** — every material is a black `fallback Material`. The viewer gives
those surfaces a neutral architectural finish by object name (`materialFallback`); re-export with materials
(and textures) from the modelling tool and the original materials are used automatically.

### Calibration checklist

1. Add the GLB and open `/building?inspect=1`.
2. Select each floor; adjust `verticalLayout` / per-floor `band` until the cut lands just under the slab above.
3. Adjust `zones` (or add a mesh mapping) so each apartment marker sits on the right unit.
4. Optionally tweak `camera.home`.

### Performance

- Compress the model, e.g. `npx @gltf-transform/cli optimize building.glb building.glb --compress draco --texture-compress webp`.
  Draco and Meshopt are both supported (the Draco decoder is served locally from `/draco/`).
- Aim for < 30 MB and textures ≤ 2K for mobile.
- The canvas uses adaptive DPR, a single shadow-casting light and local light-formers (no HDR downloads).

### Walk-through (first-person) mode

In the 3D explorer, the 🚶 **Walk inside** button (right toolbar) puts the camera at eye height (1.6 m) inside the
selected floor — at the selected apartment if one is chosen, otherwise at the most open indoor spot it can find.

- Desktop: drag to look, **W A S D** / arrow keys to move, **Shift** to run, click the floor to walk there, **Esc** to exit.
- Touch: drag to look, on-screen arrows to move and turn.
- Floors and stairs are followed automatically; walls stop you (BVH-accelerated raycasts via `three-mesh-bvh`).
- Use the ▲▼ buttons in the top bar (or the floor list) to jump between floors.

Walking assumes the GLB is authored in metres (`unitsPerMeter` is derived from the model scale). Code:
`src/components/3d/WalkControls.tsx`.

### Walk-through extras

- **Viewpoints (rings on the floor)** are found automatically: each floor is scanned with short raycasts into a
  wall/floor grid (`src/lib/three/floorScan.ts`); the most open spots, kept 2.6 m apart, become viewpoints.
  Click a ring (or a spot on the mini-map) to glide there.
- **Mini-map** (bottom left) is drawn from the same scan: your position, view direction and the viewpoints.
- **Guided tour** (▶ Tour) glides through all viewpoints of the floor and looks around in each room.

### Performance

- A light preview model (`public/models/building-preview.glb`, ~1.5 MB, 16 meshes) shows first; the detailed model replaces it.
- Rendering is on demand in the explorer (no redraws while idle); shadows are rendered once and refreshed only when
  the light, cut or model changes.
- `PerformanceMonitor` lowers resolution, shadows and effects on slow devices; phones start on a lighter setting.
- Collision data (BVH) is built in idle time after loading, so "Walk inside" opens instantly.
- Other pages prefetch the model in the background (skipped on data-saver / 2G).

### Visuals

- Ambient occlusion (N8AO) + SMAA on desktop when quality allows.
- **Sunlight & shadows** (☀ button): real sun position for Gjakova by month and time (`src/lib/three/sun.ts`), with a
  physical sky. Set `buildingConfig.north.rotationDeg` and `calibrated: true` once the building's orientation is known.
- Glass rule in `materialFallback` (`glass|glazing|window`) — takes effect when the model has named glass objects.

## Languages

English and Albanian (`src/i18n/dictionaries.ts`). The choice is stored in the `lang` cookie (switch in the header).
Apartment names and descriptions come from the database and are shown as entered. The admin area is English.

## Saved apartments & comparison

Visitors can save apartments (heart icon, stored in the browser) and compare up to four side by side at `/favourites`.

## Banesa AI: AI apartment finder

In the 3D explorer, **Ask AI** lets visitors describe what they want in their own words (English or Albanian),
for example "2 bedrooms under €120,000 on a high floor". It runs entirely on a **local model** through
[Ollama](https://ollama.com): no cloud AI, no API costs, and visitor messages never leave the server.

How it works:

1. `POST /api/assistant` sends the message to the local model with a JSON schema (structured output). The model
   returns only **search filters** (bedrooms, price, area, floors, status, sort) and a one-sentence reply,
   validated with Zod (`src/lib/assistant/ollama.ts`).
2. The server runs the search on the real apartment data (`src/lib/assistant/search.ts`), so the AI can never invent
   apartments, prices or availability.
3. The panel shows the filters as chips. Visitors **review and correct** them by removing any chip; results update
   instantly in the browser without another AI call. Follow-up messages ("cheaper", "also the ground floor") refine the
   current filters.
4. Clicking a result selects the apartment in 3D. If all results are on one floor, that floor is selected automatically.

Setup:

1. Install Ollama and run `ollama pull qwen3:8b`.
2. In `.env.local` set `OLLAMA_URL=http://localhost:11434` (optionally `OLLAMA_MODEL`, default `qwen3:8b`).

Without `OLLAMA_URL` (for example on Vercel) the **Ask AI** button is hidden and the rest of the site works as before.
Small models (2–4B) misread more requests, especially in Albanian.

Testing: with the dev server running, `npm run eval:assistant` sends 12 real requests (English, Albanian and
follow-ups) and checks the filters the model returns. With `qwen3:8b` on an RTX 3060 Ti: 12/12, about 2 s each.
Run it after changing the prompt in `src/lib/assistant/ollama.ts` or switching models.

The route has per-IP rate limiting and limits messages to 500 characters.

## 2. Apartment interiors

Each apartment has an `interior_model_url` (sample data points to `/models/apartments/apartment-a.glb` etc.).
If the file exists it is shown in an orbit/zoom/fullscreen viewer; if not, the page says so and the visitor uses the
floor plan and gallery instead. **No interior models are generated.** Upload interiors per apartment in the admin.

---

## 3. Supabase

1. Create a project at <https://supabase.com>.
2. In the SQL editor run [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql)
   (tables, RLS policies, storage buckets), then optionally [`supabase/seed.sql`](supabase/seed.sql) (sample listing).
3. Copy `.env.example` → `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Create an admin: Authentication → Users → _Add user_, then
   ```sql
   insert into public.admin_users (user_id) select id from auth.users where email = 'you@example.com';
   ```
5. Restart `npm run dev` and sign in at `/admin/login`.

### Security model

- The app uses **only the anon key**. The service-role key is never needed and must never be given a
  `NEXT_PUBLIC_` prefix.
- RLS: apartments and site settings are publicly readable; only admins (`public.is_admin()`) may write.
  Inquiries can be **inserted** by anyone but only **read/deleted** by admins.
- Storage buckets `floor-plans`, `gallery`, `models` are public-read, admin-write.
- `src/proxy.ts` refreshes the session and redirects anonymous visitors away from `/admin`; the admin layout and every
  server action re-verify admin rights on the server.
- Inquiries are validated with Zod on client and server, size-limited in the database, protected by a honeypot field
  and a simple per-IP rate limit.

Status / price changes in the admin are reflected on the public pages immediately (pages render dynamically and
admin actions revalidate them).

---

## 4. Admin dashboard

- **Overview** – counts by status, value of available stock, latest inquiries.
- **Apartments** – inline status and price editing, add / edit / delete, uploads for floor plan, interior GLB and
  gallery images (uploaded directly from the browser to Supabase Storage).
- **Import CSV** – upload the builder's spreadsheet (Excel → Save As → CSV, comma or semicolon). Required columns:
  `apartment_number`, `floor`, `area`, `price`; optional `id`, `name`, `unit_type`, `bedrooms`, `bathrooms`, `status`,
  `description`. Albanian headers and values work too (Kati, Sipërfaqja, Çmimi, "E lirë", "120.000 €"). The dialog
  previews every row and lists problems by line before anything is saved. Rows with an existing ID are updated, others
  added; floor plans, galleries and 3D links are kept. Without an `id` column, IDs are made from floor and number (`f1-a1`).
- **Inquiries** – search, filter by apartment, CSV export, delete.
- **Email on new inquiries** – set `SMTP_HOST` and `INQUIRY_NOTIFY_TO` (see `.env.example`) and the sales team gets an
  email for each inquiry, with the apartment, price and status. Replying answers the customer directly. Works with any
  SMTP provider (Gmail app password, Microsoft 365, the host's mail server); a failed email never blocks the inquiry.
- **Building model** – upload/replace the building GLB, edit the mesh mapping.

---

## 5. Clients: one codebase, many buildings

Everything that differs between buildings lives in one file per client in `src/clients/`: name, logo text, homepage
title, tagline (EN/SQ), location and map coordinates, accent colours, and the 3D model setup (model files, floors,
footprint, zones, camera). Each deployment picks its client with `NEXT_PUBLIC_CLIENT` (default `gjakova`).

- `gjakova` – The Gjakova Residence.
- `demo` – a fictional "Demo Residence" in Prishtina with teal colours, for sales demos (reuses the Gjakova model).

New client: copy `src/clients/demo.ts` to `src/clients/<id>.ts`, fill it in, register it in `src/clients/index.ts`,
then create a Vercel project and a Supabase project for it with `NEXT_PUBLIC_CLIENT=<id>`. Each client has its own
database, admin accounts and domain. Run locally as another client with `NEXT_PUBLIC_CLIENT=demo npm run dev`.

## 5b. Configuration reference

| File                            | Purpose                                                                                                  |
| ------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `src/clients/<id>.ts`           | Per-building name, texts, location, colours and 3D model setup (selected with `NEXT_PUBLIC_CLIENT`)      |
| `src/config/site.ts`            | Navigation, currency, sales contact (via env); reads the client file                                     |
| `src/config/building.ts`        | Model URL overrides via env, status colours; reads the client file                                       |
| `src/data/sample-apartments.ts` | Sample listing used without Supabase (illustrative prices and statuses)                                  |
| `.env.local`                    | Supabase keys, optional `NEXT_PUBLIC_SALES_EMAIL`, `NEXT_PUBLIC_SALES_PHONE`, `NEXT_PUBLIC_SITE_ADDRESS` |

Set the building's exact map coordinates in the client file (`location.lat` / `location.lng`).
Contact details and the street address are hidden until configured.

## 6. Deployment (Vercel)

1. Push the repository and import it in Vercel.
2. Add the environment variables from `.env.example`.
3. Deploy. Large GLB files are better hosted in Supabase Storage (upload in the admin) than committed to git.

## Project structure

```
src/
  app/
    (site)/            public pages: page.tsx, building/, apartments/, apartments/[id]/, contact/
    admin/             login/, (dashboard)/ (overview, apartments, inquiries, building), actions.ts
    api/inquiries/     inquiry endpoint
  components/
    3d/                BuildingViewer, BuildingModel, FloorSelector, ApartmentSelector, ApartmentViewer,
                       CameraController, FloorOverlays, SceneEnvironment, ModelInspector, …
    apartments/ building/ home/ inquiry/ layout/ admin/ ui/ providers/
  config/  data/  hooks/  lib/ (supabase, three, data, auth, validation)  types/
  proxy.ts
public/models/ (building.glb, apartments/)  public/floor-plans/  public/images/
supabase/migrations/0001_init.sql  supabase/seed.sql
```
