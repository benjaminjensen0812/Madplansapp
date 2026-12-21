-- Kør i SQL Editor, hvis gæsteadgang allerede er migreret, men crypt ikke findes.
begin;

create extension if not exists pgcrypto with schema extensions;

create or replace function public.join_family(invite_code text, family_code text)
returns uuid language plpgsql security definer
set search_path = pg_catalog, public, extensions, pg_temp as $$
declare
  result uuid;
  stored_hash text;
begin
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) is not true or public.my_family() is not null then
    raise exception 'Brug gæsteadgangen med familiens koder';
  end if;

  select id, family_code_hash into result, stored_hash
  from public.families where families.invite_code = trim($1)
  for share;

  if result is null or stored_hash is null or crypt(trim($2), stored_hash) is distinct from stored_hash then
    raise exception 'Koderne passer ikke';
  end if;

  insert into public.members(user_id, family_id, is_owner) values (auth.uid(), result, false);
  return result;
end $$;

create or replace function public.set_family_code(new_code text)
returns void language plpgsql security definer
set search_path = pg_catalog, public, extensions, pg_temp as $$
declare current_family uuid := public.my_family();
begin
  if not exists (select 1 from public.members where user_id = auth.uid() and family_id = current_family and is_owner) then
    raise exception 'Kun ejeren kan ændre familiekoden';
  end if;
  if coalesce(length(trim(new_code)), 0) < 12 then
    raise exception 'Familiekoden skal være på mindst 12 tegn';
  end if;
  update public.families set family_code_hash = crypt(trim(new_code), gen_salt('bf', 12)) where id = current_family;
  delete from public.members where family_id = current_family and user_id <> auth.uid();
end $$;

alter function public.rotate_invite_code()
  set search_path = pg_catalog, public, extensions, pg_temp;

revoke all on function public.join_family(text, text), public.set_family_code(text)
  from public, anon;
grant execute on function public.join_family(text, text), public.set_family_code(text)
  to authenticated;

commit;
