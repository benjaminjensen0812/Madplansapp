-- Kør én gang i Supabase SQL Editor for et eksisterende projekt.
-- Rækkeadgang begrænses fortsat af de eksisterende RLS-politikker.
grant usage on schema public to authenticated;
grant select on table public.members to authenticated;
grant select, insert, update, delete on table public.recipes, public.meals, public.pantry, public.manual_items to authenticated;
