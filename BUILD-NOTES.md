# How to build and publish a version

Read this before cutting a build. Two silent failures have cost real bugs.

## Web app (this repo, folder `app/`)

1. Sources are the numbered parts in the workspace: `part1.js` … `partN.js` plus `index.html`.
   The app is one file at runtime: `cat $(ls part*.js | sort -V) > app.js && cp app.js /tmp/app.mjs && node --check /tmp/app.mjs`.
2. Copy the built `app.js` **and** `index.html` into `app/` in this repo. Forgetting one leaves the
   site serving old code while the APK carries new code — check that the live `app.js` hash equals
   the packaged one after the push.
3. Bump the service-worker cache version in `app/sw.js` (`const V = "ayoubai-vN"`) on **every**
   `app.js` change, or a shipped fix looks unshipped.
4. Push, wait 40–60s, then fetch the live `app.js` and compare its sha256.

## Android APK

1. `assets/app.js` and `assets/index.html` in the Android project must be the same files that were
   just built — copy them in before compiling.
2. **Set `android:versionCode` and `android:versionName` in `AndroidManifest.xml` explicitly.** A
   `sed` that assumed the previous values silently failed three times, so 1.57–1.59 shipped with
   versionCode 56 while `version.json` claimed 59 — the app then honestly reported "update
   available" right after installing. Use `sed -E 's/android:versionCode="[0-9]+"/…/'
   's/android:versionName="[0-9.]+"/…/'` and **verify with `aapt2 dump badging` on the signed APK**.
3. Build: `javac` → `d8` → **`cp dexout/classes.dex classes.dex`** (a stale `classes.dex` shipped
   once) → `aapt2 compile` → `aapt2 link` → `zip -q base.apk classes.dex` → `zipalign` → `apksigner`.
4. Verify the delivered file: size, sha256, `versionCode`/`versionName` from badging, signature,
   and the `assets/app.js` hash inside the APK against the live site.

## `app/version.json`

`code` must equal the APK's real `versionCode` and `sha256` must equal the published APK's hash.
The in-app update check compares remote `code` with the installed `versionCode`; if they disagree,
users see a permanent "update available".

## Tests

`node test/intent-test.mjs` runs the intent suite straight from `app/app.js` (68 phrasings across
sign-in, add-credentials, create-account, close-session and negatives).
