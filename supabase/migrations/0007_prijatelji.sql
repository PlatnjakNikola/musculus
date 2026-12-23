-- Friends in a friend league: a duel every week, news when someone moves up, and a fist bump for it.
--
--   * Duels: on Monday everyone active in a friend league gets an opponent (an odd number makes one group of three).
--     Whoever does more of their own plan that week wins, so three days of three beats four of five. Everyone who
--     finishes the whole week wins, also both of them. The week is counted on Monday at 8:00, Zagreb time.
--   * News: a new league, a new overall rank, a finished week. Written here by the server, never sent by a phone.
--
-- What friends see: your name, how many of your planned workouts you did this week, the news above. Never weights,
-- exercises, bodyweight, age or measurements. Only people who share a friend league with you, and only while you have
-- "Duels and news" on; whoever turns it off is out of both, and their news is deleted.
-- Run once in the Supabase SQL Editor, after 0004 and 0006. Safe to run again. (Running 0006 again later puts back the
-- old sender: then run this one again too.)

alter table liga.igraci add column if not exists dijeli boolean not null default true;

-- One week of one person: workouts planned and done.
create table if not exists liga.tjedni (
  user_id uuid not null references auth.users (id) on delete cascade,
  tjedan date not null,
  plan smallint not null check (plan between 1 and 7),
  gotovo smallint not null check (gotovo between 0 and 30),
  odmor boolean not null default false,
  azurirano timestamptz not null default now(),
  primary key (user_id, tjedan)
);

-- Who plays whom: people with the same `par` in a league's week. The last two are filled in when the week is counted.
create table if not exists liga.dvoboji (
  liga_id uuid not null references liga.male_lige (id) on delete cascade,
  tjedan date not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  par smallint not null,
  postotak smallint check (postotak between 0 and 100),
  pobjeda boolean,
  primary key (liga_id, tjedan, user_id)
);
create index if not exists dvoboji_korisnik on liga.dvoboji (user_id, tjedan);
create index if not exists dvoboji_otvoreni on liga.dvoboji (tjedan) where postotak is null;

create table if not exists liga.vijesti (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  vrsta text not null check (vrsta in ('liga', 'rang', 'tjedan')),
  -- The league's number, the rank's name, or how many workouts the week had.
  sto text not null check (char_length(sto) <= 20),
  -- The same thing is news once.
  kljuc text not null check (char_length(kljuc) <= 60),
  nastalo timestamptz not null default now(),
  unique (user_id, kljuc)
);
create index if not exists vijesti_nastalo on liga.vijesti (nastalo desc);

