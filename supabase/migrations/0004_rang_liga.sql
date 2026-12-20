-- The league ladder (src/lib/rangLiga.ts): everyone climbs 8 leagues of 3 divisions on their own XP, with a boss at the
-- top of each league and seasons that reset on 1 January and 1 July. The app works the place out from its history and
-- sends it here after each backup; the server keeps it for others to see and checks it against the XP in the backup.
-- Replaces the weekly groups. Run once in the Supabase SQL Editor after 0002 (it includes 0003). Safe to run again.

-- From 0003: room for Lion (6) and Dragon (7).
alter table liga.igraci drop constraint if exists igraci_liga_check;
alter table liga.igraci add constraint igraci_liga_check check (liga between 0 and 7);
alter table liga.grupe drop constraint if exists grupe_liga_check;
alter table liga.grupe add constraint grupe_liga_check check (liga between 0 and 7);

create table if not exists liga.rang (
  user_id uuid not null references auth.users (id) on delete cascade,
  sezona smallint not null check (sezona between 1 and 200),
  liga smallint not null check (liga between 0 and 7),
  -- 0 = III, 1 = II, 2 = I.
  divizija smallint not null check (divizija between 0 and 2),
  xp integer not null check (xp between 0 and 10000000),
  -- One number for the whole ladder (every division passed plus the bar): the standings sort by it.
  bodovi integer not null check (bodovi between 0 and 20000000),
  najbolji_bodovi integer not null default 0 check (najbolji_bodovi between 0 and 20000000),
  -- The boss waiting at the top of the league, if any: only counts, never which exercises.
  boss jsonb check (boss is null or octet_length(boss::text) <= 200),
  azurirano timestamptz not null default now(),
  primary key (user_id, sezona)
);
create index if not exists rang_sezona_bodovi on liga.rang (sezona, bodovi desc);
alter table liga.rang enable row level security;
revoke all on liga.rang from public, anon, authenticated;

-- Seasons, Zagreb time: the first from 14 December 2026 (the week the ladder came out) to 1 July 2027, then half-years
-- from 1 January and 1 July.
create or replace function liga.sezona(t timestamptz) returns smallint
language sql stable set search_path = '' as $$
  select (case when (t at time zone 'Europe/Zagreb') < timestamp '2027-07-01' then 1
    else (extract(year from t at time zone 'Europe/Zagreb')::integer - 2027) * 2
         + case when extract(month from t at time zone 'Europe/Zagreb') >= 7 then 1 else 0 end + 1 end)::smallint
$$;

create or replace function liga.sezona_od(s smallint) returns timestamptz
language sql stable set search_path = '' as $$
  select (case when s <= 1 then timestamp '2026-12-14'
    else make_timestamp(2027 + (s - 1) / 2, ((s - 1) % 2) * 6 + 1, 1, 0, 0, 0) end) at time zone 'Europe/Zagreb'
$$;

-- XP in one division of each league, as in the app.
create or replace function liga.velicina(l integer) returns integer
language sql immutable set search_path = '' as $$
  select (array[300, 450, 650, 900, 1200, 1500, 1900, 2400])[l + 1]
$$;

create or replace function liga.bodovi_mjesta(l integer, d integer, x integer) returns integer
language sql immutable set search_path = '' as $$
  select coalesce((select sum(liga.velicina(k) * 3) from generate_series(0, l - 1) k), 0)::integer + liga.velicina(l) * d + x
$$;

-- The place for a number of ladder points (Dragon I has no top).
create or replace function liga.mjesto_iz_bodova(b integer, out liga smallint, out divizija smallint, out xp integer)
language plpgsql immutable set search_path = '' as $$
declare
  l integer := 0;
  ostalo integer := greatest(0, b);
begin
  while l < 7 and ostalo >= liga.velicina(l) * 3 loop
    ostalo := ostalo - liga.velicina(l) * 3;
    l := l + 1;
  end loop;
  liga := l;
  divizija := least(2, ostalo / liga.velicina(l));
  xp := ostalo - divizija * liga.velicina(l);
end;
$$;

-- XP in the backup between two moments, a day at most 600 (the app's daily max plus the weekly bonus).
create or replace function liga.xp_razdoblja(uid uuid, od timestamptz, do_ timestamptz) returns integer
language sql stable set search_path = '' as $$
  select coalesce(sum(d.xp), 0)::integer
  from (
    select least(600, sum(greatest(0, least(600, round((x.e ->> 'xp')::numeric))))) as xp
    from public.kopije k
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(k.podaci -> 'podaci' -> 'xp') = 'array' then k.podaci -> 'podaci' -> 'xp' else '[]'::jsonb end
    ) as x(e)
    where k.user_id = uid
      and jsonb_typeof(x.e -> 'xp') = 'number'
      and jsonb_typeof(x.e -> 'datum') = 'string'
      and (x.e ->> 'datum') collate "C" >= liga.iso(od) collate "C"
      and (x.e ->> 'datum') collate "C" < liga.iso(do_) collate "C"
    group by left(x.e ->> 'datum', 10)
  ) d
