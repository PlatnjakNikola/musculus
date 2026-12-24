-- What the review of 24 December 2026 found on the server: points and workouts of people in other time zones, made-up
-- days, what friends still saw of someone who had left, duels lost to someone leaving, and news about nothing new.
--
-- Run once in the Supabase SQL Editor after 0007; before or after 0008 makes no difference. Safe to run again. Nothing
-- that is stored gets lost. (Running 0007 again later puts back the older versions: then run this one again too.)

-- ---------------------------------------------------------------------------------------------------------------
-- Points and workouts, checked against the backup

-- XP in the backup between two moments: what a place on the ladder is checked against. It must never be less than what
-- the app gave, so the ends are 14 hours wider (a season starts at midnight where the person is), and one UTC date
-- counts up to 1340: it can hold two of a person's own days at the app's daily 450, and with them the weekly bonus
-- (150), a weigh-in (20) and a test (50) of two weeks. Only days that exist count.
create or replace function liga.xp_razdoblja(uid uuid, od timestamptz, do_ timestamptz) returns integer
language sql stable set search_path = '' as $$
  select coalesce(sum(d.xp), 0)::integer
  from (
    select least(1340, sum(greatest(0, least(600, round((x.e ->> 'xp')::numeric))))) as xp
    from public.kopije k
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(k.podaci -> 'podaci' -> 'xp') = 'array' then k.podaci -> 'podaci' -> 'xp' else '[]'::jsonb end
    ) as x(e)
    join generate_series(((od - interval '14 hours') at time zone 'UTC')::date::timestamp,
                         ((do_ + interval '14 hours') at time zone 'UTC')::date::timestamp, interval '1 day') as dan
      on left(x.e ->> 'datum', 10) = to_char(dan, 'YYYY-MM-DD')
    where k.user_id = uid
      and jsonb_typeof(x.e -> 'xp') = 'number'
      and jsonb_typeof(x.e -> 'datum') = 'string'
      and (x.e ->> 'datum') collate "C" >= liga.iso(od - interval '14 hours') collate "C"
      and (x.e ->> 'datum') collate "C" < liga.iso(least(do_ + interval '14 hours', liga.sada() + interval '10 minutes')) collate "C"
    group by left(x.e ->> 'datum', 10)
  ) d
$$;

-- Finished workouts in a person's cloud copy that week: nobody can claim more than that. The week is the person's own,
-- up to 14 hours before or after the one in Zagreb.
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
    and (x.e ->> 'datum') collate "C" >= liga.iso(liga.pocetak(tj) - interval '14 hours') collate "C"
    and (x.e ->> 'datum') collate "C" < liga.iso(least(liga.pocetak(tj + 7) + interval '14 hours', liga.sada() + interval '10 minutes')) collate "C"
$$;

-- The best rank a person has had, and the best league each season: coming back to it is no news.
alter table liga.igraci add column if not exists najbolji_rang smallint;
update liga.igraci i set najbolji_rang = greatest(liga.rang_broj(i.rang),
    (select max(liga.rang_broj(v.sto)) from liga.vijesti v where v.user_id = i.user_id and v.vrsta = 'rang'))
  where i.najbolji_rang is null;
alter table liga.rang add column if not exists najbolja_liga smallint;
update liga.rang r set najbolja_liga = greatest(r.liga,
    (select max(v.sto::integer) from liga.vijesti v where v.user_id = r.user_id and v.vrsta = 'liga' and v.kljuc like 'liga-' || r.sezona || '-%'))
  where r.najbolja_liga is null;

create or replace function liga.cuvaj_igraca() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- The strongest lifters ever are just under 700. More than 800 is made up, like more than 1000 was before.
  if new.dots > 800 then
    new.dots := null;
  end if;
  new.najbolji_rang := greatest(old.najbolji_rang, liga.rang_broj(new.rang));
  return new;
end;
$$;
create or replace trigger cuvaj_igraca before update of rang, dots on liga.igraci for each row execute function liga.cuvaj_igraca();

