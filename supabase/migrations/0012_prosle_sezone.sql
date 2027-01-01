-- Where you finished in the seasons that are over. The ladder keeps one row a person for every season (liga.rang, 0004),
-- and nothing writes into an old one, so the places come from there: among the people who are shown in the standings, and
-- yourself. Only your own places, and how many there were; no names.
-- Run once in the Supabase SQL Editor. Nothing to fill in. Safe to run again.

create or replace function public.moje_sezone() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := liga.prijavljen();
  s smallint := liga.sezona(liga.sada());
begin
  return coalesce((
    with poredak as (
      select r.sezona, r.user_id,
             row_number() over (partition by r.sezona order by r.bodovi desc, r.azurirano asc, r.user_id) as mjesto,
             count(*) over (partition by r.sezona) as od
      from liga.rang r join liga.igraci g on g.user_id = r.user_id
      where r.sezona < s and (g.vidljiv or r.user_id = uid)
    )
    select jsonb_agg(jsonb_build_object('sezona', p.sezona, 'mjesto', p.mjesto, 'od', p.od) order by p.sezona desc)
    from poredak p where p.user_id = uid
  ), '[]'::jsonb);
end $$;
revoke all on function public.moje_sezone() from public, anon;
grant execute on function public.moje_sezone() to authenticated;
