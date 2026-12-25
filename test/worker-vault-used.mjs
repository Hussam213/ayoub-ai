// The vault remembers when a saved login was last tried and whether it got in — and says so
// through /vault, never a secret. Run: node test/worker-vault-used.mjs
import { webcrypto as crypto } from 'node:crypto';

const worker = (await import('../workers/ayoub-ai-web/index.js')).default;

let pass = 0, fail = 0;
const ok = (name, cond, extra) => {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); }
};

/* One KV, the way the Worker uses it: get/put/delete/list(prefix). */
class KV {
  constructor() { this.m = new Map(); }
  async get(k) { return this.m.has(k) ? this.m.get(k) : null; }
  async put(k, v) { this.m.set(k, String(v)); }
  async delete(k) { this.m.delete(k); }
  async list({ prefix } = {}) {
    const keys = [];
    for (const k of this.m.keys()) if (!prefix || k.startsWith(prefix)) keys.push({ name: k });
    return { keys };
  }
}

const b64u = (bytes) => Buffer.from(bytes).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const keyBytes = crypto.getRandomValues(new Uint8Array(32));
const env = {
  VAULT: new KV(),
  VAULT_KEY: Buffer.from(keyBytes).toString('base64'),
  BOT_KEY: 'test-bot-key',
  LINK_SECRET: Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64'),
};
const OWNER = 'wa-20000000000';
const SITE = 'github.com';

/* The same seal the Worker writes, so the record under test is a real record. */
async function seal(obj) {
  const key = await crypto.subtle.importKey('raw', keyBytes, 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj)));
  return JSON.stringify({ v: 1, iv: b64u(iv), ct: b64u(ct) });
}

const H = { 'x-bot-key': 'test-bot-key', 'x-user-id': '20000000000', 'Content-Type': 'application/json' };
const call = async (path, init = {}) => {
  const res = await worker.fetch(new Request('https://vault.test' + path, { headers: H, ...init }), env);
  return { status: res.status, body: await res.json() };
};

await env.VAULT.put('c:' + OWNER + ':' + SITE, await seal({ site: SITE, username: 'hussam', password: 'not-a-real-password', added: Date.now() }));
await env.VAULT.put('i:' + OWNER, JSON.stringify([SITE]));

console.log('a fresh vault says nothing about use');
{
  const r = await call('/vault');
  ok('ok true', r.body.ok === true, JSON.stringify(r.body));
  ok('the site is listed', JSON.stringify(r.body.sites) === JSON.stringify([SITE]), JSON.stringify(r.body.sites));
  ok('no use note yet', r.body.used && Object.keys(r.body.used).length === 0, JSON.stringify(r.body.used));
  ok('and never a secret', !JSON.stringify(r.body).includes('not-a-real-password'));
  ok('the account name is shown', r.body.users && r.body.users[SITE] === 'hussam', JSON.stringify(r.body.users));
}

console.log('a login that failed is remembered as a failure');
{
  // No BROWSER binding on this env, so the fill cannot get in: the honest outcome is a failure.
  const use = await call('/use', { method: 'POST', body: JSON.stringify({ site: SITE }) });
  ok('the use reports not ok', use.body.ok === false, JSON.stringify(use.body));
  ok('the response carries no password', !JSON.stringify(use.body).includes('not-a-real-password'));
  const r = await call('/vault');
  const u = r.body.used && r.body.used[SITE];
  ok('the vault now has a note for the site', !!u, JSON.stringify(r.body.used));
  ok('the note says it failed', u && u.ok === false, JSON.stringify(u));
  ok('the note carries a time', u && typeof u.at === 'number' && u.at > 1600000000000, JSON.stringify(u));
  ok('the note carries no secret', !JSON.stringify(r.body.used).includes('not-a-real-password'));
}

console.log('forgetting the site forgets its note');
{
  const del = await call('/vault/delete', { method: 'POST', body: JSON.stringify({ site: SITE }) });
  ok('delete said ok', del.body.ok === true, JSON.stringify(del.body));
  const r = await call('/vault');
  ok('the site is gone', r.body.sites.length === 0, JSON.stringify(r.body.sites));
  ok('its note is gone too', !r.body.used || Object.keys(r.body.used).length === 0, JSON.stringify(r.body.used));
}

console.log(fail === 0 ? '\nALL PASS ' + pass + '/' + (pass + fail) : '\nFAILURES ' + fail + ' of ' + (pass + fail));
process.exit(fail === 0 ? 0 : 1);
