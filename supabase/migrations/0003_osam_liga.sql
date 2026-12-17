-- Two more leagues above Gorilla: Lion (6) and Dragon (7). Run it once in the Supabase SQL editor after 0002;
-- running it again changes nothing. The app already shows eight leagues; until this runs, nobody goes past Gorilla.

alter table liga.igraci drop constraint if exists igraci_liga_check;
alter table liga.igraci add constraint igraci_liga_check check (liga between 0 and 7);
alter table liga.grupe drop constraint if exists grupe_liga_check;
alter table liga.grupe add constraint grupe_liga_check check (liga between 0 and 7);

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
  if ja.mjesto <= liga.gore(ja.n) and ja.xp > 0 and trenutna < 7 then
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
