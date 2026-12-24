# ayoub-ai-web — the vault Worker

The Cloudflare Worker that runs the web-actions gateway and the stored-login vault: it seals a
login with AES-GCM, fills it into a real browser on request, and never hands a password back to
any caller.

- Script name: `ayoub-ai-web`
- Account: `07ca984c66774544e88000e24e8ad354`
- Live at: `https://ayoub-ai-web.ayoub-ai-1979231978.workers.dev`
- Runtime: Workers, module syntax, free plan

## What is in this directory

- `index.js` — the source **as it runs in Cloudflare today**, fetched from the Cloudflare API on
  24 Dec 2026 (sha256 `a06f8ec2e4277f62f26ac019e04b1860294fa278bb1671848a053b680f3f31b2`,
  43,511 bytes). `worker/index.js` at the repo root is the same file as it was written for the
  deploy; the two differ by one trailing newline. If they ever disagree, the deployed bytes are
  the truth, and the way to see them is the read-back command at the bottom of this file.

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
