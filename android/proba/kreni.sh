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
  for x in 1.1:c45d9f7 1.2:a71a773 1.3:014cada 1.4:826f956 1.5:0447130; do git show "${x#*:}:public/Musculus.apk" > "/tmp/stari/${x#*:}.apk"; done
  echo '[{"verzija":"1.1","commit":"c45d9f7"},{"verzija":"1.2","commit":"a71a773"},{"verzija":"1.3","commit":"014cada"},{"verzija":"1.4","commit":"826f956"},{"verzija":"1.5","commit":"0447130"}]' > /tmp/stari/popis.json
  timeout 1500 node android/proba/stari.mjs "$1" 2>&1 | tee out/stari.txt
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
fi
kill %1
exit 0