create table if not exists liga.sake (
  vijest_id bigint not null references liga.vijesti (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  dano timestamptz not null default now(),
  primary key (vijest_id, user_id)
);

-- Phones that want to hear from friends, and what is waiting to be sent to them.
create table if not exists podsjetnici.prijatelji (
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null check (char_length(endpoint) <= 1000),
  pretplata jsonb not null check (octet_length(pretplata::text) <= 1500),
  azurirano timestamptz not null default now(),
  primary key (user_id, endpoint)
);
create table if not exists podsjetnici.poruke (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  naslov text not null check (char_length(naslov) <= 80),
  tekst text not null check (char_length(tekst) <= 200),
  nastalo timestamptz not null default now(),
  poslano timestamptz
);
create index if not exists poruke_korisnik on podsjetnici.poruke (user_id, nastalo);

alter table liga.tjedni enable row level security;
alter table liga.dvoboji enable row level security;
alter table liga.vijesti enable row level security;
alter table liga.sake enable row level security;
alter table podsjetnici.prijatelji enable row level security;
alter table podsjetnici.poruke enable row level security;
revoke all on liga.tjedni, liga.dvoboji, liga.vijesti, liga.sake, podsjetnici.prijatelji, podsjetnici.poruke from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- Helpers (not reachable from the API: both schemas are closed)

create or replace function liga.naziv_lige(l integer) returns text
language sql immutable set search_path = '' as $$
  select (array['Mouse', 'Snake', 'Wolf', 'Eagle', 'Bear', 'Gorilla', 'Lion', 'Dragon'])[l + 1]
$$;

-- "Athlete II" as a number, higher is stronger; null for anything else.
create or replace function liga.rang_broj(r text) returns integer
language sql immutable set search_path = '' as $$
  select array_position(array['Beginner', 'Rookie', 'Athlete', 'Elite', 'Veteran', 'Beast', 'Titan'], split_part(r, ' ', 1)) * 3
       + array_position(array['III', 'II', 'I'], split_part(r, ' ', 2))
$$;

-- Null without a week (least() alone would turn that into 100).
create or replace function liga.postotak(plan integer, gotovo integer) returns integer
language sql immutable set search_path = '' as $$
  select case when plan is not null and gotovo is not null then least(100, round(100.0 * gotovo / plan))::integer end
$$;

-- People who share at least one friend league with this one, when both have duels and news on.
create or replace function liga.prijatelji_od(uid uuid) returns table (user_id uuid)
language sql stable set search_path = '' as $$
  select distinct drugi.user_id
  from liga.clanovi_male moj
  join liga.clanovi_male drugi on drugi.liga_id = moj.liga_id and drugi.user_id <> uid
  join liga.igraci i on i.user_id = drugi.user_id and i.dijeli
  where moj.user_id = uid and exists (select 1 from liga.igraci ja where ja.user_id = uid and ja.dijeli)
$$;

-- Something to send to a person's phones, if any of them wants it. Four a day at most, however lively the friends.
create or replace function podsjetnici.javi(uid uuid, naslov text, tekst text) returns void
language sql set search_path = '' as $$
  insert into podsjetnici.poruke (user_id, naslov, tekst, nastalo)
  select uid, left($2, 80), left($3, 200), liga.sada()
  where exists (select 1 from podsjetnici.prijatelji p where p.user_id = uid)
    and (select count(*) from podsjetnici.poruke m where m.user_id = uid and m.nastalo > liga.sada() - interval '24 hours') < 4
    -- The same two people in two leagues: told once.
    and not exists (select 1 from podsjetnici.poruke m where m.user_id = uid and m.naslov = left($2, 80) and m.tekst = left($3, 200) and m.nastalo > liga.sada() - interval '24 hours')
$$;

create or replace function liga.objavi_vijest(uid uuid, p_vrsta text, p_sto text, p_kljuc text) returns void
language plpgsql set search_path = '' as $$
declare
  novost bigint;
  tko text;
  naslov text;
begin
  select i.ime into tko from liga.igraci i where i.user_id = uid and i.dijeli;
  if tko is null then
    return;
  end if;
  insert into liga.vijesti (user_id, vrsta, sto, kljuc, nastalo) values (uid, p_vrsta, p_sto, p_kljuc, liga.sada())
  on conflict (user_id, kljuc) do nothing returning id into novost;
  if novost is null then
    return;
  end if;
  naslov := tko || case p_vrsta when 'liga' then ' moved up to ' || liga.naziv_lige(p_sto::integer)
                                when 'rang' then ' is ' || p_sto || ' now'
                                else ' finished the week' end;
  perform podsjetnici.javi(f.user_id, naslov, case when p_vrsta = 'tjedan' then p_sto || ' of ' || p_sto || ' workouts. ' else '' end || 'Send a 👊')
  from liga.prijatelji_od(uid) f;
end;
$$;

-- A new league this season, or a stronger overall rank than any before. Both are written by objavi_rang (0004), which
-- has already checked them; a rank that came back after fading is no news.
create or replace function liga.vijest_liga() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.liga > old.liga then
    perform liga.objavi_vijest(new.user_id, 'liga', new.liga::text, 'liga-' || new.sezona || '-' || new.liga);
  end if;
  return null;
end;
$$;
create or replace trigger vijest_liga after update of liga on liga.rang for each row execute function liga.vijest_liga();

create or replace function liga.vijest_rang() returns trigger
language plpgsql set search_path = '' as $$
begin
  if liga.rang_broj(new.rang) > liga.rang_broj(old.rang) and not exists (
    select 1 from liga.vijesti v where v.user_id = new.user_id and v.vrsta = 'rang' and liga.rang_broj(v.sto) >= liga.rang_broj(new.rang)
  ) then
    perform liga.objavi_vijest(new.user_id, 'rang', new.rang, 'rang-' || new.rang);
  end if;
  return null;
end;
$$;
create or replace trigger vijest_rang after update of rang on liga.igraci for each row execute function liga.vijest_rang();

-- Whoever leaves a league leaves its open duel too.
create or replace function liga.izlaz_iz_dvoboja() returns trigger
language plpgsql set search_path = '' as $$
begin
  delete from liga.dvoboji d where d.liga_id = old.liga_id and d.user_id = old.user_id and d.postotak is null;
  return null;
end;
$$;
create or replace trigger izlaz_iz_dvoboja after delete on liga.clanovi_male for each row execute function liga.izlaz_iz_dvoboja();

-- Finished workouts in a person's cloud copy that week: nobody can claim more than that.
create or replace function liga.treninga_u_kopiji(uid uuid, tj date) returns integer
language sql stable set search_path = '' as $$
  select count(*)::integer
  from public.kopije k
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(k.podaci -> 'podaci' -> 'treninzi') = 'array' then k.podaci -> 'podaci' -> 'treninzi' else '[]'::jsonb end
  ) as x(e)
  where k.user_id = uid
    and jsonb_typeof(x.e -> 'zavrseno') = 'string'
    and x.e -> 'vrsta' is null
    and jsonb_typeof(x.e -> 'datum') = 'string'
    and (x.e ->> 'datum') collate "C" >= liga.iso(liga.pocetak(tj)) collate "C"
    and (x.e ->> 'datum') collate "C" < liga.iso(least(liga.pocetak(tj + 7), liga.sada() + interval '10 minutes')) collate "C"
