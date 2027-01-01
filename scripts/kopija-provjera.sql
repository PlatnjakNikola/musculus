-- After a trial restore: does the database work, or does it only have the right number of rows?
do $$
declare uid uuid; n bigint; svi bigint; najveci bigint; novi bigint;
begin
  select count(*) into n from pg_class c join pg_namespace s on s.oid = c.relnamespace
    where s.nspname in ('public', 'liga', 'podsjetnici') and c.relkind = 'r' and not c.relrowsecurity;
  if n > 0 then raise exception '% tables without row level security', n; end if;

  select count(*) into n from public.kopije k left join auth.users u on u.id = k.user_id where u.id is null;
  if n > 0 then raise exception '% backups without an account', n; end if;
  select count(*) into n from auth.users u left join auth.identities i on i.user_id = u.id where i.user_id is null;
  if n > 0 then raise exception '% accounts nobody could sign in to', n; end if;

  -- Someone signed in sees their own backup and nobody else's.
  select user_id into uid from public.kopije order by user_id limit 1;
  select count(*) into svi from public.kopije;
  perform set_config('request.jwt.claim.sub', uid::text, true);
  set local role authenticated;
  select count(*) into n from public.kopije;
  if n <> 1 then raise exception 'a person sees % backups instead of their own', n; end if;
  perform public.azuriraj_ligu(null);
  reset role;

  -- A new league member gets a number nobody has: the counters came back too.
  select coalesce(max(clan), 0) into najveci from liga.clanovi_male;
  select nextval(pg_get_serial_sequence('liga.clanovi_male', 'clan')) into novi;
  if novi <= najveci then raise exception 'the next member would get a number that is taken'; end if;
  raise info 'The restored database works: % people with a backup, each sees only their own', svi;
end $$;