$$;

-- A count from the app: a number as it is, a list by its length, anything else the default.
create or replace function liga.broj_iz(v jsonb, inace integer) returns integer
language sql immutable set search_path = '' as $$
  select case jsonb_typeof(v)
    when 'number' then least(1000, greatest(0, floor((v #>> '{}')::numeric)))::integer
    when 'array' then least(1000, jsonb_array_length(v))
    else inace end
$$;

revoke all on all functions in schema liga from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- The API

-- After each backup: the public rank and DOTS (checked), and this season's place as the app works it out. The place
-- can't be higher than where the season started plus all the XP in the backup since; if it is, it's cut down to that.
create or replace function public.objavi_rang(p_stanje jsonb, p_javno jsonb default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := liga.prijavljen();
  s smallint := liga.sezona(liga.sada());
  prosla smallint;
  pocetna integer := 0;
  najvise integer;
  l integer;
  d integer;
  x integer;
  b integer;
  najb integer;
  boss jsonb := null;
  m record;
begin
  perform liga.osiguraj_igraca(uid);
  if jsonb_typeof(p_javno) = 'object' and octet_length(p_javno::text) <= 500 then
    update liga.igraci set
      -- Only the app's own rank names, so nobody shows others a message of their choosing in that spot.
      rang = case when p_javno ->> 'rang' ~ '^(Beginner|Rookie|Athlete|Elite|Veteran|Beast|Titan) (I|II|III)$' then p_javno ->> 'rang' end,
      dots = case when jsonb_typeof(p_javno -> 'dots') = 'number' and (p_javno ->> 'dots')::numeric between 0 and 1000
                  then round((p_javno ->> 'dots')::numeric, 1) end,
      azurirano = now()
    where user_id = uid;
  end if;
  if jsonb_typeof(p_stanje) is distinct from 'object' or octet_length(p_stanje::text) > 1000 then
    return;
  end if;
  -- A phone on another season (its clock) is ignored until it agrees.
  if jsonb_typeof(p_stanje -> 'sezona') <> 'number' or (p_stanje ->> 'sezona') <> s::text
     or jsonb_typeof(p_stanje -> 'liga') <> 'number' or jsonb_typeof(p_stanje -> 'divizija') <> 'number'
     or jsonb_typeof(p_stanje -> 'xp') <> 'number' then
    return;
  end if;
  l := least(7, greatest(0, floor((p_stanje ->> 'liga')::numeric)))::integer;
  d := least(2, greatest(0, floor((p_stanje ->> 'divizija')::numeric)))::integer;
  x := least(10000000, greatest(0, floor((p_stanje ->> 'xp')::numeric)))::integer;
  if l < 7 then
    x := least(x, liga.velicina(l));
  end if;
  -- Where the season started: half of last season's league, rounded up.
  select r.liga into prosla from liga.rang r where r.user_id = uid and r.sezona = s - 1;
  if prosla is not null then
    pocetna := ceil((prosla + 1) / 2.0)::integer - 1;
  end if;
  najvise := liga.bodovi_mjesta(pocetna, 0, 0) + liga.xp_razdoblja(uid, liga.sezona_od(s), liga.sada() + interval '10 minutes');
  b := liga.bodovi_mjesta(l, d, x);
  if b > najvise then
    select * into m from liga.mjesto_iz_bodova(najvise);
    l := m.liga; d := m.divizija; x := m.xp; b := najvise;
  elsif jsonb_typeof(p_stanje -> 'boss') = 'object' and l < 7 and d = 2 and x = liga.velicina(l) then
    boss := jsonb_build_object(
      'potrebno', least(3, greatest(1, liga.broj_iz(p_stanje -> 'boss' -> 'potrebno', 1))),
      'pr', least(3, greatest(0, liga.broj_iz(p_stanje -> 'boss' -> 'pr', 0))),
      'treninga', least(4, greatest(0, liga.broj_iz(p_stanje -> 'boss' -> 'treninga', 0))));
  end if;
  najb := least(najvise, greatest(b, case when jsonb_typeof(p_stanje -> 'najbolji_bodovi') = 'number'
    then least(20000000, greatest(0, floor((p_stanje ->> 'najbolji_bodovi')::numeric)))::integer else 0 end));
  insert into liga.rang as r (user_id, sezona, liga, divizija, xp, bodovi, najbolji_bodovi, boss, azurirano)
  values (uid, s, l, d, x, b, najb, boss, now())
  on conflict (user_id, sezona) do update set
    liga = excluded.liga, divizija = excluded.divizija, xp = excluded.xp, boss = excluded.boss,
    najbolji_bodovi = greatest(r.najbolji_bodovi, excluded.najbolji_bodovi),
    -- On equal points whoever got there first ranks higher, so the time only moves when the points do.
    azurirano = case when r.bodovi <> excluded.bodovi then now() else r.azurirano end,
    bodovi = excluded.bodovi;
end;
$$;

-- This season's standings for you: your place among everyone shown, three above and below you, the top five and the
-- Legends (the ten best Dragons). Names, ranks and places only.
create or replace function public.rang_lige()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := liga.prijavljen();
  s smallint := liga.sezona(liga.sada());
  i liga.igraci;
  r jsonb;
begin
  perform liga.osiguraj_igraca(uid);
  select * into i from liga.igraci where user_id = uid;
  with poredak as (
    select r.user_id, g.ime, g.rang, r.liga, r.divizija, r.xp, r.bodovi,
           row_number() over (order by r.bodovi desc, r.azurirano asc, r.user_id) as mjesto
    from liga.rang r join liga.igraci g on g.user_id = r.user_id
    where r.sezona = s and (g.vidljiv or r.user_id = uid)
  ), ja as (
    select p.mjesto from poredak p where p.user_id = uid
  ), redovi as (
    select p.*, jsonb_build_object('ime', p.ime, 'rang', p.rang, 'liga', p.liga, 'divizija', p.divizija, 'xp', p.xp,
                                   'bodovi', p.bodovi, 'mjesto', p.mjesto, 'ja', p.user_id = uid) as j
    from poredak p
  )
  select jsonb_build_object(
    'sezona', s,
    'ime', i.ime,
    'vidljiv', i.vidljiv,
    'mjesto', (select mjesto from ja),
    'od', (select count(*) from poredak),
    'oko', (select jsonb_agg(q.j order by q.mjesto) from redovi q, ja where q.mjesto between ja.mjesto - 3 and ja.mjesto + 3),
    'vrh', (select jsonb_agg(q.j order by q.mjesto) from redovi q where q.mjesto <= 5),
    'legende', (select jsonb_agg(t.j order by t.mjesto) from (select q.j, q.mjesto from redovi q where q.liga = 7 order by q.mjesto limit 10) t)
  ) into r;
  return r;
end;
$$;

-- Friend leagues on the ladder: each member's league, division and bar this season, best first. Nothing is added to
-- anyone's place: a friend league is only a way to see each other.
create or replace function public.moje_male_lige()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := liga.prijavljen();
  s smallint := liga.sezona(liga.sada());
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', m.id,
      'ime', m.ime,
      'vlasnik', m.vlasnik = uid,
      'clanova', (select count(*) from liga.clanovi_male c where c.liga_id = m.id),
      'mjesto', (
        select 1 + count(*) from liga.clanovi_male c
        left join liga.rang x on x.user_id = c.user_id and x.sezona = s
        where c.liga_id = m.id and coalesce(x.bodovi, 0) > coalesce((select y.bodovi from liga.rang y where y.user_id = uid and y.sezona = s), 0))
    ) order by moje.pridruzen)
    from liga.clanovi_male moje join liga.male_lige m on m.id = moje.liga_id
    where moje.user_id = uid), '[]'::jsonb);
end;
$$;

create or replace function public.mala_liga(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := liga.prijavljen();
  s smallint := liga.sezona(liga.sada());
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
        'ime', i.ime, 'rang', i.rang, 'dots', i.dots,
        'liga', coalesce(x.liga, 0), 'divizija', coalesce(x.divizija, 0), 'xp', coalesce(x.xp, 0), 'bodovi', coalesce(x.bodovi, 0),
        'ja', c.user_id = uid, 'vlasnik', c.user_id = m.vlasnik
      ) order by coalesce(x.bodovi, 0) desc, x.azurirano asc nulls last, c.pridruzen)
      from liga.clanovi_male c
      join liga.igraci i on i.user_id = c.user_id
      left join liga.rang x on x.user_id = c.user_id and x.sezona = s
      where c.liga_id = m.id)
  );
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array['public.objavi_rang(jsonb, jsonb)', 'public.rang_lige()', 'public.moje_male_lige()', 'public.mala_liga(uuid)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end;
$$;