$$;

-- A week is counted on the Monday after it, at 8:00: a phone that was offline on Sunday night still makes it.
create or replace function liga.brojanje(tj date) returns timestamptz
language sql stable set search_path = '' as $$ select ((tj + 7)::timestamp + interval '8 hours') at time zone 'Europe/Zagreb' $$;

-- This week's duels in one league: everyone who opened the app in the last two weeks, in a new order every week. Drawn once,
-- by whoever looks first; people who join later start on Monday.
create or replace function liga.spari(p_liga uuid, tj date) returns void
language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from liga.dvoboji d where d.liga_id = p_liga and d.tjedan = tj) then
    return;
  end if;
  perform pg_advisory_xact_lock(hashtext('musculus-dvoboj:' || p_liga::text));
  if exists (select 1 from liga.dvoboji d where d.liga_id = p_liga and d.tjedan = tj) then
    return;
  end if;
  insert into liga.dvoboji (liga_id, tjedan, user_id, par)
  select p_liga, tj, a.user_id, least((a.r + 1) / 2, greatest(1, a.n / 2))
  from (
    select c.user_id, row_number() over (order by md5(c.user_id::text || tj::text)) as r, count(*) over () as n
    from liga.clanovi_male c join liga.igraci i on i.user_id = c.user_id and i.dijeli
    where c.liga_id = p_liga
      and exists (select 1 from liga.tjedni t where t.user_id = c.user_id and t.azurirano > liga.sada() - interval '14 days')
  ) a
  where a.n >= 2;
end;
$$;

-- Counts every duel whose week is over and tells the people in it, once.
create or replace function liga.zakljuci(p_liga uuid default null) returns void
language plpgsql set search_path = '' as $$
declare
  r record;
begin
  -- Nearly always nothing: don't even take the lock.
  if not exists (select 1 from liga.dvoboji d where d.postotak is null and d.tjedan < liga.tjedan(liga.sada()) and liga.brojanje(d.tjedan) <= liga.sada()
                 and (p_liga is null or d.liga_id = p_liga)) then
    return;
  end if;
  perform pg_advisory_xact_lock(hashtext('musculus-brojanje'));
  for r in
    with otvoreni as (
      select d.liga_id, d.tjedan, d.par, d.user_id, coalesce(t.odmor, false) as odmor, coalesce(liga.postotak(t.plan, t.gotovo), 0) as p
      from liga.dvoboji d left join liga.tjedni t on t.user_id = d.user_id and t.tjedan = d.tjedan
      where d.postotak is null and liga.brojanje(d.tjedan) <= liga.sada() and (p_liga is null or d.liga_id = p_liga)
    ), skupine as (
      select o.liga_id, o.tjedan, o.par, max(o.p) filter (where not o.odmor) as naj, count(*) filter (where not o.odmor) as igra
      from otvoreni o group by 1, 2, 3
    ), prvi as (
      select o.liga_id, o.tjedan, o.par, count(*) as koliko
      from otvoreni o join skupine s using (liga_id, tjedan, par) where not o.odmor and o.p = s.naj group by 1, 2, 3
    ), ishod as (
      -- Best alone, or a whole week done. A rest week is no duel, and neither is a week without an opponent.
      select o.*, s.naj, case when o.odmor or s.igra < 2 then null
        else o.p = s.naj and o.p > 0 and (s.naj = 100 or p.koliko = 1) end as pobjeda
      from otvoreni o join skupine s using (liga_id, tjedan, par) left join prvi p using (liga_id, tjedan, par)
    ), upisano as (
      update liga.dvoboji d set postotak = i.p, pobjeda = i.pobjeda
      from ishod i where d.liga_id = i.liga_id and d.tjedan = i.tjedan and d.user_id = i.user_id
    )
    select i.user_id, i.p, i.naj, i.pobjeda,
           (select string_agg(g.ime || ' ' || j.p || '%', ', ' order by j.p desc, g.ime)
            from ishod j join liga.igraci g on g.user_id = j.user_id
            where j.liga_id = i.liga_id and j.tjedan = i.tjedan and j.par = i.par and j.user_id <> i.user_id) as drugi
    from ishod i where i.pobjeda is not null and i.tjedan = liga.tjedan(liga.sada()) - 7
  loop
    perform podsjetnici.javi(r.user_id,
      case when r.pobjeda then 'You won last week''s duel' when r.p = r.naj then 'Last week''s duel was a draw' else 'You lost last week''s duel' end,
      'You ' || r.p || '%, ' || r.drugi || '. A new one starts today.');
  end loop;
