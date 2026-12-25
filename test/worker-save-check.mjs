// A saved login is tried once, right then, and the page says what really happened: it works, the
// site refused it, or we could not tell. Nothing here may ever put the password on the page, and a
// check that cannot run must leave the save exactly as it was. Run: node test/worker-save-check.mjs
import { webcrypto as crypto } from 'node:crypto';

// WORKER_MODULE lets the same test run against the bundled script that is about to be uploaded.
const mod = await import(process.env.WORKER_MODULE || '../workers/ayoub-ai-web/index.js');
const worker = mod.default;
const { saveCheckLine, loginUrlFor } = mod;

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

const b64 = (bytes) => Buffer.from(bytes).toString('base64');
const env = {
  VAULT: new KV(),
  VAULT_KEY: b64(crypto.getRandomValues(new Uint8Array(32))),
  BOT_KEY: 'test-bot-key',
  LINK_SECRET: b64(crypto.getRandomValues(new Uint8Array(32))),
};
const OWNER = 'wa-20000000000';
const SITE = 'vault.test/signin';
const PASS = 'save-check-password-9f2c';

const H = { 'x-bot-key': 'test-bot-key', 'x-user-id': '20000000000', 'Content-Type': 'application/json' };

console.log('a saved site is opened at its own address');
{
  ok('a bare host gets a slash', loginUrlFor('qureo.education') === 'https://qureo.education/', loginUrlFor('qureo.education'));
  ok('a host with a path keeps it exactly', loginUrlFor('s82461363-glitch.github.io/elite-center') === 'https://s82461363-glitch.github.io/elite-center', loginUrlFor('s82461363-glitch.github.io/elite-center'));
  ok('a pasted address is cleaned the same way', loginUrlFor('https://me.qureo.education/login/') === 'https://me.qureo.education/login', loginUrlFor('https://me.qureo.education/login/'));
}

console.log('the verdict a page shows, for every way a check can end');
{
  const good = saveCheckLine({ ok: true, why: 'page shows a signed-in account' }, SITE);
  ok('a login that gets in says it works', good.verdict === 'ok' && /شغال/.test(good.html), good.html);

  const refused = saveCheckLine({ ok: false, why: 'password field' }, SITE);
  ok('a site that shows its password form again is called refused', refused.verdict === 'refused', refused.verdict);
  ok('and it names the site so he can ask for a new link', refused.html.includes(SITE), refused.html);
  ok('and it does not claim the login works', !/شغال/.test(refused.html), refused.html);

  const noForm = saveCheckLine({ ok: false, why: 'no login form' }, SITE);
  ok('a page with no form is not called a refusal', noForm.verdict === 'no-form' && !/مش مظبوط/.test(noForm.html), noForm.html);

  const broken = saveCheckLine({ ok: false, why: 'browser failed' }, SITE);
  ok('a browser that failed is not called a refusal', broken.verdict === 'unclear' && !/مش مظبوط/.test(broken.html), broken.html);

  const odd = saveCheckLine({ ok: false, why: 'no authenticated control' }, SITE);
  ok('a page we cannot read is not called a refusal', odd.verdict === 'unclear' && !/مش مظبوط/.test(odd.html), odd.html);
  ok('every verdict still says the login was saved', [good, refused, noForm, broken, odd].every((v) => v.html.length > 20));
}

console.log('the page that takes the login names the browser that receives it');
{
  const mint = await worker.fetch(new Request('https://vault.test/login-link', {
    method: 'POST', headers: H, body: JSON.stringify({ site: SITE }),
  }), env);
  const m = await mint.json();
  ok('a link is minted', m.ok === true && /\/login\?t=/.test(m.url || ''), JSON.stringify(m));
  const pageRes = await worker.fetch(new Request(m.url), env);
  const html = await pageRes.text();
  ok('the page opens', pageRes.status === 200, String(pageRes.status));
  ok('it names Cloudflare, where the fill really runs now', /Cloudflare/.test(html), html.slice(0, 200));
  ok('and no longer names the old service', !/Firecrawl/.test(html));
}

console.log('a save whose check cannot run is still saved, and says it could not check');
let token = '';
{
  const mint = await worker.fetch(new Request('https://vault.test/login-link', {
    method: 'POST', headers: H, body: JSON.stringify({ site: SITE }),
  }), env);
  token = new URL((await mint.json()).url).searchParams.get('t');

  const form = new URLSearchParams({ t: token, username: 'hussam@example.com', password: PASS });
  const res = await worker.fetch(new Request('https://vault.test/login', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form.toString(),
  }), env);
  const html = await res.text();
  ok('the save answers 200', res.status === 200, String(res.status));
  ok('the page says it was saved', /حفظت بيانات/.test(html), html.slice(0, 300));
  ok('it does not claim the login works', !/شغال<\/b>/.test(html), html.slice(0, 400));
  ok('it says the check could not finish', /مقدرتش أتأكد/.test(html), html.slice(0, 400));
  ok('the password is never on the page', !html.includes(PASS));
  ok('the record is stored anyway', !!(await env.VAULT.get('c:' + OWNER + ':' + SITE)));
  ok('the site is in the owner index', (await env.VAULT.get('i:' + OWNER) || '').includes(SITE));
  const rec = JSON.parse(await env.VAULT.get('c:' + OWNER + ':' + SITE));
  ok('the record is sealed, not plain', !!rec.ct && !JSON.stringify(rec).includes(PASS));
}

console.log('the link is still single use');
{
  const form = new URLSearchParams({ t: token, username: 'again', password: 'again-1234' });
  const res = await worker.fetch(new Request('https://vault.test/login', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form.toString(),
  }), env);
  const html = await res.text();
  ok('a used link is refused', /اللينك مش صالح/.test(html), html.slice(0, 200));
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
