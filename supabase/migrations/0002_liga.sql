-- Musculus: leagues.
--
--   * Weekly league: everyone signed in and shown, in groups of up to 20 within one of six leagues (Mouse to
--     Gorilla). A week runs Monday to Sunday, Zagreb time. You join this week's group with your first XP. When a
--     week is over, its result moves you up or down the next time you show up; no scheduled job is needed.
--   * Friend leagues: anyone creates one and shares its code; members see each other's weekly XP and DOTS.
--   * DOTS ladder: strength for bodyweight. DOTS already adjusts for sex, so it is one ladder for everyone and sex
--     is not stored here at all.
--
-- What others ever see: your league name, rank, weekly XP and DOTS score. Never weights, bodyweight, age, sex or
-- measurements. Weekly XP is counted here from your own cloud backup, not from a number the phone sends.
--
-- The tables live in their own schema, which the public API does not expose, and nobody but these functions can
-- read or write them. The functions take the user from the sign-in token, never from the request.
-- Run once in the Supabase SQL Editor, after 0001. Safe to run again.

create schema if not exists liga;
revoke all on schema liga from public, anon, authenticated;

create table if not exists liga.igraci (
  user_id uuid primary key references auth.users (id) on delete cascade,
  ime text not null check (char_length(ime) between 1 and 24),
  -- Shown in the weekly league and the DOTS ladder. Friend leagues show you either way: you joined them.
  vidljiv boolean not null default true,
  liga smallint not null default 0 check (liga between 0 and 5),
  rang text check (char_length(rang) <= 30),
  dots numeric(6, 1) check (dots between 0 and 1000),
  -- The last finished league week already counted, and how it went.
  obracunato date,
  ishod jsonb,
  azurirano timestamptz not null default now()
);

create table if not exists liga.tjedni_xp (
  user_id uuid not null references auth.users (id) on delete cascade,
  tjedan date not null,
  xp integer not null default 0 check (xp between 0 and 2500),
  -- When the XP last changed: on equal XP, whoever got there first ranks higher.
  azurirano timestamptz not null default now(),
  primary key (user_id, tjedan)
);

create table if not exists liga.grupe (
  id bigint generated always as identity primary key,
  tjedan date not null,
  liga smallint not null check (liga between 0 and 5)
);
create index if not exists grupe_tjedan_liga on liga.grupe (tjedan, liga);

