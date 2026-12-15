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

## Building without the original Android project (added 15 Dec 2026)

The Android source (MainActivity.java and friends) lived only in a previous agent's workspace. It
was recovered from the shipped APK with `jadx` into `android/recovered/` for reference, but the
authoritative native code is the `classes.dex` inside `app/AYOUB-Ai.apk`.

For a web-only change the safe recipe is an APK rebuild that leaves resources and the dex byte-identical:

1. `apktool d -f -r -s -o /tmp/dec app/AYOUB-Ai.apk` (`-r` keeps `resources.arsc`, `-s` keeps `classes.dex`).
2. Copy the built `app.js`, `index.html`, `sw.js`, `manifest.webmanifest` and icons into `/tmp/dec/assets/`.
3. Bump `versionCode` / `versionName` in `/tmp/dec/apktool.yml`.
4. `apktool b -f -o /tmp/unsigned.apk /tmp/dec`, then `zipalign -f -p 4`, then `apksigner sign` (see SIGNING.md).
5. Prove it: `aapt2 dump badging` shows the new version, `unzip -p ... assets/app.js | sha256sum`
   equals the repo copy, `diff -r` of the baksmali trees shows only the classes you meant to change.

For a native change, edit the smali in `/tmp/dec/smali/...` (that keeps every other class byte-identical)
and run the same build. Rebuilding from `android/recovered/` Java has not been proven to compile or run.
