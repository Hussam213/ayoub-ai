# AYOUB Ai — تنفيذ خطوات في مواقع (web actions)

Notes for whoever picks this up next. Written 13 Dec 2026.

## What it does now

The chat can take a request like "افتح https://ar.wikipedia.org واكتب مصر في البحث واضغط بحث"
and actually do it: it opens the page in a real browser, types, clicks, and answers from what
the page shows.

Two ways to trigger it:

1. Any message that contains a URL plus an action word (افتح / ادخل / دوس / اكتب / ابحث / نفّذ ...).
2. The explicit command: `/web <anything>` — e.g. `/web افتح example.com واقرأ العنوان`.

Plain questions with no URL still go to the normal chat path, unchanged.

## How it works (v1, live on GitHub Pages)

Everything is in `index.html`, inside the existing inline module. No backend, no API key,
no card.

- `webIntent(text)` — decides whether a message is a web task.
- `webPlan(q)` — asks Gemini (the same key the app already uses, from Firestore `config/ai`)
  for a JSON plan with a fixed schema: `{url, steps:[{a, sel, ph, lbl, txt, ms}]}` where
  `a` is one of `type | click | press | wait | scroll`. The model returns data only.
- `webCode(steps)` — compiles that data into Playwright statements. Every value goes through
  `JSON.stringify`, so the model can never inject code. Each step is wrapped in its own
  try/catch, so one bad selector does not kill the rest of the flow, and a partial result
  still comes back with `stepError` filled.
- `webRun(url, steps)` — `POST https://api.firecrawl.dev/v2/scrape` (1 credit), then
  `POST /v2/scrape/{scrapeId}/interact` with `{code, language:"node"}`, then `DELETE` the
  session. Freecrawl keyless: no account, no key.
- `webRead(url)` — `https://r.jina.ai/<url>`, used when the plan has no clicking or typing.
  No key, 20 requests/minute.
- `runWeb(q)` — picks the cheap read path when possible, then asks Gemini for a short Egyptian
  Arabic answer built only from the page text, and says plainly when the page showed a block,
  a captcha, or a login wall.

Clicks are matched by visible text first (`getByRole('button'|'link')`, then `getByText`),
skipping hidden matches, then by CSS selector. That ordering matters: a bare `getByText` grabs
hidden header spans and fails.

## Free limits you are living inside

- Firecrawl (keyless, no key): `/interact` costs 2 credits per browser minute, prorated by the
  second; a scrape costs 1 credit. Keyless use is capped per IP per day with unpublished
  numbers. A free API key (no card) gives 1,000 credits/month, 2 concurrent, 10 `/scrape` per
  minute — that is roughly 500 browser-minutes a month.
- Jina Reader: no key, 20 requests/minute.
- Gemini: the app's existing key. Each web task costs 2 model calls (plan + summary).

Because keyless calls are billed per IP, a visitor's own browsing spends their own daily cap,
not a shared one. That is why v1 has no backend.

## The optional Worker (`worker/index.js`)

Same logic, but as a Cloudflare Worker: it verifies a Firebase ID token (`ayoub-ai-chat`) and
calls Firecrawl with a key you own, so the quota belongs to the account instead of the visitor's
IP. It is **not deployed** — as of 13 Dec 2026 the agent had no Cloudflare credential with
Workers deploy permission.

To deploy, someone with the Cloudflare login needs to:

1. Create an API token with **Workers Scripts: Edit** (dash.cloudflare.com → My Profile → API
   Tokens), and note the account ID.
2. `curl -X PUT "https://api.cloudflare.com/client/v4/accounts/<ACCOUNT_ID>/workers/scripts/ayoub-ai-web" \
   -H "Authorization: Bearer <TOKEN>" -F 'metadata={"main_module":"index.js"};type=application/json' \
   -F 'index.js=@worker/index.js;type=application/javascript+module'`
3. Point the app at it by writing `{u: "https://ayoub-ai-web.<subdomain>.workers.dev/run"}` to
   the Firestore doc `config/web`. `index.html` reads that doc first; when it is missing, the
   app uses the keyless direct path.

The Worker needs no secrets for Firecrawl keyless; add `FIRECRAWL_KEY` as a Worker secret if you
want the account-owned quota.

## Verified

- 13 Dec 2026, against the live Firecrawl API: type + press Enter + read on ar.wikipedia.org
  returned the مصر page in 7s for 2 credits; type + click-by-text + read also passed with an
  empty `stepError`.
- `index.html` module and `worker/index.js` both pass `node --check`.

## Known limits

- Sites behind Cloudflare/Akamai bot walls, CAPTCHAs, or a login will fail. The app reports that
  instead of inventing an answer.
- Free Firecrawl has no proxy or CAPTCHA solving; there is no pay-as-you-go on the free plan, so
  the month simply stops at the cap.
- A task costs 10–40 seconds of wall clock. The UI stays in its "typing" state for that long.
- Selector drift: a site redesign breaks recorded steps silently. Prefer text-based steps.
- The plan is only as good as the model's guess at the page structure. If it guesses wrong the
  page text still comes back, so the answer degrades to "here is what the page says".

