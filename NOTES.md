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