create table if not exists liga.clanstva (
  grupa_id bigint not null references liga.grupe (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  tjedan date not null,
  primary key (grupa_id, user_id),
  unique (user_id, tjedan)
);

create table if not exists liga.male_lige (
  id uuid primary key default gen_random_uuid(),
  ime text not null check (char_length(ime) between 1 and 40),
  vlasnik uuid not null references auth.users (id) on delete cascade,
  kod text not null unique check (kod ~ '^[A-Z2-9]{8}$'),
  stvoreno timestamptz not null default now()
);

create table if not exists liga.clanovi_male (
  liga_id uuid not null references liga.male_lige (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  -- What the owner gets to remove someone: a number for this membership, not the person's account id.
  clan bigint generated always as identity unique,
  pridruzen timestamptz not null default now(),
  primary key (liga_id, user_id)
);
create index if not exists clanovi_male_korisnik on liga.clanovi_male (user_id);

-- Removed by the owner: the link no longer lets them back in.
create table if not exists liga.izbaceni (
  liga_id uuid not null references liga.male_lige (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  primary key (liga_id, user_id)
);

alter table liga.igraci enable row level security;
alter table liga.tjedni_xp enable row level security;
alter table liga.grupe enable row level security;
alter table liga.clanstva enable row level security;
alter table liga.male_lige enable row level security;
alter table liga.clanovi_male enable row level security;
alter table liga.izbaceni enable row level security;
revoke all on all tables in schema liga from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- Helpers (not reachable from the API: the schema is closed)

-- Now. The rule tests replace this function to move through weeks.
create or replace function liga.sada() returns timestamptz
language sql stable set search_path = '' as $$ select now() $$;

-- The Monday a moment falls in, Zagreb time.
create or replace function liga.tjedan(t timestamptz) returns date
language sql stable set search_path = '' as $$
  select date_trunc('week', t at time zone 'Europe/Zagreb')::date
$$;

-- A moment as the phone writes dates: UTC, ISO, with milliseconds. Such strings sort in time order.
create or replace function liga.iso(t timestamptz) returns text
language sql stable set search_path = '' as $$
  select to_char(t at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
$$;

-- The first moment of a week: Monday 00:00 in Zagreb.
create or replace function liga.pocetak(tjedan date) returns timestamptz
language sql stable set search_path = '' as $$ select tjedan::timestamp at time zone 'Europe/Zagreb' $$;

-- A name as people type it: control, invisible and direction-changing characters out, spaces squeezed. Checks the
-- size before any work, then the length.
create or replace function liga.ocisti(t text, najvise integer, poruka text) returns text
language plpgsql immutable set search_path = '' as $$
declare
  r text;
begin
  if octet_length(coalesce(t, '')) > 400 then
    raise exception '%', poruka using errcode = '22023';
  end if;
  r := regexp_replace(coalesce(t, ''), '[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]', '', 'g');
  r := btrim(regexp_replace(r, '[[:cntrl:][:space:]]+', ' ', 'g'));
  if char_length(r) not between 1 and najvise then
    raise exception '%', poruka using errcode = '22023';
  end if;
  return r;
end;
$$;

-- "Nikola Platnjak" → "Nikola P.", from the Google profile. Falls back to "Lifter", never to the email.
create or replace function liga.ime_iz_googlea(uid uuid) returns text
language plpgsql stable set search_path = '' as $$
declare
  puno text;
  dijelovi text[];
begin
  select btrim(regexp_replace(coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', ''), '[[:cntrl:][:space:]]+', ' ', 'g'))
    into puno from auth.users u where u.id = uid;
  if puno is null or puno = '' then
    return 'Lifter';
  end if;
  dijelovi := regexp_split_to_array(puno, ' ');
  if array_length(dijelovi, 1) = 1 then
    return left(dijelovi[1], 24);
  end if;
  return left(dijelovi[1], 20) || ' ' || upper(left(dijelovi[array_length(dijelovi, 1)], 1)) || '.';
end;
$$;

create or replace function liga.osiguraj_igraca(uid uuid) returns void
language sql set search_path = '' as $$
  insert into liga.igraci (user_id, ime) values (uid, liga.ime_iz_googlea(uid)) on conflict (user_id) do nothing
$$;

-- This week's XP from the user's cloud backup. Dates are compared as the ISO strings the app writes, so a broken
-- entry is skipped instead of failing. Nothing dated in the future counts; a day counts at most 600 (the app's own
-- daily max plus the weekly bonus), the week at most 2500.
create or replace function liga.xp_iz_kopije(uid uuid, tj date) returns integer
language sql stable set search_path = '' as $$
  select least(2500, coalesce(sum(d.xp), 0))::integer
  from (
    select least(600, sum(greatest(0, least(600, round((x.e ->> 'xp')::numeric))))) as xp
    from public.kopije k
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(k.podaci -> 'podaci' -> 'xp') = 'array' then k.podaci -> 'podaci' -> 'xp' else '[]'::jsonb end
    ) as x(e)
    where k.user_id = uid
      and jsonb_typeof(x.e -> 'xp') = 'number'
      and jsonb_typeof(x.e -> 'datum') = 'string'
      and (x.e ->> 'datum') collate "C" >= liga.iso(liga.pocetak(tj)) collate "C"
      and (x.e ->> 'datum') collate "C" < liga.iso(least(liga.pocetak(tj + 7), liga.sada() + interval '10 minutes')) collate "C"
    group by left(x.e ->> 'datum', 10)
  ) d
$$;

-- How many move up and down in a group of n: a quarter, at most 5; with 2 or 3 people only the first moves up.
create or replace function liga.gore(n bigint) returns integer
language sql immutable set search_path = '' as $$ select case when n >= 2 then greatest(1, least(5, n / 4))::integer else 0 end $$;
create or replace function liga.dolje(n bigint) returns integer
language sql immutable set search_path = '' as $$ select case when n >= 4 then least(5, n / 4)::integer else 0 end $$;

-- The standings of one group, best first. Equal XP: whoever got there first.
create or replace function liga.poredak(g bigint)
returns table (user_id uuid, xp integer, mjesto bigint, n bigint)
language sql stable set search_path = '' as $$
  select c.user_id, coalesce(x.xp, 0),
         row_number() over (order by coalesce(x.xp, 0) desc, x.azurirano asc nulls last, c.user_id),
         count(*) over ()
  from liga.clanstva c
  left join liga.tjedni_xp x on x.user_id = c.user_id and x.tjedan = c.tjedan
  where c.grupa_id = g
$$;

-- Counts the user's last finished league week, once: up, down or stay.
create or replace function liga.obracunaj(uid uuid, tj date) returns void
language plpgsql set search_path = '' as $$
declare
  zadnja record;
  ja record;
  trenutna smallint;
  promjena integer := 0;
begin
  select c.grupa_id, c.tjedan into zadnja
  from liga.clanstva c where c.user_id = uid and c.tjedan < tj order by c.tjedan desc limit 1;
  if zadnja.grupa_id is null then
    return;
  end if;
  select i.liga into trenutna from liga.igraci i
  where i.user_id = uid and (i.obracunato is null or i.obracunato < zadnja.tjedan) for update;
  if not found then
    return;
  end if;
  select p.xp, p.mjesto, p.n into ja from liga.poredak(zadnja.grupa_id) p where p.user_id = uid;
  if ja.mjesto <= liga.gore(ja.n) and ja.xp > 0 and trenutna < 5 then
    promjena := 1;
  elsif ja.mjesto > ja.n - liga.dolje(ja.n) and trenutna > 0 then
    promjena := -1;
  end if;
  update liga.igraci set
    liga = trenutna + promjena,
    obracunato = zadnja.tjedan,
    ishod = jsonb_build_object('tjedan', zadnja.tjedan, 'mjesto', ja.mjesto, 'od', ja.n, 'xp', ja.xp, 'promjena', promjena,
                               'liga', trenutna + promjena, 'obracunato_u', tj)
  where user_id = uid;
end;
$$;

-- Puts the user in a group of this week's league that still has room, or starts a new one.
create or replace function liga.udi_u_grupu(uid uuid, tj date) returns void
language plpgsql set search_path = '' as $$
declare
  l smallint;
  g bigint;
begin
  if exists (select 1 from liga.clanstva c where c.user_id = uid and c.tjedan = tj) then
    return;
  end if;
  select i.liga into l from liga.igraci i where i.user_id = uid;
  perform pg_advisory_xact_lock(hashtext('musculus-grupa:' || tj::text || ':' || l::text));
  select gr.id into g from liga.grupe gr
  where gr.tjedan = tj and gr.liga = l and (select count(*) from liga.clanstva c where c.grupa_id = gr.id) < 20
  order by gr.id limit 1;
  if g is null then
    insert into liga.grupe (tjedan, liga) values (tj, l) returning id into g;
  end if;
  insert into liga.clanstva (grupa_id, user_id, tjedan) values (g, uid, tj);
end;
$$;

-- A friend league's code: 8 characters without look-alikes (no 0/O, 1/I).
create or replace function liga.novi_kod() returns text
language sql volatile set search_path = '' as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + (get_byte(b, i) % 32), 1), '' order by i)
  -- md5 of a random uuid: every byte random (a uuid's own bytes have fixed version bits).
  from (select decode(md5(gen_random_uuid()::text), 'hex') as b) r, generate_series(0, 7) i
$$;

-- The signed-in user (never an anonymous sign-in). Also takes this user's lock first thing, so their calls run one
-- after another: no limit can be overrun by two calls at once, and locks are always taken in the same order.
create or replace function liga.prijavljen() returns uuid
language plpgsql volatile set search_path = '' as $$
begin
  if auth.uid() is null or coalesce(auth.jwt() ->> 'is_anonymous', 'false') = 'true' then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtext('musculus-igrac:' || auth.uid()::text));
  return auth.uid();
end;
$$;

revoke all on all functions in schema liga from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- The API

-- After each backup: this week's XP from the backup, the public rank and DOTS the app sends (checked), and a place
-- in this week's group once there is XP.
create or replace function public.azuriraj_ligu(p_javno jsonb default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := liga.prijavljen();
  tj date := liga.tjedan(liga.sada());
  x integer;
  v boolean;
begin
  perform liga.osiguraj_igraca(uid);
  perform liga.obracunaj(uid, tj);
  if jsonb_typeof(p_javno) = 'object' and octet_length(p_javno::text) <= 500 then
    update liga.igraci set
      -- Only the app's own rank names, so nobody shows others a message of their choosing in that spot.
      rang = case when p_javno ->> 'rang' ~ '^(Bronze|Silver|Gold|Platinum|Emerald|Diamond|Champion) (I|II|III)$' then p_javno ->> 'rang' end,
      dots = case when jsonb_typeof(p_javno -> 'dots') = 'number' and (p_javno ->> 'dots')::numeric between 0 and 1000
                  then round((p_javno ->> 'dots')::numeric, 1) end,
      azurirano = now()
    where user_id = uid;
  end if;
  x := liga.xp_iz_kopije(uid, tj);
  insert into liga.tjedni_xp as t (user_id, tjedan, xp) values (uid, tj, x)
  on conflict (user_id, tjedan) do update
    set xp = excluded.xp, azurirano = case when t.xp <> excluded.xp then now() else t.azurirano end;
  select i.vidljiv into v from liga.igraci i where i.user_id = uid;
  if x > 0 and v then
    perform liga.udi_u_grupu(uid, tj);
  end if;
end;
$$;

-- Your league, your group this week (only its members, each with name, rank and XP) and last week's result.
create or replace function public.moja_liga()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := liga.prijavljen();
  tj date := liga.tjedan(liga.sada());
  i liga.igraci;
  g bigint;
  n bigint;
  clanovi jsonb;
begin
  perform liga.osiguraj_igraca(uid);
  perform liga.obracunaj(uid, tj);
  select * into i from liga.igraci where user_id = uid;
  select c.grupa_id into g from liga.clanstva c where c.user_id = uid and c.tjedan = tj;
  if g is not null then
    select count(*), jsonb_agg(jsonb_build_object('ime', ig.ime, 'rang', ig.rang, 'xp', p.xp, 'mjesto', p.mjesto, 'ja', p.user_id = uid) order by p.mjesto)
      into n, clanovi
    from liga.poredak(g) p join liga.igraci ig on ig.user_id = p.user_id;
  end if;
  return jsonb_build_object(
    'tjedan', tj,
    'ime', i.ime,
    'vidljiv', i.vidljiv,
    'liga', i.liga,
    'xp', coalesce((select x.xp from liga.tjedni_xp x where x.user_id = uid and x.tjedan = tj), 0),
    'ishod', case when (i.ishod ->> 'obracunato_u')::date = tj then i.ishod end,
    'grupa', clanovi,
    'gore', case when g is null then null else liga.gore(n) end,
    'dolje', case when g is null then null else liga.dolje(n) end
  );
end;
$$;

-- Your shown name, and whether you're in the weekly league and on the DOTS ladder. Hiding counts from the next
-- week: this week's group keeps you to the end, so hiding can't be used to dodge a drop.
create or replace function public.postavi_igraca(p_ime text, p_vidljiv boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := liga.prijavljen();
  novo text := liga.ocisti(p_ime, 24, 'Use 1 to 24 characters for your name');
begin
  perform liga.osiguraj_igraca(uid);
  update liga.igraci set ime = novo, vidljiv = coalesce(p_vidljiv, vidljiv), azurirano = now() where user_id = uid;
  return novo;
end;
$$;

-- The 50 strongest by DOTS, and where you stand among everyone shown.
create or replace function public.dots_ljestvica()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := liga.prijavljen();
  ja liga.igraci;
begin
  perform liga.osiguraj_igraca(uid);
  select * into ja from liga.igraci where user_id = uid;
  return jsonb_build_object(
    'lista', coalesce((
      select jsonb_agg(jsonb_build_object('ime', t.ime, 'rang', t.rang, 'dots', t.dots, 'mjesto', t.mjesto, 'ja', t.user_id = uid) order by t.mjesto)
      from (
        select i.user_id, i.ime, i.rang, i.dots, rank() over (order by i.dots desc) as mjesto
        from liga.igraci i where i.vidljiv and i.dots is not null
        order by i.dots desc, i.user_id limit 50
      ) t), '[]'::jsonb),
    'mjesto', case when ja.vidljiv and ja.dots is not null
      then 1 + (select count(*) from liga.igraci i where i.vidljiv and i.dots > ja.dots) end,
    'od', (select count(*) from liga.igraci i where i.vidljiv and i.dots is not null)
  );
end;
$$;

-- Friend leagues ----------------------------------------------------------------------------------------------

create or replace function public.stvori_malu_ligu(p_ime text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := liga.prijavljen();
  naziv text := liga.ocisti(p_ime, 40, 'Use 1 to 40 characters for the league name');
  nova liga.male_lige;
begin
  if (select count(*) from liga.male_lige m where m.vlasnik = uid) >= 10 then
    raise exception 'You can run up to 10 leagues' using errcode = '22023';
  end if;
  if (select count(*) from liga.clanovi_male c where c.user_id = uid) >= 20 then
    raise exception 'You can be in up to 20 leagues' using errcode = '22023';
  end if;
  perform liga.osiguraj_igraca(uid);
  for pokusaj in 1..5 loop
    begin
      insert into liga.male_lige (ime, vlasnik, kod) values (naziv, uid, liga.novi_kod()) returning * into nova;
      exit;
    exception when unique_violation then
      if pokusaj = 5 then raise; end if;
    end;
  end loop;
  insert into liga.clanovi_male (liga_id, user_id) values (nova.id, uid);
  return jsonb_build_object('id', nova.id, 'kod', nova.kod);
end;
$$;

-- What a code leads to, before joining: only for someone signed in who has the code.
create or replace function public.pozivnica(p_kod text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := liga.prijavljen();
  m liga.male_lige;
begin
  select * into m from liga.male_lige where kod = upper(btrim(coalesce(p_kod, '')));
  if m.id is null then
    return null;
  end if;
  return jsonb_build_object(
    'id', m.id,
    'ime', m.ime,
    'vlasnik', (select i.ime from liga.igraci i where i.user_id = m.vlasnik),
    'clanova', (select count(*) from liga.clanovi_male c where c.liga_id = m.id),
    'clan', exists (select 1 from liga.clanovi_male c where c.liga_id = m.id and c.user_id = uid),
    'izbacen', exists (select 1 from liga.izbaceni z where z.liga_id = m.id and z.user_id = uid)
  );
end;
$$;

create or replace function public.pridruzi_se(p_kod text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := liga.prijavljen();
  m liga.male_lige;
begin
  select * into m from liga.male_lige where kod = upper(btrim(coalesce(p_kod, '')));
  if m.id is null then
    raise exception 'This invite link doesn''t work anymore' using errcode = '22023';
  end if;
  if exists (select 1 from liga.clanovi_male c where c.liga_id = m.id and c.user_id = uid) then
    return m.id;
  end if;
  if exists (select 1 from liga.izbaceni z where z.liga_id = m.id and z.user_id = uid) then
    raise exception 'You can''t join this league' using errcode = '22023';
  end if;
  -- One join at a time per league (and per person, from liga.prijavljen), so no limit is overrun by joining at once.
  perform pg_advisory_xact_lock(hashtext('musculus-mala:' || m.id::text));
  if exists (select 1 from liga.clanovi_male c where c.liga_id = m.id and c.user_id = uid) then
    return m.id;
  end if;
  if (select count(*) from liga.clanovi_male c where c.liga_id = m.id) >= 50 then
    raise exception 'This league is full (50 people)' using errcode = '22023';
  end if;
  if (select count(*) from liga.clanovi_male c where c.user_id = uid) >= 20 then
    raise exception 'You can be in up to 20 leagues' using errcode = '22023';
  end if;
  perform liga.osiguraj_igraca(uid);
  insert into liga.clanovi_male (liga_id, user_id) values (m.id, uid);
  return m.id;
end;
$$;

create or replace function public.moje_male_lige()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := liga.prijavljen();
  tj date := liga.tjedan(liga.sada());
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', m.id,
      'ime', m.ime,
      'vlasnik', m.vlasnik = uid,
      'clanova', (select count(*) from liga.clanovi_male c where c.liga_id = m.id),
      'mjesto', (
        select 1 + count(*) from liga.clanovi_male c
        left join liga.tjedni_xp x on x.user_id = c.user_id and x.tjedan = tj
        where c.liga_id = m.id and coalesce(x.xp, 0) > coalesce((select y.xp from liga.tjedni_xp y where y.user_id = uid and y.tjedan = tj), 0))
    ) order by moje.pridruzen)
    from liga.clanovi_male moje join liga.male_lige m on m.id = moje.liga_id
    where moje.user_id = uid), '[]'::jsonb);
end;
$$;

-- One friend league, for its members only: everyone's name, rank, this week's XP and DOTS. The owner also gets
-- each membership's number, to remove someone.
create or replace function public.mala_liga(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := liga.prijavljen();
  tj date := liga.tjedan(liga.sada());
  m liga.male_lige;
begin
  select * into m from liga.male_lige where id = p_id;
  if m.id is null or not exists (select 1 from liga.clanovi_male c where c.liga_id = m.id and c.user_id = uid) then
    return null;
  end if;
  return jsonb_build_object(
    'id', m.id,
    'ime', m.ime,
    'kod', m.kod,
    'vlasnik', m.vlasnik = uid,
    'clanovi', (
      select jsonb_agg(jsonb_build_object(
        'clan', case when m.vlasnik = uid then c.clan end,
        'ime', i.ime, 'rang', i.rang, 'xp', coalesce(x.xp, 0), 'dots', i.dots,
        'ja', c.user_id = uid, 'vlasnik', c.user_id = m.vlasnik
      ) order by coalesce(x.xp, 0) desc, x.azurirano asc nulls last, c.pridruzen)
      from liga.clanovi_male c
      join liga.igraci i on i.user_id = c.user_id
      left join liga.tjedni_xp x on x.user_id = c.user_id and x.tjedan = tj
      where c.liga_id = m.id)
  );
end;
$$;

create or replace function public.napusti_malu_ligu(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := liga.prijavljen();
begin
  if exists (select 1 from liga.male_lige m where m.id = p_id and m.vlasnik = uid) then
    raise exception 'You run this league: delete it instead' using errcode = '22023';
  end if;
  delete from liga.clanovi_male where liga_id = p_id and user_id = uid;
end;
$$;

create or replace function public.obrisi_malu_ligu(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := liga.prijavljen();
begin
  delete from liga.male_lige where id = p_id and vlasnik = uid;
end;
$$;

create or replace function public.izbaci_iz_male_lige(p_id uuid, p_clan bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := liga.prijavljen();
  koga uuid;
begin
  select c.user_id into koga from liga.clanovi_male c
  join liga.male_lige m on m.id = c.liga_id
  where c.liga_id = p_id and c.clan = p_clan and m.vlasnik = uid and c.user_id <> uid;
  if koga is null then
    return;
  end if;
  delete from liga.clanovi_male where liga_id = p_id and user_id = koga;
  insert into liga.izbaceni (liga_id, user_id) values (p_id, koga) on conflict do nothing;
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.azuriraj_ligu(jsonb)', 'public.moja_liga()', 'public.postavi_igraca(text, boolean)', 'public.dots_ljestvica()',
    'public.stvori_malu_ligu(text)', 'public.pozivnica(text)', 'public.pridruzi_se(text)', 'public.moje_male_lige()',
    'public.mala_liga(uuid)', 'public.napusti_malu_ligu(uuid)', 'public.obrisi_malu_ligu(uuid)',
    'public.izbaci_iz_male_lige(uuid, bigint)'
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end;
$$;