---

## Update 13 Dec 2026, later the same day

### The bot has it too
`github.com/Hussam213/ayoub-ai-wa` (the WhatsApp webhook + Telegram bot, deployed on Vercel) now has the
same flow in `lib/web.js`, wired into `api/webhook.js` (WhatsApp) and `api/telegram.js` (Telegram), with
`lib/brain.js`'s system prompt updated so the bot knows it can open a site and do steps. Vercel deploys
from `main`. Untested end to end from a real chat: verifying it means messaging the bot as the user.

### Bug found on the first live run, and fixed
The first live test returned the raw page text instead of an answer. Cause: the Gemini 3 models default to
heavy thinking, so the planning and summary calls stalled until their timeouts. Fix: every web-path call
now passes `thinkingConfig:{thinkingLevel:'low'}`. After that fix the live site answered properly.

Also added: `AbortSignal.timeout` on every call in the web path, and a 95-second watchdog in `send()` so a
stuck task can never leave the chat frozen in its busy state.

### What is still shaky
- Multi-step flows on heavy sites are hit or miss: one live run typed the query, clicked, and reported
  honestly that the article had not loaded. The plan prompt now prefers `press Enter` after typing and
  clicking the first result, but a task like "search Wikipedia and tell me the population" may still need
  a second try.
- The site's guest trial limit (120s) blocks anonymous testing. Signing in with Google is the way in.
- Keyless Firecrawl is capped per IP per day; a real Firecrawl key (free, no card) removes that.

### Credentials created
A fine-grained GitHub token named `ayoub-ai agent push` (Contents: read/write, only `ayoub-ai` and
`ayoub-ai-wa`, expires 12 Jan 2027) was created through the GitHub UI and saved in the vault as
`GitHub token (Ayoub Ai agent push)` for `github.com`. Revoke it in GitHub settings if it is not wanted.

---

## The stored-login vault (worker/index.js, 13 Dec 2026, not deployed)

He chose to store logins rather than only reuse sessions. `worker/index.js` now implements it, and
nothing else does: the site and the bot still call Firecrawl directly, and the session (profile)
path in `ayoub-ai-wa/lib/web.js` remains the fallback for sites where no password is stored.

What it guarantees:
- AES-GCM, per-record random IV, key only as the `VAULT_KEY` Worker secret (write-only, unreadable
  from the dashboard). One KV record per (owner, site): `c:<owner>:<site>`.
- Owner resolution: a Firebase ID token whose uid matches, or the bot presenting `x-bot-key`
  plus `x-user-id`. A caller can only ever reach records under its own owner prefix.
- The plaintext is never returned to any caller. `/use` decrypts inside the Worker, types it into a
  login form through Firecrawl, and returns only success, title, url and page text.
- The link is our own `/login?t=...`: HMAC-signed, 10-minute expiry, single use (nonce burned in
  KV), bound to owner+site. No credential ever appears in a URL.
- Every mint, store, use, list and delete writes an audit row to KV (`log:*`, 90-day TTL).
- The form says plainly what is stored, who can use it, and how to delete it.

Verified locally in Node against a KV stub: password absent from the stored blob, encrypt/decrypt
roundtrip with quotes and backslashes, token mint/validate, reuse blocked ("used"), tampered
signature blocked, siteKey normalisation and rejection of a non-http scheme.

To deploy (needs a Cloudflare API token with Workers Scripts:Edit and Workers KV Storage:Edit,
plus the account ID):
1. Create the KV namespace `ayoub-vault`.
2. Generate two keys: `openssl rand -base64 32` twice, for VAULT_KEY and LINK_SECRET, and set them
   with `PUT /accounts/<id>/workers/scripts/ayoub-ai-web/secrets` (`{"name","text","type":"secret_text"}`).
   Set BOT_KEY the same way (any long random string).
3. Upload the script:
   `PUT /accounts/<id>/workers/scripts/ayoub-ai-web` with
   `metadata={"main_module":"index.js","bindings":[{"type":"kv_namespace","name":"VAULT","namespace_id":"<id>"}]}`
   and the module part `index.js`.
4. Point the bot at it: `POST /login-link` with `x-bot-key` and `x-user-id`, then send the returned
   url to that user.

Honest risk, recorded so nobody forgets it: his app is public and the bot answers strangers, so the
gate is the whole security model. If the uid check or the bot key ever leaks, the bot becomes a
machine that logs into his accounts for whoever asks.

### Deployed 13 Dec 2026

Live at https://ayoub-ai-web.ayoub-ai-1979231978.workers.dev (script `ayoub-ai-web`,
account `07ca984c66774544e88000e24e8ad354`, KV namespace `ayoub-vault` =
`be5b9fb775714969b78a3775b2ac017e`). Secrets VAULT_KEY, LINK_SECRET and BOT_KEY are set and cannot
be read back. The Cloudflare API token used to deploy is in the vault as
"Cloudflare API token (ayoub-ai worker deploy)".

