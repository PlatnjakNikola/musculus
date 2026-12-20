-- Renaming a friend league. Only its owner can, with the same 1 to 40 characters as when it was made.
-- Run once in the Supabase SQL Editor after 0004. Safe to run again.

create or replace function public.preimenuj_malu_ligu(p_id uuid, p_ime text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := liga.prijavljen();
  naziv text := liga.ocisti(p_ime, 40, 'Use 1 to 40 characters for the league name');
begin
  update liga.male_lige set ime = naziv where id = p_id and vlasnik = uid;
  if not found then
    raise exception 'Only the person who made this league can rename it' using errcode = '42501';
  end if;
  return naziv;
end;
$$;

revoke all on function public.preimenuj_malu_ligu(uuid, text) from public, anon;
grant execute on function public.preimenuj_malu_ligu(uuid, text) to authenticated;
