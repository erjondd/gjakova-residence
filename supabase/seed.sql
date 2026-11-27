-- SAMPLE DATA (illustrative prices/statuses) — mirrors src/data/sample-apartments.ts
-- Run after 0001_init.sql. Safe to re-run: existing rows are left untouched.
insert into public.apartments
  (id, apartment_number, name, unit_type, floor, area, bedrooms, bathrooms, price, status, description, floor_plan_url, interior_model_url, gallery_urls)
values
  ('f0-a', 'A', 'Apartment A', 'A', 0, 66, 1, 1, 69500, 'available', 'Apartment A on the ground floor of The Gjakova Residence: 66 m² with one bedroom and one bathroom. Detailed specifications, finishes and the final floor plan are available from the sales team.', null, '/models/apartments/apartment-a.glb', '{}'),
  ('f0-b', 'B', 'Apartment B', 'B', 0, 76, 2, 1, 80000, 'reserved', 'Apartment B on the ground floor of The Gjakova Residence: 76 m² with 2 bedrooms and one bathroom. Detailed specifications, finishes and the final floor plan are available from the sales team.', null, '/models/apartments/apartment-b.glb', '{}'),
  ('f1-c', 'C', 'Apartment C', 'C', 1, 94, 2, 2, 100000, 'available', 'Apartment C on the first floor of The Gjakova Residence: 94 m² with 2 bedrooms and 2 bathrooms. Detailed specifications, finishes and the final floor plan are available from the sales team.', null, '/models/apartments/apartment-c.glb', '{}'),
  ('f1-d', 'D', 'Apartment D', 'D', 1, 88, 2, 2, 94000, 'sold', 'Apartment D on the first floor of The Gjakova Residence: 88 m² with 2 bedrooms and 2 bathrooms. Detailed specifications, finishes and the final floor plan are available from the sales team.', null, '/models/apartments/apartment-d.glb', '{}'),
  ('ph01', 'PH01', 'Penthouse PH01', 'PH01', 2, 126, 3, 2, 183000, 'available', 'Penthouse PH01 on the second floor of The Gjakova Residence: 126 m² with 3 bedrooms and 2 bathrooms. Detailed specifications, finishes and the final floor plan are available from the sales team.', null, '/models/apartments/ph01.glb', '{}')
on conflict (id) do nothing;

-- To make a user an administrator (create the user first under Authentication → Users):
-- insert into public.admin_users (user_id) select id from auth.users where email = 'admin@your-domain.com';
