// The browser budget is counted where the seconds are spent, and refused at the door. No browser is
// launched in this test: the point is the door, not the fill. Run: node test/worker-browser-budget.mjs
import { webcrypto as crypto } from 'node:crypto';
const worker = (await import('../workers/ayoub-ai-web/index.js')).default;

let pass = 0, fail = 0;
const ok = (name, cond, extra) => {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); }
};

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

const b64u = (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const keyBytes = crypto.getRandomValues(new Uint8Array(32));
const env = { VAULT: new KV(), VAULT_KEY: Buffer.from(keyBytes).toString('base64'), BOT_KEY: 'k', LINK_SECRET: Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64') };
const OWNER = 'wa-201032240733';
const SITE = 'me-portal.qureo.education';
const day = new Date().toISOString().slice(0, 10);

async function seal(obj) {
  const key = await crypto.subtle.importKey('raw', keyBytes, 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj)));
  return JSON.stringify({ v: 1, iv: b64u(iv), ct: b64u(ct) });
}

await env.VAULT.put('c:' + OWNER + ':' + SITE, await seal({ site: SITE, username: '475237066', password: 'not-a-real-password', added: Date.now() }));
await env.VAULT.put('i:' + OWNER, JSON.stringify([SITE]));

const H = { 'x-bot-key': 'k', 'x-user-id': '201032240733', 'Content-Type': 'application/json' };
const use = async () => {
  const res = await worker.fetch(new Request('https://vault.test/use', { method: 'POST', headers: H, body: JSON.stringify({ site: SITE }) }), env);
  return { status: res.status, body: await res.json() };
};

console.log('a fresh day is not refused');
{
  const r = await use();
  ok('the attempt ran (and failed only because this env has no browser)', r.body.ok === false && r.body.budget !== true, JSON.stringify(r.body));
  ok('a shot field comes back even when there is nothing to show', typeof r.body.shot === 'string', JSON.stringify(Object.keys(r.body)));
  ok('no password in the answer', !JSON.stringify(r.body).includes('not-a-real-password'));
}

console.log('the door closes before a browser opens');
{
  await env.VAULT.put('b:' + OWNER + ':' + day, '595');
  const r = await use();
  ok('refused with the budget flag', r.body.ok === false && r.body.budget === true, JSON.stringify(r.body));
  ok('it says what was spent', Number(r.body.used) === 595, JSON.stringify(r.body));
  ok('nothing about the page is claimed', !r.body.text && !r.body.title, JSON.stringify(r.body));
  ok('no password in the refusal', !JSON.stringify(r.body).includes('not-a-real-password'));
  ok('the counter was not spent by the refusal', (await env.VAULT.get('b:' + OWNER + ':' + day)) === '595');
}

console.log('a spent counter on another day does not block today');
{
  await env.VAULT.put('b:' + OWNER + ':' + day, '0');
  const r = await use();
  ok('today is open again', r.body.budget !== true, JSON.stringify(r.body));
}

console.log(fail === 0 ? '\nALL PASS ' + pass + '/' + (pass + fail) : '\nFAILURES ' + fail + ' of ' + (pass + fail));
process.exit(fail === 0 ? 0 : 1);
