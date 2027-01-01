-- What goes wrong, counted. A phone or the app's server says which error it met, on which kind of screen and in which
-- version, and nothing about the person: no account, no address, no text someone typed. The same error on the same day is
-- one row with a number, so a thousand phones with one problem are one line to read.
-- Read it in the Supabase Table Editor: schema "zapisi", table "greske". A GitHub check asks zdravlje() a few times a day
-- and sends an email when something new breaks (.github/workflows/zdravlje.yml).
-- Run once in the Supabase SQL Editor. Nothing to fill in. Safe to run again.

create schema if not exists zapisi;
revoke all on schema zapisi from public, anon, authenticated;

create table if not exists zapisi.greske (
  dan date not null,
  vrsta text not null,
  poruka text not null,
  mjesto text not null,
  verzija text not null,
  platforma text not null,
  broj integer not null,
  prva timestamptz not null,
  zadnja timestamptz not null,
  primary key (dan, vrsta, poruka, mjesto, verzija, platforma)
);
alter table zapisi.greske enable row level security;
revoke all on zapisi.greske from public, anon, authenticated;

-- One more time the same error. Anyone may call it, since errors also happen to people who never signed in; so it takes
-- only short, plain values, keeps at most 300 different errors a day, and nobody can read anything back.
create or replace function public.javi_gresku(p_vrsta text, p_poruka text, p_mjesto text, p_verzija text, p_platforma text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  danas date := (now() at time zone 'utc')::date;
  tekst text := left(regexp_replace(coalesce(p_poruka, ''), '[[:cntrl:]]+', ' ', 'g'), 200);
begin
  if p_vrsta is null or p_vrsta not in ('app', 'sync', 'baza', 'push', 'server') or tekst = ''
    or p_mjesto is null or p_mjesto !~ '^[a-zA-Z/:_-]{0,60}$' or p_verzija is null or p_verzija !~ '^[a-z0-9.]{1,20}$'
    or p_platforma is null or p_platforma not in ('iPhone', 'Android', 'Android app', 'computer', 'server') then
    raise exception 'not an error report' using errcode = '22023';
  end if;
  update zapisi.greske set broj = least(broj + 1, 1000000), zadnja = now()
    where dan = danas and vrsta = p_vrsta and poruka = tekst and mjesto = p_mjesto and verzija = p_verzija and platforma = p_platforma;
  if found then return; end if;
  if (select count(*) from zapisi.greske where dan = danas) >= 300 then return; end if;
  insert into zapisi.greske (dan, vrsta, poruka, mjesto, verzija, platforma, broj, prva, zadnja)
    values (danas, p_vrsta, tekst, p_mjesto, p_verzija, p_platforma, 1, now(), now())
    on conflict (dan, vrsta, poruka, mjesto, verzija, platforma) do update set broj = least(greske.broj + 1, 1000000), zadnja = now();
  delete from zapisi.greske where dan < danas - 60;
end $$;
revoke all on function public.javi_gresku(text, text, text, text, text) from public;
grant execute on function public.javi_gresku(text, text, text, text, text) to anon, authenticated;

-- How the app is, in numbers only: kinds of errors never met before the last so many hours, how often anything broke in
-- them, and whether the database's clock still hands over rests and reminders. Nothing that says what broke, or for whom.
create or replace function public.zdravlje(p_sati integer default 24) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  od timestamptz := now() - make_interval(hours => least(greatest(coalesce(p_sati, 24), 1), 168));
  sat jsonb := '{}';
  posao text;
  uredan boolean;
begin
  if to_regclass('cron.job_run_details') is not null then
    foreach posao in array array['musculus-odmori', 'musculus-podsjetnici'] loop
      execute 'select count(*) = 0 or bool_or(d.status = ''succeeded'' and d.start_time > now() - interval ''20 minutes'')
        from cron.job j left join cron.job_run_details d on d.jobid = j.jobid and d.start_time > now() - interval ''1 hour'' where j.jobname = $1'
        into uredan using posao;
      sat := sat || jsonb_build_object(posao, coalesce(uredan, false));
    end loop;
  end if;
  return jsonb_build_object(
    'nove', (select count(*) from (select vrsta, poruka from zapisi.greske group by vrsta, poruka having min(prva) > od) x),
    'puta', (select coalesce(jsonb_object_agg(vrsta, n), '{}') from (select vrsta, sum(broj) n from zapisi.greske where zadnja > od group by vrsta) x),
    'sat', sat);
end $$;
revoke all on function public.zdravlje(integer) from public;
grant execute on function public.zdravlje(integer) to anon, authenticated;

select 'Errors are counted' as rezultat;
