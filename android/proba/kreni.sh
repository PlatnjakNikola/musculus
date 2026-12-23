#!/bin/bash
# Serves the built app to the emulator and walks through it (proba.mjs). Never fails the emulator step: what went wrong
# is in out/izvjestaj.txt.
mkdir -p out
npx vite preview --port 4199 --strictPort --host 127.0.0.1 > out/server.txt 2>&1 &
sleep 4
adb reverse tcp:4199 tcp:4199
[ "$2" = nadogradnja ] || timeout 1200 node android/proba/proba.mjs "$1" 2>&1 | tee out/izvjestaj.txt
# When public/ holds a newer APK than the live site, the update from one to the other is walked through too.
curl -sfL -o /tmp/objavljeni.apk https://musculus-psi.vercel.app/Musculus.apk
if ! cmp -s /tmp/objavljeni.apk public/Musculus.apk; then
  timeout 500 node android/proba/nadogradnja.mjs "$1" /tmp/objavljeni.apk 2>&1 | tee out/nadogradnja.txt
fi
kill %1
exit 0
