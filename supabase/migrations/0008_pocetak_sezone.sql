-- Where a season starts for someone whose last season never reached the server (the first sign-in comes after it):
-- worked out from the XP in the backup, instead of from the bottom. Without this the place the app sends was cut down.
-- Matters from season 2 on (1 July 2027). Run once in the Supabase SQL Editor after 0007. Safe to run again.

-- Half of the league before, rounded up, season by season: the league kept here, or the highest one the backup's XP
-- could have reached that season, whichever is higher: someone signed out since spring has an old one kept here. The XP
-- in the backup is trusted no more than it already is within a season.
create or replace function liga.pocetna_liga(uid uuid, s smallint) returns integer
language plpgsql stable set search_path = '' as $$
declare
  pocetna integer := 0;
  zadnja integer;
begin
  for k in 1 .. s - 1 loop
    select m.liga into zadnja from liga.mjesto_iz_bodova(
      liga.bodovi_mjesta(pocetna, 0, 0) + liga.xp_razdoblja(uid, liga.sezona_od(k::smallint), liga.sezona_od((k + 1)::smallint))) m;
    zadnja := greatest(zadnja, (select r.liga from liga.rang r where r.user_id = uid and r.sezona = k));
    pocetna := ceil((zadnja + 1) / 2.0)::integer - 1;
  end loop;
  return pocetna;
end;
$$;
revoke all on function liga.pocetna_liga(uuid, smallint) from public, anon, authenticated;

-- As in 0004, with that start.
create or replace function public.objavi_rang(p_stanje jsonb, p_javno jsonb default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := liga.prijavljen();
  s smallint := liga.sezona(liga.sada());
  pocetna integer := liga.pocetna_liga(uid, s);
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
revoke all on function public.objavi_rang(jsonb, jsonb) from public, anon;
grant execute on function public.objavi_rang(jsonb, jsonb) to authenticated;

select 'The next season is ready' as rezultat;