end;
$$;

revoke all on all functions in schema liga from public, anon, authenticated;
revoke all on all functions in schema podsjetnici from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- The API

-- After each backup: this week and the last one as the app counts them, [{"t": Monday, "plan": 4, "gotovo": 3, "odmor": false}].
-- Never more than the finished workouts in the backup. The plan only goes up within a week: lowering it on Sunday doesn't
-- win a duel.
create or replace function public.objavi_tjedne(p_tjedni jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := liga.prijavljen();
  tj date := liga.tjedan(liga.sada());
  e jsonb;
  t date;
  red liga.tjedni;
begin
  if jsonb_typeof(p_tjedni) is distinct from 'array' or octet_length(p_tjedni::text) > 1000 then
    return;
  end if;
  perform liga.osiguraj_igraca(uid);
  for e in select x from jsonb_array_elements(p_tjedni) x limit 2 loop
    continue when jsonb_typeof(e) <> 'object' or coalesce(e ->> 't', '') not in (tj::text, (tj - 7)::text)
      or jsonb_typeof(e -> 'plan') is distinct from 'number' or jsonb_typeof(e -> 'gotovo') is distinct from 'number';
    t := (e ->> 't')::date;
    -- Last week is over once it's counted.
    continue when t < tj and liga.brojanje(t) <= liga.sada();
    insert into liga.tjedni as s (user_id, tjedan, plan, gotovo, odmor, azurirano)
    values (uid, t, least(7, greatest(1, liga.broj_iz(e -> 'plan', 1))),
            least(30, liga.broj_iz(e -> 'gotovo', 0), liga.treninga_u_kopiji(uid, t)),
            coalesce(e -> 'odmor' = 'true'::jsonb, false), liga.sada())
    on conflict (user_id, tjedan) do update set
      plan = greatest(s.plan, excluded.plan), gotovo = excluded.gotovo, odmor = excluded.odmor, azurirano = excluded.azurirano
    returning * into red;
    if red.gotovo >= red.plan and not red.odmor then
      perform liga.objavi_vijest(uid, 'tjedan', red.plan::text, 'tjedan-' || t);
    end if;
  end loop;
end;
$$;

-- Everything the Friends tab shows besides the leagues: this week's duels, last week's results and the news.
create or replace function public.prijatelji()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := liga.prijavljen();
  tj date := liga.tjedan(liga.sada());
  lige uuid[];
  l uuid;
begin
  perform liga.osiguraj_igraca(uid);
  if not (select i.dijeli from liga.igraci i where i.user_id = uid) then
    return jsonb_build_object('tjedan', tj, 'dijeli', false, 'dvoboji', '[]'::jsonb, 'prosli', '[]'::jsonb, 'ceka', false, 'vijesti', '[]'::jsonb);
  end if;
  -- Always in the same order, so two people looking at once never wait for each other.
  select coalesce(array_agg(c.liga_id order by c.liga_id), '{}') into lige from liga.clanovi_male c where c.user_id = uid;
  foreach l in array lige loop
    perform liga.zakljuci(l);
    perform liga.spari(l, tj);
  end loop;
  return jsonb_build_object(
    'tjedan', tj,
    'dijeli', true,
    'dvoboji', coalesce((
      select jsonb_agg(jsonb_build_object('liga', m.ime, 'ljudi', (
        select jsonb_agg(jsonb_build_object(
          'ime', i.ime, 'ja', d.user_id = uid,
          'plan', t.plan, 'gotovo', coalesce(t.gotovo, 0), 'odmor', coalesce(t.odmor, false), 'postotak', coalesce(liga.postotak(t.plan, t.gotovo), 0),
          'pobjeda', (select count(*) from liga.dvoboji w where w.liga_id = d.liga_id and w.user_id = d.user_id and w.pobjeda)
        ) order by d.user_id <> uid, i.ime)
        from liga.dvoboji d join liga.igraci i on i.user_id = d.user_id
        left join liga.tjedni t on t.user_id = d.user_id and t.tjedan = tj
        where d.liga_id = moj.liga_id and d.tjedan = tj and d.par = moj.par
      )) order by moj.liga_id)
      from liga.dvoboji moj join liga.male_lige m on m.id = moj.liga_id
      where moj.user_id = uid and moj.tjedan = tj), '[]'::jsonb),
    'prosli', coalesce((
      select jsonb_agg(jsonb_build_object('liga', m.ime, 'pobjeda', moj.pobjeda, 'ljudi', (
        select jsonb_agg(jsonb_build_object('ime', i.ime, 'ja', d.user_id = uid, 'postotak', d.postotak, 'pobjeda', d.pobjeda) order by d.user_id <> uid, i.ime)
        from liga.dvoboji d join liga.igraci i on i.user_id = d.user_id
        where d.liga_id = moj.liga_id and d.tjedan = tj - 7 and d.par = moj.par
      )) order by moj.liga_id)
      from liga.dvoboji moj join liga.male_lige m on m.id = moj.liga_id
      where moj.user_id = uid and moj.tjedan = tj - 7 and moj.pobjeda is not null), '[]'::jsonb),
    -- In a league with others, but its duels were drawn before they joined.
    'ceka', exists (
      select 1 from unnest(lige) x where not exists (select 1 from liga.dvoboji d where d.liga_id = x and d.tjedan = tj and d.user_id = uid)
        and exists (select 1 from liga.clanovi_male c where c.liga_id = x and c.user_id <> uid)),
    'vijesti', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', v.id, 'ime', i.ime, 'ja', v.user_id = uid, 'vrsta', v.vrsta, 'sto', v.sto, 'nastalo', v.nastalo,
        'saka', (select count(*) from liga.sake s where s.vijest_id = v.id),
        'moja', exists (select 1 from liga.sake s where s.vijest_id = v.id and s.user_id = uid)
      ) order by v.nastalo desc, v.id desc)
      from (
        select n.* from liga.vijesti n
        where n.nastalo > liga.sada() - interval '14 days'
          and (n.user_id = uid or n.user_id in (select f.user_id from liga.prijatelji_od(uid) f))
        order by n.nastalo desc, n.id desc limit 20
      ) v join liga.igraci i on i.user_id = v.user_id), '[]'::jsonb)
  );