create or replace function liga.cuvaj_ligu() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.najbolja_liga := greatest(case when tg_op = 'UPDATE' then old.najbolja_liga end, new.liga);
  return new;
end;
$$;
create or replace trigger cuvaj_ligu before insert or update of liga on liga.rang for each row execute function liga.cuvaj_ligu();

create or replace function liga.vijest_liga() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.liga > old.najbolja_liga then
    perform liga.objavi_vijest(new.user_id, 'liga', new.liga::text, 'liga-' || new.sezona || '-' || new.liga);
  end if;
  return null;
end;
$$;

create or replace function liga.vijest_rang() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- Nothing to compare with the first time.
  if liga.rang_broj(new.rang) > old.najbolji_rang then
    perform liga.objavi_vijest(new.user_id, 'rang', new.rang, 'rang-' || new.rang);
  end if;
  return null;
end;
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Names

-- As in 0002, and a name has to show something: some characters are drawn as nothing at all, or as a space.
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
  if char_length(r) not between 1 and najvise
    or r !~ '[^[:space:]\u00a0\u00ad\u034f\u061c\u115f\u1160\u1680\u17b4\u17b5\u180b-\u180f\u2000-\u200f\u2028-\u202f\u205f-\u206f\u2800\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0\U000e0000-\U000e0fff]' then
    raise exception '%', poruka using errcode = '22023';
  end if;
  return r;
end;
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Duels, news and the messages about them

-- Who a waiting message is about, so it goes with them.
alter table podsjetnici.poruke add column if not exists o_kome uuid[];

-- With the owner's rights, this one and the next: an account deleted in the Supabase dashboard is deleted by a role that
-- can't reach these tables, and then nothing would be deleted at all.
create or replace function podsjetnici.zaboravi_osobu() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from podsjetnici.poruke m where old.user_id = any (m.o_kome);
  return null;
end;
$$;
create or replace trigger zaboravi_osobu after delete on liga.igraci for each row execute function podsjetnici.zaboravi_osobu();

-- Whoever leaves a league leaves its open duel too.
create or replace function liga.izlaz_iz_dvoboja() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from liga.dvoboji d where d.liga_id = old.liga_id and d.user_id = old.user_id and d.postotak is null;
  return null;
end;
$$;

