# How it works

Everything you log is written to the phone first. The app works without an account and without a connection; the servers only add a backup, a second phone, leagues and notifications.

```mermaid
flowchart LR
  subgraph phone[Phone]
    ui[Screens] --> db[(IndexedDB)]
    photos[(Photos, never sent)]
    sw[Service worker: offline, messages]
  end
  db -- backup, one per account --> kopije[(Supabase: backup)]
  db -- rank and points, never weights --> liga[(Supabase: leagues)]
  ui -- end of a rest --> odmor[Vercel: /api/odmor]
  odmor --> ceka[(Supabase: waiting rests)]
  ceka -- every 10 s --> slanje[Vercel: /api/podsjetnici]
  pods[(Supabase: reminders, news)] -- every 5 min --> slanje
  slanje --> push[Google, Apple, Mozilla, Microsoft] --> sw
  ui -- errors, never whose --> greske[(Supabase: error counts)]
  slanje -- failures --> greske
  google[Google sign-in] -- token --> auth[Supabase Auth]
```

## Every way in

The app's own server has two addresses:

| Address | Who may call it | What it does |
| --- | --- | --- |
| `POST /api/odmor` | the app's own page, with the phone's notification address and keys | leaves a rest with the database, which counts requests by phone and by network |
| `POST /api/podsjetnici` | only the database, with a password | sends the messages it's handed, keeps nothing |

Everything else goes straight to Postgres. No table can be written directly, and only your own backup can be read; the rest are functions that take who you are from the sign-in, never from what the app sends.

| Functions | For |
| --- | --- |
| `spremi_kopiju`, `obrisi_racun` | the backup, and deleting the account with everything in it |
| `objavi_rang`, `azuriraj_ligu`, `moja_liga`, `rang_lige`, `moje_sezone`, `dots_ljestvica`, `postavi_igraca` | the league: your place now and in past seasons, the ladder, your name |
| `stvori_malu_ligu`, `moje_male_lige`, `mala_liga`, `pozivnica`, `pridruzi_se`, `preimenuj_malu_ligu`, `napusti_malu_ligu`, `izbaci_iz_male_lige`, `obrisi_malu_ligu` | friend leagues |
| `objavi_tjedne`, `prijatelji`, `saka`, `postavi_dijeljenje` | duels, news, fist bumps, and turning them off |
| `postavi_podsjetnike`, `javi_prijatelje` | which phone gets which messages |
| `cekaj_odmor` | the app's server only, with a password |
| `javi_gresku`, `zdravlje` | counting errors without saying whose, and the numbers of them for the daily check. Anyone may call these two; the first only takes short plain values, the second only gives counts |

`src/lib/bazaPrava.test.ts` runs every migration on a real Postgres and holds this list to the letter: a new table or function fails there until someone decides who it's for. In the same test a stranger calls all of them with other people's ids.

## When something breaks

An error in the app, in saving to the cloud, in the phone's own database or in sending a message is counted in `zapisi.greske`: what it says with everything personal taken out, the kind of screen, the version (the commit) and the kind of phone. One row per error and day. Four times a day `scripts/provjeri-zdravlje.mjs` looks from outside if the page, the server and the database answer and if anything new broke; if so, its run on GitHub fails and an email goes out. Read the errors in the Supabase Table Editor.

## Two phones, one account

A backup names the revision it builds on. When another phone was faster, the server refuses it, the app takes that version in, joins both workout by workout and sends the result. Deleting leaves a mark, so a workout deleted on one phone doesn't come back from the other. When the workouts on the phone may be someone else's, the app asks before joining anything. The rules are in `src/lib/spajanje.ts`, and `src/dvaMobitela.test.ts` plays random days on two phones against them.

The sets are most of a backup, and almost all of it repeats: 2 MB after three years. The app can already read them packed to a tenth of that (`src/lib/stisnuto.ts`, version 2 of the copy); it will start sending them that way once every phone in use can read it.

## Languages

Every text in the code is in English and is its own key: `prevedi('Start workout')`, with `{0}` for what is filled in, `prevediRedak` for a sentence with a link or bold words in it, and `mn(3, 'set')` for a counted noun. The other languages are lists from those keys to their words in `src/jezici`, and how to do each exercise is in a list of its own.

`main.tsx` loads the list before the app's own code, so a text may stand in a constant, and picking another language in Settings loads the app again. Somebody new gets the phone's language; a phone that had the app before it had languages stays in English until they pick another. The lists in use are kept on the phone, so they are there without a connection.

`node scripts/jezici.mjs hr` prints what a list still lacks. `src/lib/jezici.test.ts` fails when a text is missing from a list, when a list has one that is no longer used, or when a translation loses something that is filled in.

Names of exercises, ranks and leagues stay in English. So do a plan's own names: a plan keeps the words it was made with.

## Where things are

| | |
| --- | --- |
| `src/screens`, `src/components` | what you see |
| `src/lib` | the rules: progression, ranks, leagues, plans, sync. No React, so all of it has tests |
| `src/data` | exercises, programs, figures |
| `supabase/migrations` | the database, in order |
| `api` | the two server functions |
| `public` | the page about the app at `/about` (its steps for an iPhone are in `about-files/about.js`), the rules of use and privacy, icons, the Android file |
| `e2e` | the whole app in Chrome, as an Android app and in Safari's engine |
| `docs` | [publishing and going back](release.md), [backup of the database](backup.md) |

Names in the code are Croatian, the app speaks English, Croatian and German.
