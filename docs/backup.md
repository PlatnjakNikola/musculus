# Backup of the database

Every night a workflow in a **private** repository copies the Supabase database, locks the copy with a password, keeps it for 30 days, and then restores it into an empty Postgres to see that it works. When any of that fails, GitHub sends an email.

In the copy: accounts, everyone's cloud backup, leagues. Not in it: phone addresses and the password for reminders, so a restored project can't send anything to real people. Phones give their address again when the app is opened.

It works on Supabase's free plan, which makes no copies of its own, and on GitHub's free plan.

## Setting it up

0. Publish the privacy policy that says a locked copy is kept on GitHub for 30 days. It is written and waits in commit `4fe7427` (`public/privacy.html`, `public/privatnost.html`, `src/lib/pristanak.ts`).
1. Make a new private repository, for example `musculus-backup`.
2. In Supabase press **Connect**, pick **Session pooler**, and copy the address (port 5432). Put the database password in it. If nobody remembers the password, a new one can be set in Supabase under Database, Settings; the app doesn't use it.
3. In the private repository open Settings, Secrets and variables, Actions, and add two secrets:
   - `BAZA`: the address from step 2
   - `LOZINKA`: a long password for the copies. Keep it in a password manager too. Without it a copy can't be opened by anyone.
4. Put [database-copy.yml](database-copy.yml) there as `.github/workflows/database-copy.yml`.
5. Open Actions, `Database copy`, Run workflow. Green means that there is a copy and that it came back whole.

## Getting the data back

1. Make a new, empty Supabase project in the same region.
2. In the private repository open the last good run and download `musculus-database`.
3. With this repo at the version that was live, run:

   ```bash
   BAZA="<Session pooler address of the NEW project>" LOZINKA="<password of the copies>" scripts/kopija.sh vrati musculus.gpg
   ```

   It runs the migrations, puts the data in and compares the number of rows. It refuses a project that already has accounts. `psql`, `pg_restore` and `gpg` have to be installed, or Docker with `PG_ALAT="docker run --rm -i --network host postgres:17"`.
4. In the new project: turn on sign-in with Google with the same client ID, and put the password for reminders into `podsjetnici.postavke` (see `0006_podsjetnici.sql`).
5. Put the new address and key into `.env` and publish.
6. Anyone who deleted their account after the copy was made is in it again. Delete those accounts.

What was written after the last copy is still on people's phones: the app sends it again by itself.

`scripts/kopija-test.sh` tries all of this with made-up people on every pull request.