Verified against the deployed Worker, not just locally: an unauthenticated caller gets 400; the bot
key mints a link; the form page renders with the site name; submitting stores it ("تم الحفظ"); the
same link reused is refused ("اتستخدم قبل كده"); the owner's list shows the site while a different
user id sees an empty list; /use after delete says "no login stored"; delete then list returns empty
(list needed a fix - KV's list lags a delete by up to a minute, so it now confirms each key).

Bot-side call to wire next: `POST /login-link` with headers `x-bot-key` and `x-user-id`, body
`{"site":"example.com"}`; send the returned `url` to that user. The Worker needs BOT_KEY in the bot's
environment as VAULT_BOT_KEY.


### Wired to the bot (13 Dec 2026)

The bot side is live now: `Hussam213/ayoub-ai-wa` on Vercel calls this Worker from `lib/web.js`
(`loginLink`, `vaultList`, `vaultDelete`), and the commands are gated to the owner's number.
`VAULT_BOT_KEY` is set on the Vercel project for production + preview, and the project was
redeployed so the function picks it up. Owner phrases: `اربط <site>` (also ربط / سجل دخول /
ضيف حساب) sends the one-time link, `حساباتي` lists the saved sites, `امسح <site>` deletes one.

Verified against the deployed Worker on 13 Dec 2026, not just locally: the minted link's page
answers 200 with the username/password form, a second open of the same link is refused, `حساباتي`
returns the owner's list, and a non-owner number sending the same words gets no vault reply.

Still not done: the site itself still calls Firecrawl directly with no per-user gate, and this
Worker has no `/run` step-runner route.

### Stored sessions on the site (13 Dec 2026)

Signed-in users (Google, not the anonymous visitor) get a "🔐 اربط موقع بحسابك" button in the
sidebar. It asks for the site, mints a single-use 10-minute link through the Worker
(`POST /login-link` with the user's Firebase ID token) and opens it. The login is stored under
`fb-<firebase uid>` in the vault, never in Firestore, localStorage or the repo.

After that, a web task whose URL matches a saved site goes through the Worker's `POST /run` with
the ID token, so the step list runs inside that user's own saved browser session. Every other task
keeps the old path: Firecrawl straight from the page, no key, no login. Anonymous visitors never
touch the Worker, which is why the free browsing the app is known for stays as it is.

`/run` limits: 12 steps, 400 chars per typed value, one per-owner browser profile, 40 runs per
owner per day, and the page text comes back capped at 12000 chars.

The bot and the site keep separate identities on purpose (`wa-<phone>` vs `fb-<uid>`), so a login
saved through WhatsApp is not visible to the web account and the other way round.

### Vault commands in the site chat (13 Dec 2026)

Signed-in users can now type the vault commands in the site chat, not only press the button:
"اربط github.com", "شوف الحسابات", "امسح github.com". The site runs the same classifier and the
same guard as the bot (one cheap Gemini call, only for signed-in users), then calls the Worker with
the user's Firebase ID token: /login-link to mint, /vault to list, /vault/delete to forget.
One link per message, host+path site keys, and a short acknowledgement is never treated as a
request - exactly the bot's rules. Anonymous visitors are untouched: no classifier call, no vault.

## Dec 13, 17:10 - site chat: same sign-in-wall honesty as the bot

The site chat already ran owner tasks inside the saved session via the Worker `/run`.
What it lacked was the honest wall: `res.session` from the Worker only means a login is
stored, so a Google-only site was reported as "🔐 دخلت بجلستك المحفوظة" while the page
was still a login form. Now `loginGate()` checks the page: Google-only walls and
password walls are named, the header only claims the saved session when we are really
through, and a Google-only site says no saved password can open it (send a screenshot).

## Dec 13, 17:35 - site chat shows the screenshot inline

A session run (`/run` with `shot: true`) now returns a JPEG of the page it ended on, and the
reply bubble renders it under the text (`webShot` -> `thumb` + `big`). Only session runs ask
for it, so the image is only ever of a page reached in the signed-in user's own session. The
anonymous Firecrawl path is unchanged and produces no image.

## Dec 13, 17:45 - site: screenshot wording, real password-box gate

Screenshot words now count as a web action ("افتح <link> وابعت سكرين" routes to the run).
The answer prompt is told when an image is attached, so it cannot claim a text-only limit.
The sign-in gate now uses the Worker's `hasPassword` (a visible password box) instead of
matching the word "password" in the page text.

## Dec 14, 13:40 - site: the same "screenshot" claim, fixed

The site had the same gap as the bot: `webIntent` needs a link, so "ابعت السكرين اللي اخدتها"
fell through to the text model, which could claim an image it never sent. Now `SHOT_RX` routes a
screenshot request (link or not) to `runWeb`; with no link it reopens `lastWebUrl`, the page the
last run ended on. A screenshot request now goes through the Worker `/run` even without a saved
login (`wantShot`), and when no image comes back the reply says so. The site's system prompt also
forbids claiming a sent image.


## فهمور — FAHMOOR
تطبيق تعليمي مجاني لأولى ثانوي (الترم الأول): https://hussam213.github.io/ayoub-ai/fahmoor/
