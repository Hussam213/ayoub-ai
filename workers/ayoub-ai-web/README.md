# ayoub-ai-web — the vault Worker

The Cloudflare Worker that runs the web-actions gateway and the stored-login vault: it seals a
login with AES-GCM, fills it into a real browser on request, and never hands a password back to
any caller.

- Script name: `ayoub-ai-web`
- Account: `07ca984c66774544e88000e24e8ad354`
- Live at: `https://ayoub-ai-web.ayoub-ai-1979231978.workers.dev`
- Runtime: Workers, module syntax, free plan

## What is in this directory

- `index.js` — the source, as deployed on 24 Dec 2026 (sha256 `7b275f533ace0495d8048b8512fe61533b52afbe66f1daf93ffa37232072ae9e`). `worker/index.js` at the
  repo root is the same Worker and is kept byte-identical to this file. If they ever disagree with
  what Cloudflare runs, the deployed bytes are the truth, and the way to see them is the read-back
  command at the bottom of this file.

## What the 24 Dec pass changed

- `/probe` and `/live` take a key and nothing else. They used to accept any caller that sent the
  site's `Origin` header, which anyone can send: measured with no keys, `/probe` answered `400 bad
  url` and `/live` answered `200`. Both now answer `403 no probe key` without `x-probe-key` or
  `x-bot-key`.
- `/use` decides "signed in" from the page, not from the address. It used to call it a success when
  the URL did not contain "login", which reads `/two-factor`, `/challenge`, `/auth/failed` and
  `/?error=invalid` as signed in. It now requires all three: no visible password field, an
  authenticated control on the page, and the identity the page itself shows.
- The submitted username and password are scrubbed out of every string `/use` returns (title, url,
  text, error), so a site that echoes a form value back cannot put it in a response.
- The login page says what actually happens: encrypted and unreadable at Aybo, decrypted only to
  sign in, written into the page through the browsing service we use (Firecrawl), and not stored
  there. The old sentence claimed nobody could ever see it, which was not true of the fill.
- `OWNER_UID` is now read: `/vault` and `/vault/delete` refuse anyone else when it is set.
- `errPage` and the login page escape everything that came from outside (the site key was being
  interpolated into HTML unescaped).
- The Browserless token still travels to Browserless in the query string (their API takes it that
  way); it is now scrubbed from every error string before a caller, a log line or the model can see
  it.

## Routes

| Route | Who calls it | What it does |
| --- | --- | --- |
| `POST /run` | the app, the bot | runs a step list (the gateway) |
| `POST /login-link` | the bot (`x-bot-key` + `x-user-id`) or the app's verified user | mints a single-use login link |
| `GET /login?t=…` | the person | the page someone fills in (single use, short expiry) |
| `POST /login` | that page | stores the submitted login, encrypted |
| `POST /use` | the bot or the owner | fills that login into a real browser and submits it |
| `GET /vault` | the owner | lists the sites stored, never the secrets |
| `POST /vault/delete` | the owner | forgets one site |

## Secrets and bindings — none of them are in this repo

Every one of these is set in the Cloudflare dashboard and only there. Nothing in this directory
reads a value from a file, and no value is written down anywhere in git.

| Name | Kind | Where it is set |
| --- | --- | --- |
| `VAULT` | KV namespace binding (`ayoub-vault`) | Workers & Pages → `ayoub-ai-web` → Settings → Bindings |
| `VAULT_KEY` | secret, base64 of 32 random bytes | Workers & Pages → `ayoub-ai-web` → Settings → Variables and Secrets |
| `LINK_SECRET` | secret, base64 of 32 random bytes | same place |
| `BOT_KEY` | secret, shared with the bot | same place |
| `OWNER_UID` | plain variable, his Firebase uid (extra guard on `/vault`) | same place |

Rotating any of them is a dashboard action: change the value there, and the next request uses the
new one. `VAULT_KEY` is the only one that cannot be rotated without losing what is already sealed,
because the records are encrypted with it.

## Bindings and the upload

A script upload **replaces the non-secret bindings** with whatever the upload's `metadata` declares;
the secrets keep their values. So a deploy has to re-declare `VAULT` (KV) and `BROWSER` every time,
or the Worker comes back with no KV namespace and every saved account becomes unreadable. The
settings endpoint (`PATCH .../settings`) can re-declare secrets **by name only**, which was tested on
a throwaway Worker before it was used here: the values survived, and a `plain_text` binding added the
same way only took effect on the next upload.

A deploy is therefore:

    curl -X PUT -H "Authorization: Bearer $CF_TOKEN" \
      -F 'metadata={"main_module":"index.js","bindings":[{"name":"VAULT","type":"kv_namespace","namespace_id":"<ayoub-vault id>"},{"name":"BROWSER","type":"browser"}]};type=application/json' \
      -F 'index.js=@worker.js;filename=index.js;type=application/javascript+module' \
      "https://api.cloudflare.com/client/v4/accounts/07ca984c66774544e88000e24e8ad354/workers/scripts/ayoub-ai-web"

Then check `GET .../settings` and confirm all nine bindings by name before calling it done.

## Reading the deployed source back

The deploy token lives in the agent's vault as "Cloudflare API token (ayoub-ai worker deploy)"; it
is never written into this repo. To see exactly what is running:

    curl -H "Authorization: Bearer $CF_TOKEN" \
      "https://api.cloudflare.com/client/v4/accounts/07ca984c66774544e88000e24e8ad354/workers/scripts/ayoub-ai-web"

The reply is a multipart body whose `index.js` part is the script. Compare it with the file here
before believing that what is in git is what is deployed.

## Deploying a change

    curl -X PUT -H "Authorization: Bearer $CF_TOKEN" \
      -F 'index.js=@workers/ayoub-ai-web/index.js;type=application/javascript+module' \
      "https://api.cloudflare.com/client/v4/accounts/07ca984c66774544e88000e24e8ad354/workers/scripts/ayoub-ai-web"

Bindings and secrets are not part of that call and are not touched by it.
