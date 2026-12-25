#!/bin/bash
# Serves the built app to the emulator and walks through it (proba.mjs). Never fails the emulator step: what went wrong
# is in out/izvjestaj.txt.
mkdir -p out
node android/proba/server.mjs > out/server.txt 2>&1 &
sleep 4
adb reverse tcp:4199 tcp:4199
if [ "$2" = stari ]; then
  # Every published APK, from git, on a phone that already knows the site from before the update screen existed.
  mkdir -p /tmp/stari
  for x in 1.1:99862fb 1.2:742309c 1.3:35c8ea8 1.4:b492281 1.5:d8c95df 1.6:385ee31; do git show "${x#*:}:public/Musculus.apk" > "/tmp/stari/${x#*:}.apk"; done
  echo '[{"verzija":"1.1","commit":"99862fb"},{"verzija":"1.2","commit":"742309c"},{"verzija":"1.3","commit":"35c8ea8"},{"verzija":"1.4","commit":"b492281"},{"verzija":"1.5","commit":"d8c95df"},{"verzija":"1.6","commit":"385ee31"}]' > /tmp/stari/popis.json
  timeout 1500 node android/proba/stari.mjs "$1" 2>&1 | tee out/stari.txt
  kill %1
  exit 0
fi
if [ "$2" = zip ]; then
  curl -sfL -o /tmp/objavljeni.apk https://musculus-psi.vercel.app/Musculus.apk
  timeout 600 node android/proba/zip.mjs "$1" /tmp/objavljeni.apk 2>&1 | tee out/zip.txt
  kill %1
  exit 0
fi
if [ "$2" = azuriranje ]; then
  # The app updating itself, with the test builds the workflow made.
  timeout 1200 node android/proba/azuriranje.mjs "$1" 2>&1 | tee out/azuriranje.txt
  kill %1
  exit 0
fi
[ "$2" = nadogradnja ] || timeout 1200 node android/proba/proba.mjs "$1" 2>&1 | tee out/izvjestaj.txt
# When public/ holds a newer APK than the live site, the update to it is walked through too: from the live one, and from
# the very first one (1.1), which someone may still have.
curl -sfL -o /tmp/objavljeni.apk https://musculus-psi.vercel.app/Musculus.apk
curl -sfL -o /tmp/prvi.apk https://raw.githubusercontent.com/PlatnjakNikola/musculus/99862fbccece154e51e3830a5fc715a6ad6de620/public/Musculus.apk
if ! cmp -s /tmp/objavljeni.apk public/Musculus.apk; then
  timeout 800 node android/proba/nadogradnja.mjs "$1" /tmp/objavljeni.apk n 2>&1 | tee out/nadogradnja.txt
  timeout 800 node android/proba/nadogradnja.mjs "$1" /tmp/prvi.apk p 2>&1 | tee out/nadogradnja-prvi.txt
  timeout 400 node android/proba/zip.mjs "$1" /tmp/objavljeni.apk 2>&1 | tee out/zip.txt
fi
kill %1
exit 0
