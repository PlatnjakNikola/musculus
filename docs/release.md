# Publishing, and going back

## The website

Everything on `main` is published by Vercel within a minute or two. The app on a phone takes the new version the next time it opens with a connection.

Each change has a branch of its own and reaches `main` as one merge commit that says what it does and why. Before merging:

- Something small: the tests of what it touches, locally.
- Changes to logging a workout, data, the account, the league or Android: push the same commit to `proba-android`. `Provjera` (types, logic, database rules, build, a walk through the app in Chrome and in Safari's engine) and `Android proba` run there; merge when both are green and `izvjestaj.txt` on the branch `android-slike` has nothing that failed.
- After the push to `main`, `Provjera` runs once more on what is published.
- A change to the phone's database (`src/db.ts`) has a new version number there and a test that opens an old one.
- A change to Supabase is a new file in `supabase/migrations`. Old files are never edited or deleted.

Going back: revert the commit on `main` and push. That is the way that always works.

```bash
git revert <commit>
git push origin main
```

Vercel can also put an earlier deployment back (Deployments, the three dots, Instant Rollback). It is faster, but the free plan deletes old deployments, and after it new pushes are not published until the rollback is undone there.

Going back is safe only if the older app can read what the newer one wrote. A version number in `src/db.ts` never goes down: a phone that has opened version 3 can't be opened by an app that knows version 2. After such a change, fix it with a new version instead of going back.

## The database

Migrations are run by hand in Supabase's SQL editor, in order. Each one can be run twice.

Before a new one:

1. Make a copy: run the workflow `Database copy` by hand and wait for it to turn green ([backup.md](backup.md)).
2. Publish the app that works with both the old and the new database first, then run the migration.

Going back: write a new migration that undoes the change. The copy is for lost data, and it goes into a separate, empty project, never over the live one.

If the database is down, the app keeps working: workouts are saved on the phone and go up when the server answers again.

## The Android app

1. Raise `verzija` and `versionName` in `android/app/build.gradle`, `NAJNOVIJI_APK` and `APK_VERZIJA` in `src/lib/apk.ts`, and `public/apk.json`.
2. Run the workflow `Android app`, sign the APK outside this repo, and put it in `public/Musculus.apk` and, under the name with its version, in `public/Musculus.zip`.
3. `npm test` checks that the numbers match, that both files hold the same APK, and that it asks for no new permission.
4. Run `Android proba` with `nadogradnja`: the update from the published APK to this one.

Going back: Android never installs a lower number over a higher one. Build the older code again with a higher number. Every published APK is in the history of `public/Musculus.apk`.

## Turning "Support Musculus" on

The window is at `/postavke/podrska`; the row in Settings is only for the owner's account until `PODRSKA.svima` in `src/lib/podrska.ts` is on. It is a tip on Stripe's own page, so there is no key and no server part.

1. In Stripe make two Payment Links: one for 3 €, once, and one where customers choose what to pay (3 € suggested, 1 € at least).
2. Put both addresses into `PODRSKA`. Addresses with `/test_` in them take no real money.
3. Before everybody sees it: real addresses, and payments through Stripe in the terms and the privacy policy. A test fails when it is on for everybody with a test address.

