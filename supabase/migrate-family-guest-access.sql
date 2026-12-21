-- Kør én gang på den eksisterende Madplan-database i Supabase SQL Editor.
begin;

create extension if not exists pgcrypto with schema extensions;

alter table public.families add column if not exists family_code_hash text;
alter table public.members add column if not exists is_owner boolean not null default false;

-- Den tidligste oprettede konto i hver familie bliver ejer ved migreringen.
with first_member as (
  select distinct on (m.family_id) m.family_id, m.user_id
  from public.members m
  join auth.users u on u.id = m.user_id
  where not u.is_anonymous
    and not exists (
      select 1 from public.members owner
      where owner.family_id = m.family_id and owner.is_owner
    )
  order by m.family_id, u.created_at, m.user_id
)
update public.members m
set is_owner = true
from first_member f
where m.family_id = f.family_id and m.user_id = f.user_id;

create unique index if not exists members_one_owner_per_family on public.members(family_id) where is_owner;
-- Alle eksisterende familiemedlemmer skal fremover bruge gæsteadgang med begge koder.
delete from public.members m using auth.users u
where m.user_id = u.id and not m.is_owner and not u.is_anonymous;

create or replace function public.create_family(family_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare result uuid;
begin
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) or public.my_family() is not null then
    raise exception 'Kun ejeren kan oprette en familie';
  end if;
  insert into public.families(name) values (left(trim(family_name), 100)) returning id into result;
  insert into public.members(user_id, family_id, is_owner) values (auth.uid(), result, true);
  return result;
end $$;

drop function if exists public.join_family(text);
create or replace function public.join_family(invite_code text, family_code text)
returns uuid language plpgsql security definer set search_path = pg_catalog, public, extensions, pg_temp as $$
declare result uuid; stored_hash text;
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

drop function if exists public.family_info();
create function public.family_info()
returns table(name text, invite_code text, is_owner boolean, has_family_code boolean)
language sql security definer set search_path = public as $$
  select f.name, f.invite_code, m.is_owner, f.family_code_hash is not null
  from public.families f join public.members m on m.family_id = f.id
  where m.user_id = auth.uid()
$$;

create or replace function public.set_family_code(new_code text)
returns void language plpgsql security definer set search_path = pg_catalog, public, extensions, pg_temp as $$
declare current_family uuid := public.my_family();
begin
  if not exists (select 1 from public.members where user_id = auth.uid() and family_id = current_family and is_owner) then
    raise exception 'Kun ejeren kan ændre familiekoden';
  end if;
  if coalesce(length(trim(new_code)), 0) < 12 then raise exception 'Familiekoden skal være på mindst 12 tegn'; end if;
  update public.families set family_code_hash = crypt(trim(new_code), gen_salt('bf', 12)) where id = current_family;
  delete from public.members where family_id = current_family and user_id <> auth.uid();
end $$;

create or replace function public.rotate_invite_code()
returns text language plpgsql security definer set search_path = pg_catalog, public, extensions, pg_temp as $$
declare current_family uuid := public.my_family(); result text;
begin
  if not exists (select 1 from public.members where user_id = auth.uid() and family_id = current_family and is_owner) then
    raise exception 'Kun ejeren kan ændre invitationskoden';
  end if;
  update public.families set invite_code = encode(gen_random_bytes(18), 'hex')
  where id = current_family returning invite_code into result;
  delete from public.members where family_id = current_family and user_id <> auth.uid();
  return result;
end $$;

revoke all on function public.create_family(text), public.join_family(text, text), public.family_info(), public.set_family_code(text), public.rotate_invite_code() from public;
grant execute on function public.create_family(text), public.join_family(text, text), public.family_info(), public.set_family_code(text), public.rotate_invite_code() to authenticated;

commit;
