-- Musculus: one cloud backup per user.
--
-- The publishable key is public, so these rules are what keeps each user's data their own:
--   * a signed-in user can read only their own row;
--   * nobody writes the table directly: saving goes through spremi_kopiju, which takes the user from the
--     sign-in token (never from the request), checks the size, and refuses to overwrite a copy that another
--     phone saved in the meantime;
--   * anonymous visitors get nothing at all.
-- Run once in the Supabase SQL Editor. Safe to run again.

create table if not exists public.kopije (
  user_id uuid primary key references auth.users (id) on delete cascade,
  podaci jsonb not null,
  -- Counts and the last workout date, to show both sides when two phones disagree, without downloading the copy.
  sazetak jsonb not null default '{}'::jsonb,
  revizija bigint not null default 1,
  velicina integer not null default 0,
  uredaj text,
  spremljeno timestamptz not null default now()
);

alter table public.kopije enable row level security;

revoke all on table public.kopije from public, anon, authenticated;
grant select on table public.kopije to authenticated;

drop policy if exists "Own backup only" on public.kopije;
create policy "Own backup only" on public.kopije
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- Saves the backup. p_osnova is the revision this phone last saw (0 if it never saved).
-- Returns the new revision, or null when the cloud copy changed since then: nothing is written, the app asks.
create or replace function public.spremi_kopiju(p_podaci jsonb, p_sazetak jsonb, p_osnova bigint, p_uredaj text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_korisnik uuid := auth.uid();
  v_velicina integer := octet_length(p_podaci::text);
  v_nova bigint;
begin
  if v_korisnik is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if p_podaci is null or jsonb_typeof(p_podaci) <> 'object' then
    raise exception 'Not a backup' using errcode = '22023';
  end if;
  if v_velicina > 5 * 1024 * 1024 then
    raise exception 'Backup too large' using errcode = '54000';
  end if;
  if octet_length(coalesce(p_sazetak, '{}'::jsonb)::text) > 2048 or length(coalesce(p_uredaj, '')) > 100 or p_osnova < 0 then
    raise exception 'Bad input' using errcode = '22023';
  end if;

  if p_osnova = 0 then
    insert into public.kopije (user_id, podaci, sazetak, revizija, velicina, uredaj)
    values (v_korisnik, p_podaci, coalesce(p_sazetak, '{}'::jsonb), 1, v_velicina, p_uredaj)
    on conflict (user_id) do nothing
    returning revizija into v_nova;
  else
    update public.kopije k
    set podaci = p_podaci, sazetak = coalesce(p_sazetak, '{}'::jsonb), revizija = k.revizija + 1,
        velicina = v_velicina, uredaj = p_uredaj, spremljeno = now()
    where k.user_id = v_korisnik and k.revizija = p_osnova
    returning k.revizija into v_nova;
  end if;
  return v_nova;
end;
$$;

-- Deletes the signed-in user: their sign-in, and through the foreign key their backup.
create or replace function public.obrisi_racun()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.spremi_kopiju(jsonb, jsonb, bigint, text) from public, anon;
revoke all on function public.obrisi_racun() from public, anon;
grant execute on function public.spremi_kopiju(jsonb, jsonb, bigint, text) to authenticated;
grant execute on function public.obrisi_racun() to authenticated;
