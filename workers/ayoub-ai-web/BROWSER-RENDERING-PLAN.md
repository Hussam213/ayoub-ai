# Plan: fill logins in a browser only we control

## The exposure today

`/use` sends the decrypted username and password inside a JavaScript snippet to Firecrawl's
`/scrape/{id}/interact`. Firecrawl runs that snippet in its own browser, so the plaintext credential
passes through a third party on every sign-in. The vault at rest is sound (AES-GCM, key only in the
Worker); the fill is the hole.

## What replaces it

Cloudflare Browser Rendering, bound to this same Worker:

1. Add the binding: `BROWSER` (Browser Rendering) on `ayoub-ai-web`, done in the dashboard
   (Workers & Pages → ayoub-ai-web → Settings → Bindings), plus the `@cloudflare/puppeteer` import in
   the Worker.
2. `fillLogin(env, { url, username, password })` — our own code, the same selector strategy as now
   (`input[type=email]`, `input[type=password]`, `button[type=submit]`, Enter as the fallback), the
   same page-based verdict (no visible password field, an authenticated control, the identity the
   page shows) and the same scrub before anything is returned.
3. `/use` calls `fillLogin` instead of Firecrawl. The credential stays inside Cloudflare: decrypted
   in the Worker, typed into a browser the account owns, never posted to anyone.
4. Firecrawl stays for public reads (`/probe`, `/run`) where there is no credential.

## What it costs

Cloudflare's published limits for Workers Free (checked 24 Dec 2026,
https://developers.cloudflare.com/browser-rendering/platform/limits/ and
https://developers.cloudflare.com/browser-rendering/platform/pricing/):

- **Browser time: 10 minutes per day** (600 seconds) — the number the budget already uses.
- **3 concurrent browsers** per account, not 2 as this plan first said.
- **One new browser instance every 20 seconds.** This is the limit that shapes the design: a second
  sign-in started right after the first has to wait, so two logins cannot run back to back without a
  pause, whatever the budget says.
- **60-second browser timeout** (inactivity), extendable with `keep_alive`. Our cycle is ~15 s, so
  the default is enough, and `browser.close()` in a `finally` is what keeps us inside the day.
- Usage is billed per session and a session that stays open keeps counting after the code finishes,
  which is why every path closes its browser in a `finally` block.

So: about **40 fill cycles a day** at 15 s each, three at a time, at most one new browser every 20
seconds. The dashboard's Browser Run page is the only place that shows the account's own usage
(including the `X-Browser-Ms-Used` figures for Quick Actions); nothing here can read it.
- The daily counter already wired in the server (`browserSeconds_<day>` on the owner's document,
  incremented by Firestore) must also count these sessions, or the two paths will spend the same
  budget twice. `browserBudgetOk` refuses at 15 s per cycle, which is the same estimate used there.
- A refused or expired session still costs its seconds: a failed login is not free, which is why the
  budget is checked before the browser is asked for anything.

## Order of work

1. Binding + `fillLogin` behind `FILL_VIA=cf`, with `/use` defaulting to the old path.
2. A test page we control (a Worker route that renders a form and a signed-in page) to prove the
   fill, the verdict and the scrub without touching a real site.
3. Switch `/use` to `cf`, watch one real sign-in the owner asks for, then delete the Firecrawl fill
   path so the plaintext can never travel there again.
4. Only then does the login-page copy stop needing the Firecrawl sentence: it can say the password
   is typed in a browser Aybo runs.
