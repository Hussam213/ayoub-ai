# Where the app stands (written 15 Dec 2026, by the agent after the 1.60 handover)

## Live right now

- Site: https://hussam213.github.io/ayoub-ai/ → forwards to `/app/`.
- Published build: **1.70, code 71**, sha256 `92c7f6c481d6794553b94cc4759a0bb17fedf21514dfc4331c2f120b35c5ad83`,
  342,456 bytes, signed with the project's original certificate (73:F9:ED:…:5F:C7), so it installs
  straight over the 1.60 build on his phone with no uninstall.
- Chat data lives in Firestore (`ayoub-ai-chat`), so history survives an app reinstall.
- The APK is a WebView that loads the bundled `assets/` (origin `https://app.local/`), so **no web
  change reaches his phone without a new APK**. The site and the APK must always carry the same
  `app.js` and `index.html`; BUILD-NOTES.md says how to check.

## What 1.61 to 1.70 contain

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
- 1.70 strips by shape, not by a list of strings: any line carrying an app annotation (بسجّل، بصوّر،
  جاري الضغط/الفتح، دي صورة، فحصت، ونص الصفحة, bracketed blocks, 📷/📱) is removed from every reply
  and from every streamed chunk, and a reply that was only annotations becomes «دي الصورة.». The
  picture has no caption line of its own any more, and the native capture checks the page's own text
  immediately before drawing so a redirect into the site's "just a preview" page is retried, not
  posted.
- 1.69 keeps the model's context out of the chat: `stripContext()` removes the bracketed app lines,
  the picture annotation and the page text if the model quotes them, `shortReply()` cuts the answer
  after a picture to one line, and a capture whose page text says "just a preview" is retried once
  and then refused rather than posted.
- 1.68 adds the full-screen image viewer (part36): any image bubble, old or new, opens over the
  chat; pinch, drag when zoomed, double-tap to zoom, swipe down or ✕ to close, and the conversation
  returns to the same scroll position. Panning is clamped to the picture's own box so the screen can
  never be left blank. Also: one sentence that names a page and asks for a picture captures that
  page (path kept) without asking which site and without a sign-in check.
- 1.67 fixes the capture itself: it no longer shoots on a timer. After onPageFinished it waits 3.5s
  then polls the page (readyState, text length, placeholder marker) until the text stops growing,
  up to ~25s; the hidden WebView is now fully opaque and parked offscreen instead of alpha 0 (a
  transparent view draws nothing, which is what produced black frames), and a frame is rejected and
  retried if it is one flat colour, the URL is still empty, or the page is the "just a preview"
  placeholder. Identical assistant replies within 90s are dropped, and the picture turn asks for two
  lines.
- 1.66: the chat says the result, never the reasoning. `SITE_FACTS` are one short sentence
  ("الدخول على X شغال."), the evidence that used to fill those lines (route, title, character
  counts, why) moved to `SITE_DETAIL` and into `S.meta.diag`, and `chatExportText()` appends a
  "سجل التشخيص" section to the exported file so the detail is still there when it is needed.
- 1.65 answers his chat log: identical app fact lines inside 90s are dropped; a queued message that
  already has an answer is never re-sent (that replay is what opened WhatsApp twice and repeated the
  "no saved login" line six times); "ابعت صورة من الموقع" counts as a screenshot request and a link
  sent right after "أي موقع أصوّره؟" is the capture target, not a sign-in; a capture that never
  reports back gets a sentence after 50s; "اشرح الدرس الأول" with a page open reads that page and
  answers from it; the prompt forbids claiming an action no app line reported and forbids citing a
  feed, and `cleanSources()` strips Google News RSS links from replies.
- 1.64 adds the screenshot: "ابعت سكرين" / "صوّر الصفحة" loads the site in a hidden WebView added to
  the activity at real screen size (transparent, moved offscreen, software layer so it draws), waits,
  draws it into a bitmap, and posts the JPEG into the chat; the same picture and the page's own text
  are attached to the model turn through a hidden prompt, so the assistant answers about what is
  actually on the page. A blank capture is reported, never posted. Native side: `Shot.java` (built
  from Java with javac + d8, then disassembled to smali) plus one `shotSite` method on the bridge.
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
