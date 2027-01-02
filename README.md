# Musculus

Gym log with ranks. *Musculus* is Latin for muscle, literally "little mouse".

**[See what it does](https://musculus-psi.vercel.app/about)** or **[open it](https://musculus-psi.vercel.app)** · web app for iPhone and Android, with an APK for Android

![Today, a workout and strength ranks](docs/screens.png)

- Plans for 2 to 6 days a week, 13 ready programs, or your own from notes, a sheet, Hevy or Strong
- Suggests the next weight from what you did last time, and swaps an exercise when something hurts
- Rank for each muscle group from Beginner to Titan, by bodyweight, sex and age
- League that counts hard sets, weekly duels with friends
- Works offline. Data stays on the phone; signing in adds a backup and a second phone

React, TypeScript, Vite, Dexie, Supabase, Vercel. [How it works](docs/how-it-works.md): where the data goes, every address and function, two phones on one account.

```bash
npm install
npm run dev
npm test          # logic, database and SQL rules
npm run build && npm run e2e
```

The backup, league and duels run on Supabase: run `supabase/migrations` in order and put your project's address and public key in `.env`.