-- As in 0007, with the people it is about.
drop function if exists podsjetnici.javi(uuid, text, text);
create or replace function podsjetnici.javi(uid uuid, naslov text, tekst text, o_kome uuid[]) returns void
language sql set search_path = '' as $$
  insert into podsjetnici.poruke (user_id, naslov, tekst, nastalo, o_kome)
  select uid, left($2, 80), left($3, 200), liga.sada(), $4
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
                                when 'rang' then ' reached ' || p_sto
                                else ' finished the week' end;
  perform podsjetnici.javi(f.user_id, naslov, case when p_vrsta = 'tjedan' then p_sto || ' of ' || p_sto || ' workouts. ' else '' end || 'Send a 👊', array[uid])
  from liga.prijatelji_od(uid) f;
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
      select o.liga_id, o.tjedan, o.par, max(o.p) filter (where not o.odmor) as naj, count(*) filter (where not o.odmor) as igra, count(*) as ljudi
      from otvoreni o group by 1, 2, 3
    ), prvi as (
      select o.liga_id, o.tjedan, o.par, count(*) as koliko
      from otvoreni o join skupine s using (liga_id, tjedan, par) where not o.odmor and o.p = s.naj group by 1, 2, 3
    ), ishod as (
      -- Best alone, or a whole week done. A rest week is no duel, and neither is a week without an opponent. When the
      -- others have left, a whole week still wins: leaving on Sunday can't take that away.
      select o.*, s.naj, case when o.odmor then null
        when s.ljudi = 1 then case when o.p = 100 then true end
        when s.igra < 2 then null
        else o.p = s.naj and o.p > 0 and (s.naj = 100 or p.koliko = 1) end as pobjeda
      from otvoreni o join skupine s using (liga_id, tjedan, par) left join prvi p using (liga_id, tjedan, par)
    ), upisano as (
      update liga.dvoboji d set postotak = i.p, pobjeda = i.pobjeda
      from ishod i where d.liga_id = i.liga_id and d.tjedan = i.tjedan and d.user_id = i.user_id
    )
    select i.user_id, i.p, i.naj, i.pobjeda,
           (select string_agg(g.ime || ' ' || j.p || '%', ', ' order by j.p desc, g.ime)
            from ishod j join liga.igraci g on g.user_id = j.user_id
            where j.liga_id = i.liga_id and j.tjedan = i.tjedan and j.par = i.par and j.user_id <> i.user_id) as drugi,
           array(select j.user_id from ishod j where j.liga_id = i.liga_id and j.tjedan = i.tjedan and j.par = i.par and j.user_id <> i.user_id) as o_kome
    from ishod i where i.pobjeda is not null and i.tjedan = liga.tjedan(liga.sada()) - 7
  loop
    perform podsjetnici.javi(r.user_id,
      case when r.pobjeda then 'You won last week''s duel' when r.p = r.naj then 'Last week''s duel was a draw' else 'You lost last week''s duel' end,
      'You ' || r.p || '%' || coalesce(', ' || r.drugi, '') || '. A new one starts today.', r.o_kome);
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
      select jsonb_agg(jsonb_build_object('liga', m.ime,
        -- The same for the same people in two leagues, and says nothing about who they are.
        'par', (select md5(string_agg(d.user_id::text, ',' order by d.user_id)) from liga.dvoboji d where d.liga_id = moj.liga_id and d.tjedan = tj and d.par = moj.par), 'ljudi', (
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
      select jsonb_agg(jsonb_build_object('liga', m.ime, 'pobjeda', moj.pobjeda,
        'par', (select md5(string_agg(d.user_id::text, ',' order by d.user_id)) from liga.dvoboji d where d.liga_id = moj.liga_id and d.tjedan = tj - 7 and d.par = moj.par), 'ljudi', (
        select jsonb_agg(jsonb_build_object('ime', i.ime, 'ja', d.user_id = uid, 'postotak', d.postotak, 'pobjeda', d.pobjeda) order by d.user_id <> uid, i.ime)
        from liga.dvoboji d join liga.igraci i on i.user_id = d.user_id
        where d.liga_id = moj.liga_id and d.tjedan = tj - 7 and d.par = moj.par
          -- Only people who are still friends and still share: whoever left or turned it off isn't shown any more.
          and (d.user_id = uid or d.user_id in (select f.user_id from liga.prijatelji_od(uid) f))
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
                   else 'For finishing your week.' end, array[uid]);
  end if;
  return (select count(*)::integer from liga.sake s where s.vijest_id = v.id);
end;
$$;

-- Messages about friends that are waiting, one row a phone. Between 8:00 and 22:00 only; one that waited longer than a
-- night is dropped.
create or replace function podsjetnici.uzmi_poruke() returns jsonb
language plpgsql set search_path = '' as $$
declare
  poruke jsonb;
begin
  delete from podsjetnici.poruke where nastalo < liga.sada() - interval '2 days';
  delete from podsjetnici.prijatelji where azurirano < liga.sada() - interval '60 days';
  -- Someone who has left the league, turned duels and news off or deleted the account since is no news any more.
  delete from podsjetnici.poruke m where m.poslano is null
    and exists (select 1 from unnest(m.o_kome) k where k not in (select f.user_id from liga.prijatelji_od(m.user_id) f));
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

revoke all on all functions in schema liga from public, anon, authenticated;
revoke all on all functions in schema podsjetnici from public, anon, authenticated;
revoke all on function public.prijatelji() from public, anon;
revoke all on function public.saka(bigint) from public, anon;
grant execute on function public.prijatelji() to authenticated;
grant execute on function public.saka(bigint) to authenticated;

select 'The fixes are in' as rezultat;
