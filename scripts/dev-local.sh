#!/bin/sh

snapshot=.firebase/local-emulators
app='vite --mode emulator'

# Restore the snapshot without recreating demo accounts or overwriting saved changes.
if [ ! -f "$snapshot/firebase-export-metadata.json" ]; then
  app="node scripts/seed.js && $app"
fi

exec firebase emulators:exec --only firestore,auth --ui --project demo-fast-app \
  --import "$snapshot" --export-on-exit "$snapshot" "$app"