end;
$$;

-- A fist bump: one from each friend, never to yourself. Returns how many there are now, null when it isn't yours to give.
create or replace function public.saka(p_vijest bigint)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := liga.prijavljen();
  v liga.vijesti;
  nova bigint;
begin
  select * into v from liga.vijesti where id = p_vijest and nastalo > liga.sada() - interval '14 days';
  if v.id is null or v.user_id not in (select f.user_id from liga.prijatelji_od(uid) f) then
    return null;
  end if;
  insert into liga.sake (vijest_id, user_id) values (v.id, uid) on conflict do nothing returning vijest_id into nova;
  if nova is not null then
    perform podsjetnici.javi(v.user_id, (select i.ime from liga.igraci i where i.user_id = uid) || ' sent you a 👊',
      case v.vrsta when 'liga' then 'For moving up to ' || liga.naziv_lige(v.sto::integer) || '.'
                   when 'rang' then 'For reaching ' || v.sto || '.'
                   else 'For finishing your week.' end);
  end if;
  return (select count(*)::integer from liga.sake s where s.vijest_id = v.id);
end;
$$;

-- Duels and news on or off. Off means out: the open duel and all of your news go.
create or replace function public.postavi_dijeljenje(p_da boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := liga.prijavljen();
begin
  perform liga.osiguraj_igraca(uid);
  update liga.igraci set dijeli = coalesce(p_da, dijeli) where user_id = uid;
  if p_da = false then
    delete from liga.dvoboji where user_id = uid and postotak is null;
    delete from liga.vijesti where user_id = uid;
    delete from liga.sake where user_id = uid;
  end if;
end;
$$;

-- This phone wants (or no longer wants) messages about friends.
create or replace function public.javi_prijatelje(p_pretplata jsonb, p_da boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := liga.prijavljen();
  adresa text := p_pretplata ->> 'endpoint';
begin
  if adresa is null or adresa !~ '^https://(fcm\.googleapis\.com|web\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com)/'
    or char_length(adresa) > 1000 or jsonb_typeof(p_pretplata -> 'keys') is distinct from 'object' then
    raise exception 'not a push address' using errcode = '22023';
  end if;
  -- A phone belongs to whoever is signed in on it now.
  delete from podsjetnici.prijatelji where endpoint = adresa and (user_id <> uid or p_da is not true);
  if p_da is not true then
    return;
  end if;
  insert into podsjetnici.prijatelji (user_id, endpoint, pretplata, azurirano)
  values (uid, adresa, jsonb_build_object('endpoint', adresa, 'keys', p_pretplata -> 'keys'), liga.sada())
  on conflict (user_id, endpoint) do update set pretplata = excluded.pretplata, azurirano = excluded.azurirano;
  -- Five phones a person; the ones not opened the longest go first.
  delete from podsjetnici.prijatelji f where f.user_id = uid and f.endpoint in (
    select o.endpoint from podsjetnici.prijatelji o where o.user_id = uid order by o.azurirano desc offset 5);
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array['public.objavi_tjedne(jsonb)', 'public.prijatelji()', 'public.saka(bigint)', 'public.postavi_dijeljenje(boolean)', 'public.javi_prijatelje(jsonb, boolean)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Sending

-- Messages about friends that are waiting, one row a phone. Between 8:00 and 22:00 only; one that waited longer than a
-- night is dropped.
create or replace function podsjetnici.uzmi_poruke() returns jsonb
language plpgsql set search_path = '' as $$
declare
  poruke jsonb;
begin
  delete from podsjetnici.poruke where nastalo < liga.sada() - interval '2 days';
  delete from podsjetnici.prijatelji where azurirano < liga.sada() - interval '60 days';
  if extract(hour from liga.sada() at time zone 'Europe/Zagreb') not between 8 and 21 then
    return null;
  end if;
  with uzete as (
    update podsjetnici.poruke m set poslano = liga.sada()
    where m.poslano is null and m.nastalo > liga.sada() - interval '14 hours' returning m.id, m.user_id, m.naslov, m.tekst
  )
  select jsonb_agg(jsonb_build_object('pretplata', p.pretplata, 'naslov', u.naslov, 'tekst', u.tekst, 'vrsta', 'prijatelji') order by u.id)
    into poruke from uzete u join podsjetnici.prijatelji p on p.user_id = u.user_id;
  return poruke;
end;
$$;
revoke all on function podsjetnici.uzmi_poruke() from public, anon, authenticated;

-- What runs every five minutes (set up in 0006): workout reminders as before, and now friends too. Trouble with friends
-- never holds up a reminder.
create or replace function podsjetnici.posalji() returns void
language plpgsql security definer set search_path = '' as $$
declare
  p podsjetnici.postavke;
  dospjeli jsonb;
begin
  select * into p from podsjetnici.postavke;
  if not found then return; end if;
  dospjeli := coalesce(podsjetnici.uzmi_dospjele(), '[]'::jsonb);
  begin
    perform liga.zakljuci();
    dospjeli := dospjeli || coalesce(podsjetnici.uzmi_poruke(), '[]'::jsonb);
  exception when others then
    raise warning 'friends: %', sqlerrm;
  end;
  if dospjeli = '[]'::jsonb then return; end if;
  perform net.http_post(url := p.adresa, body := jsonb_build_object('red', dospjeli),
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || p.lozinka), timeout_milliseconds := 30000);
end $$;
revoke all on function podsjetnici.posalji() from public, anon, authenticated;

select 'Friends are ready' as rezultat;
