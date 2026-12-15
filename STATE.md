# Where the app stands (written 15 Dec 2026, by the agent after the 1.60 handover)

## Live right now

- Site: https://hussam213.github.io/ayoub-ai/ → forwards to `/app/`.
- Published build: **1.63, code 64**, sha256 `b88c7a0a6507539fc5cad8a718a30125a3a2eb6329be6a5c578a9fe9ff1c5c3c`,
  330,168 bytes, signed with the project's original certificate (73:F9:ED:…:5F:C7), so it installs
  straight over the 1.60 build on his phone with no uninstall.
- Chat data lives in Firestore (`ayoub-ai-chat`), so history survives an app reinstall.
- The APK is a WebView that loads the bundled `assets/` (origin `https://app.local/`), so **no web
  change reaches his phone without a new APK**. The site and the APK must always carry the same
  `app.js` and `index.html`; BUILD-NOTES.md says how to check.

## What 1.61, 1.62 and 1.63 contain

- **1.61, code 62**, sha256 `ad93aefdc0726f6e35de2795e28fe0e2755d313833f2f484f56ac5218a6f9a37`,
  330,168 bytes, built and signed here; this section is the record of what it contains.
  - Reads the page's real text (TreeWalker over text nodes) instead of `body.innerText`, which is
    empty in an unattached WebView, and reports `len`, `ilen`, `rs`, url, title, password field,
    logout element.
  - Logout detection works for Latin "log out"/"sign out" again (the regex had been double-escaped).
  - 60 polls (~42s) after the page finishes, hard cap 90s, for his slow connection.
  - A 0-character page is reported as a page with no content, not as "I cannot tell".
  - Tapping a saved login in the vault signs in inside the hidden browser instead of opening a tab.
  - Closing a session no longer wipes the clipboard.
  - 1.63 decides a signed-in page from the route it actually read: a path token like course, dashboard,
  portal, student, profile, learn, lesson, class, subject, exam, result or certificate with no
  password field means signed in, and the line says which token decided it. A login token always
  wins, and an unknown route says so in one clause.
- The vault row now carries the last thing the app saw on that site ("داخل ✓ · ١٢:٤٠").
  - Long site names and sub-lines wrap inside the row instead of spilling out of it.
  - Landing, privacy and terms pages are brown/off-white/white.
- 1.62 re-signed the same work with the original certificate and went out as code 63; the 1.61
  build under the replacement key was live for about a minute and nobody installed it.

## What has never been tested on his phone

Hidden-WebView sign-in end to end, cookie persistence across a restart, per-site session clearing,
the fingerprint prompt, native share sheet, quote strip, the updater bar clearing after install,
tapping a link chip and its copy control, a notification with the app closed, Settings → Version.

## Useful facts learned the hard way

- The probe's returned title proved JavaScript was on even while the body read as 0 characters.
  `evaluateJavascript` returns null when JS is off, which would have blanked every field.
- `apktool d -r -s` keeps `resources.arsc` and `classes.dex` byte-identical, so a web-only build can
  be proved safe by diffing baksmali output.
- Tests: `node test/intent-test.mjs` (68 phrasings) and `node test/vault-use-test.mjs` (vault row
  inside the app vs in a browser, and that closing a session touches no clipboard).
