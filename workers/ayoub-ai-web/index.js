/**
 * Ayoub Ai - web actions gateway + owner logins (Cloudflare Worker, free plan).
 *
 * Two things live here:
 *
 * 1) POST /run - the step-list runner described at the bottom of this file.
 * 2) The stored-login vault. Passwords are encrypted with AES-GCM using a key
 *    that exists only as a Worker secret (env.VAULT_KEY), one record per
 *    (owner, site). A record is readable only by the verified owner of that
 *    record: a Firebase ID token whose uid matches, or the bot presenting
 *    env.BOT_KEY with that user's id. Nothing is ever returned to a caller -
 *    the plaintext is used inside this Worker to fill a login form and then
 *    discarded. Every use is logged.
 *
 * Routes
 *   POST /login-link      mint a single-use link: bot (x-bot-key + x-user-id) or the app's own verified user
 *   GET  /login?t=...     the page a person fills in (single use, short expiry)
 *   POST /login           store the submitted login (encrypted)
 *   POST /use             bot/owner: fill that login into a real browser
 *   GET  /vault           owner: list sites stored (no secrets)
 *   POST /vault/delete    owner: forget one site
 *
 * Secrets/bindings expected:
 *   VAULT       KV namespace
 *   VAULT_KEY   base64, 32 random bytes  (openssl rand -base64 32)
 *   LINK_SECRET base64, 32 random bytes
 *   BOT_KEY     shared secret the bot sends in x-bot-key
 *   OWNER_UID   his Firebase uid (optional extra guard for /vault)
 */

const PROJECT = 'ayoub-ai-chat';
const ISSUER = 'https://securetoken.google.com/' + PROJECT;
const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const FIRECRAWL = 'https://api.firecrawl.dev/v2';

const ALLOWED_ORIGINS = ['https://hussam213.github.io', 'http://localhost:8080', 'http://127.0.0.1:8080'];
const MAX_STEPS = 12, MAX_TEXT = 400, MAX_OUT = 12000;

/* ------------------------------------------------------------------ auth */

function b64uToBytes(s) {
  s = String(s).replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function b64uToJson(s) { return JSON.parse(new TextDecoder().decode(b64uToBytes(s))); }
function b64u(bytes) {
  let s = '';
  const arr = new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromB64(s) {
  s = String(s).replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

let jwksCache = { keys: null, exp: 0 };
async function getJwks() {
  const now = Date.now();
  if (jwksCache.keys && jwksCache.exp > now) return jwksCache.keys;
  const r = await fetch(JWKS_URL);
  if (!r.ok) throw new Error('jwks ' + r.status);
  const j = await r.json();
  jwksCache = { keys: j.keys || [], exp: now + 3600 * 1000 };
  return jwksCache.keys;
}

async function verifyIdToken(header) {
  const m = /^Bearer\s+(.+)$/i.exec(String(header || '').trim());
  if (!m) throw new Error('no token');
  const parts = m[1].split('.');
  if (parts.length !== 3) throw new Error('bad token');
  const head = b64uToJson(parts[0]);
  const payload = b64uToJson(parts[1]);
  if (head.alg !== 'RS256') throw new Error('bad alg');
  const keys = await getJwks();
  const jwk = keys.find((k) => k.kid === head.kid);
  if (!jwk) throw new Error('unknown kid');
  const key = await crypto.subtle.importKey(
    'jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']
  );
  const ok = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5', key, b64uToBytes(parts[2]),
    new TextEncoder().encode(parts[0] + '.' + parts[1])
  );
  if (!ok) throw new Error('bad signature');
  const now = Math.floor(Date.now() / 1000);
  if (payload.aud !== PROJECT) throw new Error('bad aud');
  if (payload.iss !== ISSUER) throw new Error('bad iss');
  if (!payload.sub) throw new Error('bad sub');
  if (!payload.exp || payload.exp < now) throw new Error('expired');
  return payload;
}

/** Who is asking: {owner, via}. Throws when nobody proves an identity. */
async function whoami(request, env) {
  const botKey = request.headers.get('x-bot-key');
  if (botKey && env.BOT_KEY && botKey === env.BOT_KEY) {
    const u = String(request.headers.get('x-user-id') || '').replace(/[^A-Za-z0-9._-]/g, '').slice(0, 64);
    if (!u) throw new Error('bot call without x-user-id');
    return { owner: 'wa-' + u, via: 'bot' };
  }
  const p = await verifyIdToken(request.headers.get('Authorization'));
  return { owner: 'fb-' + p.sub, via: 'app' };
}

/* ------------------------------------------------------------- crypto */

async function vaultKey(env) {
  const raw = fromB64(env.VAULT_KEY || '');
  if (raw.length !== 32) throw new Error('VAULT_KEY must be 32 bytes, base64');
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

async function seal(env, obj) {
  const key = await vaultKey(env);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj))
  );
  return JSON.stringify({ v: 1, iv: b64u(iv), ct: b64u(ct) });
}

async function open(env, blob) {
  const { iv, ct } = JSON.parse(blob);
  const key = await vaultKey(env);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(iv) }, key, fromB64(ct));
  return JSON.parse(new TextDecoder().decode(pt));
}

async function hmac(env, text) {
  const key = await crypto.subtle.importKey(
    'raw', fromB64(env.LINK_SECRET || ''), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  return b64u(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text)));
}

async function mintToken(env, owner, site) {
  const body = b64u(new TextEncoder().encode(JSON.stringify({
    o: owner, s: site, e: Date.now() + 10 * 60 * 1000, n: b64u(crypto.getRandomValues(new Uint8Array(9)))
  })));
  return body + '.' + (await hmac(env, body));
}

async function readToken(env, token) {
  const [body, sig] = String(token || '').split('.');
  if (!body || !sig) throw new Error('bad link');
  const want = await hmac(env, body);
  if (want !== sig) throw new Error('bad link');
  const d = JSON.parse(new TextDecoder().decode(b64uToBytes(body)));
  if (!d.e || d.e < Date.now()) throw new Error('expired');
  const used = await env.VAULT.get('u:' + d.n);
  if (used) throw new Error('used');
  return d;
}

/*
 * The site key is host plus path: s82461363-glitch.github.io/Elite-Center and
 * github.com are different sites, and the key is what the record, the login page
 * and the list all show. Browser sessions are still reused per host (see
 * profileFor), because two paths on one host usually share one login.
 */
function siteKey(site) {
  let s = String(site || '').trim().toLowerCase();
  s = s.replace(/^[a-z][a-z0-9+.-]*:\/\//, '').replace(/^www\./, '');
  s = s.split('#')[0].split('?')[0].replace(/\/+$/, '');
  const parts = s.split('/').filter(Boolean);
  const host = parts.shift() || '';
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) || host.length > 100) throw new Error('bad site');
  const path = parts.map((p) => p.replace(/[^A-Za-z0-9._~%!$&'()*+,;=:@-]/g, '')).filter(Boolean).slice(0, 6).join('/');
  const key = path ? host + '/' + path : host;
  if (key.length > 120) throw new Error('bad site');
  return key;
}

/*
 * Per-owner index of site keys. KV's list call can lag a fresh write by a few
 * seconds, so the list is read from here first and the KV list is unioned in.
 */
async function indexRead(env, owner) {
  try { const v = await env.VAULT.get('i:' + owner); const a = JSON.parse(v || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}
async function indexAdd(env, owner, site) {
  const a = await indexRead(env, owner);
  if (a.indexOf(site) < 0) a.push(site);
  await env.VAULT.put('i:' + owner, JSON.stringify(a.slice(-50)));
}
async function indexDel(env, owner, site) {
  const a = await indexRead(env, owner);
  await env.VAULT.put('i:' + owner, JSON.stringify(a.filter((x) => x !== site)));
}

/*
 * Browser seconds are counted where they are spent. 600 a day is the free plan's own ceiling, and
 * a login cycle costs about 20 s, so a task that cannot finish is refused before a browser opens.
 */
const DAILY_BROWSER_SECONDS = 600;
const LOGIN_ESTIMATE_SECONDS = 20;

function budgetDay() {
  return new Date().toISOString().slice(0, 10);
}

async function budgetUsed(env, owner) {
  try {
    const v = await env.VAULT.get('b:' + owner + ':' + budgetDay());
    if (v == null) return 0;
    const n = Number(v);
    return isFinite(n) ? n : 0;
  } catch (e) { return null; }   // a read that fails never refuses a task
}

async function budgetAdd(env, owner, seconds) {
  try {
    const k = 'b:' + owner + ':' + budgetDay();
    const now = Number(await env.VAULT.get(k)) || 0;
    const next = Math.round(now + Math.max(0, Number(seconds) || 0));
    await env.VAULT.put(k, String(next), { expirationTtl: 60 * 60 * 36 });
    return next;
  } catch (e) { return null; }
}

/*
 * When a saved login was last tried, and whether it got in. One small note per site, never a
 * secret: the phone shows it so a dead login is visible before he asks for something and fails.
 */
async function noteUse(env, owner, site, ok) {
  try {
    await env.VAULT.put('l:' + owner + ':' + site, JSON.stringify({ at: Date.now(), ok: !!ok }),
      { expirationTtl: 60 * 60 * 24 * 180 });
  } catch (e) { /* a note must never break the login itself */ }
}

async function readUse(env, owner, site) {
  try {
    const v = await env.VAULT.get('l:' + owner + ':' + site);
    if (!v) return null;
    const j = JSON.parse(v);
    const at = Number(j && j.at) || 0;
    if (!at) return null;
    return { at, ok: !!(j && j.ok) };
  } catch (e) { return null; }
}

/** The host part of a site key: sessions live per host, labels live per host+path. */
function hostKey(site) {
  return String(site || '').split('/')[0];
}

async function audit(env, entry) {
  try {
    await env.VAULT.put('log:' + Date.now() + ':' + b64u(crypto.getRandomValues(new Uint8Array(4))),
      JSON.stringify(Object.assign({ t: new Date().toISOString() }, entry)), { expirationTtl: 60 * 60 * 24 * 90 });
  } catch (e) { /* logging must never break the action */ }
}

/* ------------------------------------------------------------ step runner */

/* Per-owner daily cap so one account cannot burn the free Firecrawl credits. */
async function rateOk(env, owner, cap) {
  const day = new Date().toISOString().slice(0, 10);
  const k = 'r:' + owner + ':' + day;
  const n = Number(await env.VAULT.get(k)) || 0;
  if (n >= cap) return false;
  await env.VAULT.put(k, String(n + 1), { expirationTtl: 60 * 60 * 36 });
  return true;
}

/* Keep only steps we know how to run, and never let a caller inject code. */
function cleanSteps(raw) {
  const list = Array.isArray(raw) ? raw.slice(0, MAX_STEPS) : [];
  const plain = (s) => String(s == null ? '' : s).replace(/["\\]/g, '');
  const out = [];
  for (const s of list) {
    if (!s || typeof s !== 'object') continue;
    const a = String(s.a || '');
    if (['type', 'click', 'clicki', 'clickxy', 'press', 'wait', 'scroll', 'login'].indexOf(a) < 0) continue;
    const o = { a };
    if (typeof s.sel === 'string' && s.sel.length && s.sel.length <= 160 && !/['"`\n\\]/.test(s.sel)) o.sel = s.sel;
    if (typeof s.ph === 'string' && s.ph.length) o.ph = plain(s.ph).slice(0, 80);
    if (typeof s.lbl === 'string' && s.lbl.length) o.lbl = plain(s.lbl).slice(0, 80);
    if (typeof s.txt === 'string' && s.txt.length) o.txt = s.txt.slice(0, MAX_TEXT);
    if (typeof s.ms === 'number') o.ms = s.ms;
    if (typeof s.i === 'number' && s.i >= 0 && s.i < 200) o.i = Math.floor(s.i);
    if (typeof s.x === 'number' && typeof s.y === 'number') { o.x = Math.round(s.x); o.y = Math.round(s.y); }
    out.push(o);
  }
  return out;
}

/*
 * Builds the Playwright snippet Firecrawl runs inside the page. Every value goes
 * through JSON.stringify, so a step can only ever be data. When the owner has a
 * stored login for the site, that login is filled first if the page asks for it
 * (an expired session), then the steps run in the same page.
 */
function stepCode(steps, cred, shot) {
  const J = JSON.stringify;
  const out = [
    'const T=8000;const out={text:"",title:"",url:"",stepError:"",pw:false};',
    'const bad=e=>{out.stepError=out.stepError||String(e&&e.message||e).slice(0,200)};',
    'const pick=c=>c.css?page.locator(c.css):(c.role?page.getByRole(c.role,{name:c.text,exact:false}):page.getByText(c.text,{exact:false}));',
    'const sig=async()=>{try{return page.url()+"|"+String((await page.innerText("body")).length)}catch(e){return ""}};',
    'const trace=[];',
    'async function grab(cs){let last;for(const c of cs){try{const b=pick(c);const n=await b.count();for(let i=0;i<Math.min(n,6);i++){const l=b.nth(i);try{if(await l.isVisible())return l}catch(e2){}}last=new Error("not visible: "+String(c.css||c.text||c.role))}catch(e){last=e}}throw last||new Error("no target")}',
  ];
  if (cred && cred.username && cred.password) {
    out.push('try{const pi=await page.$("input[type=password]");if(pi){try{await page.fill(' + J('input[type=email], input[name*=user i], input[name*=email i], input[type=text]') + ',' + J(cred.username) + ',{timeout:T})}catch(e){}await page.fill(' + J('input[type=password]') + ',' + J(cred.password) + ',{timeout:T});try{await page.click(' + J('button[type=submit], input[type=submit]') + ',{timeout:T})}catch(e){await page.keyboard.press("Enter")}await page.waitForTimeout(3500)}}catch(e){bad(e)}');
  }
  const clean = (s) => String(s).replace(/["\\]/g, '');
  for (const s of steps) {
    const a = s.a;
    const cs = [];
    if (s.sel) cs.push({ css: s.sel });
    if (s.ph) cs.push({ css: 'input[placeholder*="' + clean(s.ph) + '"], textarea[placeholder*="' + clean(s.ph) + '"]' });
    if (s.lbl) cs.push({ css: '[aria-label*="' + clean(s.lbl) + '"]' });
    // "fill this site's saved login and submit" is a step the model can decide in the middle of a
    // task, not only at the page's start. The password is decrypted here, typed into the page and
    // never returned to anyone: the step only reports whether the page moved off its login form.
    if (a === 'login') {
      if (!cred || !cred.username || !cred.password) { out.push('bad(new Error("no saved login for this site"))'); continue; }
      out.push('try{await page.fill(' + J('input[type=email], input[name*=user i], input[name*=email i], input[type=text]') + ',' + J(cred.username) + ',{timeout:T});}catch(e){}');
      out.push('try{await page.fill(' + J('input[type=password]') + ',' + J(cred.password) + ',{timeout:T});try{await page.click(' + J('button[type=submit], input[type=submit]') + ',{timeout:T})}catch(e){await page.keyboard.press("Enter")}await page.waitForTimeout(3500)}catch(e){bad(e)}');
      continue;
    }
    if (a === 'type' && s.txt && cs.length) out.push('try{const l=await grab(' + J(cs) + ');await l.fill(' + J(s.txt) + ')}catch(e){bad(e)}');
    else if (a === 'click') {
      if (s.txt && s.txt.length <= 80) { cs.push({ role: 'button', text: s.txt }); cs.push({ role: 'link', text: s.txt }); cs.push({ text: s.txt }); }
      if (cs.length) out.push('try{const l=await grab(' + J(cs) + ');await l.click();await page.waitForTimeout(1200)}catch(e){bad(e)}');
    } else if (a === 'clicki') {
      // Click by handle: the element the model chose from the list, not a coordinate.
      const idx = Math.max(0, Math.min(199, Number(s.i) || 0));
      out.push('try{const b4=await sig();const ok=await page.evaluate(i=>{const sel="a,button,input,select,textarea,[role=button],[role=link],[onclick],[tabindex]";const el=[...document.querySelectorAll(sel)].slice(0,80).filter(e=>String(e.innerText||e.value||e.getAttribute("aria-label")||e.getAttribute("placeholder")||e.getAttribute("title")||"").trim())[i];if(!el)return false;el.scrollIntoView({block:"center"});el.click();return true;},' + idx + ');await page.waitForTimeout(1200);const af=await sig();trace.push({a:"clicki",i:' + idx + ',ok:ok,changed:b4!==af})}catch(e){bad(e);trace.push({a:"clicki",i:' + idx + ',changed:false})}');
    } else if (a === 'clickxy') {
      // A real click where a person would put the mouse: the coordinates come from the picture.
      const x = Math.max(0, Math.round(Number(s.x) || 0)), y = Math.max(0, Math.round(Number(s.y) || 0));
      out.push('try{const b4=await sig();await page.mouse.click(' + x + ',' + y + ');await page.waitForTimeout(1200);const af=await sig();trace.push({a:"clickxy",x:' + x + ',y:' + y + ',changed:b4!==af})}catch(e){bad(e);trace.push({a:"clickxy",x:' + x + ',y:' + y + ',changed:false})}');
    } else if (a === 'press') out.push('try{await page.keyboard.press(' + J(String(s.txt || 'Enter').slice(0, 24)) + ');await page.waitForTimeout(1200)}catch(e){bad(e)}');
    else if (a === 'wait') out.push('await page.waitForTimeout(' + Math.max(300, Math.min(6000, Number(s.ms) || 1500)) + ');');
    else if (a === 'scroll') out.push('await page.mouse.wheel(0,800);await page.waitForTimeout(800);');
  }
  out.push('try{out.pw=[...document.querySelectorAll("input[type=password]")].some(e=>e.offsetParent!==null)}catch(e){}');
  // The page's actionable elements, each with a stable handle, so the model chooses one by
  // identifier instead of guessing a selector or a coordinate.
  out.push('try{out.els=await page.evaluate(()=>{const sel="a,button,input,select,textarea,[role=button],[role=link],[onclick],[tabindex]";return [...document.querySelectorAll(sel)].slice(0,80).map((e,i)=>({i:i,t:String(e.innerText||e.value||e.getAttribute("aria-label")||e.getAttribute("placeholder")||e.getAttribute("title")||"").trim().slice(0,60),tag:e.tagName.toLowerCase(),href:String(e.getAttribute("href")||"").slice(0,120),x:Math.round(e.getBoundingClientRect().left+e.getBoundingClientRect().width/2),y:Math.round(e.getBoundingClientRect().top+e.getBoundingClientRect().height/2)})).filter(x=>x.t);})}catch(e){out.els=[]}');
  // Whether a click changed anything: the model needs that answer, not a silent success.
  out.push('out.trace=trace;');
  out.push('try{out.viewport={w:await page.evaluate(()=>window.innerWidth),h:await page.evaluate(()=>window.innerHeight)}}catch(e){out.viewport={w:0,h:0}}');
  out.push('try{out.title=await page.title();out.url=page.url();out.text=(await page.innerText("body")).slice(0,' + MAX_OUT + ')}catch(e){bad(e)}');
  // One screenshot of the page we ended on, taken inside the same interact session
  // (no second browser session, no extra credit). JPEG so the payload stays small.
  if (shot) out.push('try{const b=await page.screenshot({type:"jpeg",quality:60});out.shot=b?(b.toString?b.toString("base64"):""):""}catch(e){out.shot=""}');
  out.push('JSON.stringify(out);');
  return out.join('\n');
}

/* A per-owner browser profile: cookies and sessions stay tied to one verified id. */
function profileFor(owner, site, stored) {
  return (stored ? 'acct-' : 'u-') +
    owner.replace(/[^A-Za-z0-9-]/g, '').slice(0, 40) + '-' + hostKey(site).replace(/[^A-Za-z0-9-]/g, '');
}

/* -------------------------------------------------------------- pages */

const PAGE_HEAD = `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Ayoub Ai - دخول آمن</title>
<style>body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:#0d2a25;color:#eaf5f1;margin:0;padding:24px}
.card{max-width:430px;margin:6vh auto;background:#12352e;border:1px solid #1e4d43;border-radius:16px;padding:20px}
h1{font-size:19px;margin:0 0 10px}p{line-height:1.65;font-size:14px;color:#c9e3db}
label{display:block;margin:14px 0 6px;font-size:13px;color:#9fc6bb}
input{width:100%;padding:12px;border-radius:10px;border:1px solid #2a5c50;background:#0d2a25;color:#fff;font-size:15px}
button{margin-top:18px;width:100%;padding:13px;border:0;border-radius:10px;background:#2fbf8f;color:#06241d;font-size:16px;font-weight:700}
.small{font-size:12px;color:#8fb3a9;margin-top:14px;line-height:1.6}.err{background:#4a1f1f;border-color:#7a2c2c}</style>
<div class="card">`;

function page(title, bodyHtml) {
  return new Response(PAGE_HEAD + '<h1>' + title + '</h1>' + bodyHtml + '</div></html>', {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}

/** Anything that came from outside is text on this page, never markup. */
function esc(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/**
 * A page we own, with a real form and a real signed-in page, so the fill can be proved without
 * touching anyone's account. Nothing here is a secret and nothing here is stored.
 */
function testLoginPage(failed) {
  return page('صفحة اختبار الدخول', `
    <p>صفحة اختبار داخلية: بتتحقق إن الملء والإرسال بيشتغلوا، وبعدين بتوري حالة مسجّل دخول.</p>
    ${failed ? '<p class="err">البيانات مش مطابقة.</p>' : ''}
    <form method="POST" action="/testlogin">
      <label>اسم المستخدم</label>
      <input name="u" autocomplete="username">
      <label>الباسورد</label>
      <input name="p" type="password" autocomplete="current-password">
      <button type="submit">دخول</button>
    </form>`);
}

function testSignedInPage(user) {
  return page('أهلاً ' + esc(user), `
    <p>حسابك: <b>${esc(user)}</b></p>
    <p><a href="/testlogin/out">تسجيل الخروج</a> · <a href="/testlogin">رجوع</a></p>
    <p class="small">الصفحة دي للاختبار بس.</p>`);
}

function errPage(msg) {
  return page(esc('اللينك مش صالح'), '<p class="err">' + esc(msg) + '</p><p class="small">اطلب لينك جديد من البوت.</p>');
}

/* ------------------------------------------------------------ worker */

function cors(origin) {
  const allow = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, x-bot-key, x-user-id',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin'
  };
}
function json(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, cors(origin))
  });
}

const FIRECRAWL_API = 'https://api.firecrawl.dev/v2';

// One screenshot, one element list and one page text per state, taken inside the live session.
const LIVE_ST = `const st = async () => {
  const vp = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
  const els = await page.evaluate(() => Array.from(document.querySelectorAll("a,button,input,textarea,[role=button]")).slice(0, 80).map((e, i) => {
    const r = e.getBoundingClientRect();
    return { i: i, tag: e.tagName.toLowerCase(), t: (e.innerText || e.value || e.getAttribute("aria-label") || e.placeholder || "").trim().slice(0, 80), href: String(e.getAttribute("href") || "").slice(0, 120), x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
  }).filter((x) => x.t));
  const text = await page.evaluate(() => (document.body ? document.body.innerText : ""));
  const shotRaw = await page.screenshot({ type: "jpeg", quality: 45 });
  const shot = Buffer.from(shotRaw, "latin1").toString("base64");
  return { url: page.url(), title: await page.title(), text: text.slice(0, 12000), textLen: text.length, els: els, shot: shot, viewport: vp };
};`;

function liveParse(j) {
  const raw = String((j && (j.stdout || j.result)) || '').trim();
  if (!raw) return null;
  try { return JSON.parse(raw.split('\n').filter(Boolean).pop()); } catch (e) { return null; }
}

function liveBody(out, sid, liveView) {
  return {
    ok: true, mode: 'live-session', sid: sid, liveView: liveView || '',
    shot: (typeof out.shot === 'string' && out.shot.length < 3000000) ? out.shot : '',
    url: out.url || '', title: out.title || '',
    text: String(out.text || '').slice(0, MAX_OUT), textLen: Number(out.textLen) || 0,
    els: Array.isArray(out.els) ? out.els.slice(0, 80) : [],
    trace: [{ a: 'clickxy', x: (out.clickedAt && out.clickedAt.x) || 0, y: (out.clickedAt && out.clickedAt.y) || 0, changed: !!out.changed }].filter((t) => out.clickedAt),
    viewport: out.viewport || { w: 0, h: 0 },
    hasPassword: false
  };
}

// The code Browserless runs inside its browser: open the page once, then replay every step in order
// in that same session, so each click lands on the screen the click before it left.
function liveCode(state) {
  const base = JSON.stringify(String(state.base || ''));
  const steps = JSON.stringify(Array.isArray(state.steps) ? state.steps : []);
  return `export default async ({ page }) => {
  const st = async () => {
    const vw = await page.evaluate(() => innerWidth), vh = await page.evaluate(() => innerHeight);
    const els = await page.evaluate(() => Array.from(document.querySelectorAll("a,button,input,textarea,[role=button]")).slice(0, 80).map((e, i) => {
      const r = e.getBoundingClientRect();
      return { i: i, tag: e.tagName.toLowerCase(), t: (e.innerText || e.value || e.getAttribute("aria-label") || e.placeholder || "").trim().slice(0, 80), href: String(e.getAttribute("href") || "").slice(0, 120), x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
    }).filter((x) => x.t));
    const text = await page.evaluate(() => (document.body ? document.body.innerText : ""));
    const shot = await page.screenshot({ type: "jpeg", quality: 45, encoding: "base64" });
    return { url: page.url(), title: await page.title(), text: text.slice(0, 12000), textLen: text.length, els: els, shot: shot, viewport: { w: vw, h: vh } };
  };
  await page.setViewport({ width: 1280, height: 800 });
  await page.goto(${base}, { waitUntil: "domcontentloaded" });
  const trace = [];
  for (const s of ${steps}) {
    const b4 = page.url() + "|" + (await page.title());
    await page.mouse.click(s.x, s.y);
    await new Promise((k) => setTimeout(k, 1200));
    trace.push({ a: "clickxy", x: s.x, y: s.y, changed: (page.url() + "|" + (await page.title())) !== b4 });
  }
  const out = await st();
  out.trace = trace;
  return out;
};`;
}

/**
 * Fill and submit a login in a browser this account owns: the credential is decrypted in the Worker,
 * typed here, and never posted to a third party. The verdict comes from the page, exactly as /use
 * reads it, and the submitted values are scrubbed out of everything returned.
 */
/**
 * One JPEG of the page this session is on, base64. Anything over 1.5 MB is dropped rather than
 * pushed through the response, and a page that will not be photographed simply has no picture.
 */
async function shoot(pg) {
  try {
    const buf = await pg.screenshot({ type: 'jpeg', quality: 60 });
    const bytes = new Uint8Array(buf || []);
    if (!bytes.length || bytes.length >= 1.5 * 1024 * 1024) return '';
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(bin);
  } catch (e) { return ''; }
}

/*
 * Cloudflare refuses a second browser within about ten seconds ("429: Unable to create new browser"),
 * so two logins in a row would break the second sentence. Sessions are spaced here, and a refusal
 * that still happens is retried once after the wait instead of being reported as a failure.
 */
const BROWSER_GAP_MS = 10000;

/* When the last browser was opened, in KV: an isolate's memory is not shared between requests, so
   the gap has to live somewhere both requests can see. */
async function browserGap(env) {
  let last = 0;
  try { last = Number(await env.VAULT.get('browser:last')) || 0; } catch (e) { last = 0; }
  const gap = BROWSER_GAP_MS - (Date.now() - last);
  if (gap > 0) await new Promise((done) => setTimeout(done, gap));
  try { await env.VAULT.put('browser:last', String(Date.now()), { expirationTtl: 3600 }); } catch (e) { /* spacing is best effort */ }
}

function rateLimited(e) {
  return /429|rate limit|unable to create new browser/i.test(String((e && e.message) || e || ''));
}

export async function fillLogin(env, opts) {
  const { url, username, password, selUser, selPass, selSubmit } = opts || {};
  const tried = !!(opts && opts.__tried);
  const startedAt = Date.now();
  const cred = { username: String(username || ''), password: String(password || '') };
  const scrub = (v) => {
    let t = String(v == null ? '' : v);
    for (const secret of [cred.password, cred.username]) {
      if (secret && String(secret).length >= 3) t = t.split(String(secret)).join('[•••]');
    }
    return t;
  };
  if (!env.BROWSER) return { ok: false, error: 'no browser binding on this worker', why: 'no binding' };
  // One session at a time, spaced: a login right after another waits its turn instead of failing.
  await browserGap(env);
  let browser = null;
  let pg = null;   // the page the session is on, so a fill that breaks can still be photographed
  try {
    const puppeteer = (await import('@cloudflare/puppeteer')).default;
    browser = await puppeteer.launch(env.BROWSER);
    pg = await browser.newPage();
    await pg.goto(String(url || ''), { waitUntil: 'domcontentloaded', timeout: 30000 });
    // Type into a field the way a person does. page.fill is not on every puppeteer build, so this
    // clicks the field, types, and falls back to setting the value and firing the same events.
    const put = async (sel, value) => {
      const el = await pg.$(sel);
      if (!el) throw new Error('field not found: ' + sel);
      try { await el.click({ clickCount: 3 }); } catch (e) { /* a field that will not take a click still takes keys */ }
      try { await el.type(value, { delay: 8 }); }
      catch (e) {
        await pg.evaluate((s, v) => {
          const n = document.querySelector(s);
          if (!n) return;
          n.value = v;
          n.dispatchEvent(new Event('input', { bubbles: true }));
          n.dispatchEvent(new Event('change', { bubbles: true }));
        }, sel, value);
      }
    };
    const userSel = selUser || 'input[type=email], input[name*=user i], input[name*=email i], input[type=text], input:not([type=password]):not([type=hidden]):not([type=submit]):not([type=checkbox])';
    await put(String(userSel), cred.username);
    await put(String(selPass || 'input[type=password]'), cred.password);
    try { await pg.click(String(selSubmit || 'button[type=submit], input[type=submit]'), { timeout: 8000 }); }
    catch (e) { await pg.keyboard.press('Enter'); }
    // Not every puppeteer build carries waitForTimeout; a plain timer is the same wait.
    await new Promise((done) => setTimeout(done, 2500));
    const bodyText = String(await pg.evaluate(() => document.body.innerText)).slice(0, 4000);
    const hasPass = await pg.evaluate(() => !!document.querySelector('input[type=password]'));
    const authed = /(sign ?out|log ?out|تسجيل الخروج|تسجيل خروج|my account|حسابي|profile|dashboard|settings|الأصدقاء|friends)/i.test(bodyText);
    const showsIdentity = bodyText.toLowerCase().includes(cred.username.toLowerCase())
      || /[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/.test(bodyText);
    const ok = !hasPass && authed && showsIdentity;
    const why = hasPass ? 'password field' : (!authed ? 'no authenticated control' : (!showsIdentity ? 'no identity on the page' : 'page shows a signed-in account'));
    // One picture from the session that is already open: no second browser, no second login.
    const shot = await shoot(pg);
    return {
      ok, site: String(url || '').replace(/^https?:\/\//i, '').split(/[/?#]/)[0].toLowerCase(),
      title: scrub(await pg.title()), url: scrub(pg.url()), text: scrub(bodyText),
      error: '', why: scrub(why), via: 'browser-rendering',
      shot, ms: Date.now() - startedAt,
    };
  } catch (e) {
    // Refused a browser slot: wait out the gap and try once more, rather than failing his sentence.
    if (!tried && rateLimited(e)) {
      try { if (browser) await browser.close(); } catch (ignored) { /* it may already be gone */ }
      await new Promise((done) => setTimeout(done, BROWSER_GAP_MS));
      return fillLogin(env, Object.assign({}, opts, { __tried: true }));
    }
    // A fill that broke still shows him where it broke: the page it was standing on.
    const shot = pg ? await shoot(pg) : '';
    const msg = String((e && e.message) || e);
    // A page with nothing to type into is a different failure from a browser that fell over: the
    // first says the address had no login form, the second says we never got to try.
    const why = /field not found/.test(msg) ? 'no login form' : 'browser failed';
    return { ok: false, error: scrub(msg).slice(0, 200), why, via: 'browser-rendering', shot, ms: Date.now() - startedAt };
  } finally {
    try { if (browser) await browser.close(); } catch (e) { /* a closed browser is not an error */ }
  }
}

/** The address a saved site is opened at: a host gets a slash, a host with a path does not. */
export function loginUrlFor(site) {
  const k = String(site || '').replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  return 'https://' + k + (k.indexOf('/') >= 0 ? '' : '/');
}

/*
 * Saving a login is not the same as having a login that works. The moment he hands over a password
 * is the only moment he can fix a typo, so one real attempt follows the save and the page says what
 * really happened. Nothing here can unsave the record: a check that cannot run leaves the save
 * exactly as it was and says so.
 */
export function saveCheckLine(cf, site) {
  const why = String((cf && cf.why) || '');
  if (cf && cf.ok) {
    return { verdict: 'ok', html: '<p>وجرّبت الدخول بالبيانات دي: <b>شغال</b>.</p>' };
  }
  // The site came back with its password form, which is the same signal the app's own check uses
  // for a refused login. That is the one case where the password itself is the likely problem.
  if (why === 'password field') {
    return {
      verdict: 'refused',
      html: '<p>بس لما جرّبت الدخول، الموقع رجّع صفحة الدخول تاني، يعني الباسورد غالباً مش مظبوط. اتأكد منه وابعت «اربط حسابي في ' + esc(site) + '» تاني عشان يوصلك لينك جديد.</p>',
    };
  }
  if (why === 'no login form') {
    return { verdict: 'no-form', html: '<p>وحفظت البيانات، بس صفحة الموقع مفيش فيها خانة دخول، فمش قادر أجرّبها من هنا. هتتجرّب أول مرة تستخدمها.</p>' };
  }
  if (why === 'browser failed') {
    return { verdict: 'unclear', html: '<p>وحفظت البيانات. المتصفح اللي عندنا مكملش المحاولة، فهتتجرّب أول مرة تستخدمها.</p>' };
  }
  return { verdict: 'unclear', html: '<p>وحفظت البيانات. مقدرتش أتأكد إن الدخول شغال دلوقتي، فهيتأكد أول مرة تستخدمها.</p>' };
}

export async function saveCheck(env, owner, site, username, password) {
  try {
    // Same door as a normal login: a browser is not opened when it cannot fit in today's time.
    const spent = await budgetUsed(env, owner);
    if (spent != null && spent + LOGIN_ESTIMATE_SECONDS > DAILY_BROWSER_SECONDS) {
      await audit(env, { action: 'save-check-skipped', owner, site, why: 'budget' });
      return { verdict: 'skipped', html: '<p>وحفظت البيانات. مفيش وقت متصفح كفاية النهاردة إني أجرّب الدخول، فهجرّبه أول مرة تستخدمه.</p>' };
    }
    const cf = await fillLogin(env, { url: loginUrlFor(site), username, password });
    await budgetAdd(env, owner, (Number(cf.ms) || 0) / 1000);
    await noteUse(env, owner, site, !!cf.ok);
    await audit(env, { action: 'save-check', owner, site, ok: !!cf.ok, why: String(cf.why || '').slice(0, 60), ms: cf.ms || 0 });
    return saveCheckLine(cf, site);
  } catch (e) {
    await audit(env, { action: 'save-check-error', owner, site, why: String((e && e.message) || e).slice(0, 80) });
    return { verdict: 'error', html: '<p>وحفظت البيانات. مقدرتش أجرّب الدخول دلوقتي، فهيتأكد أول مرة تستخدمها.</p>' };
  }
}

async function liveRun(env, state) {
  const res = await fetch('https://production-sfo.browserless.io/function?token=' + encodeURIComponent(env.BROWSERLESS_TOKEN), {
    method: 'POST', headers: { 'Content-Type': 'application/javascript' }, body: liveCode(state)
  });
  const raw = await res.text();
  // The token travels to Browserless in the query string, so any error that quotes the URL is
  // scrubbed before it can reach a caller, a log line or the model.
  const text = String(raw || '').split(String(env.BROWSERLESS_TOKEN || '\u0000')).join('[token]');
  if (!res.ok) return { ok: false, error: String(text || 'browserless refused').slice(0, 200) };
  let out = null;
  try { out = JSON.parse(text); } catch (e) { return { ok: false, error: 'browserless sent no page' }; }
  return {
    ok: true,
    body: {
      ok: true, mode: 'live-session',
      shot: (typeof out.shot === 'string' && out.shot.length < 3000000) ? out.shot : '',
      url: out.url || '', title: out.title || '',
      text: String(out.text || '').slice(0, MAX_OUT), textLen: Number(out.textLen) || 0,
      els: Array.isArray(out.els) ? out.els.slice(0, 80) : [],
      trace: Array.isArray(out.trace) ? out.trace : [],
      viewport: out.viewport || { w: 0, h: 0 },
      hasPassword: false
    }
  };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });

    try {
      /* ---- mint a single-use link: the bot for its user, or the app for its own signed-in user ---- */
      if (url.pathname === '/login-link' && request.method === 'POST') {
        const me = await whoami(request, env);
        const body = await request.json();
        const site = siteKey(body.site);
        const token = await mintToken(env, me.owner, site);
        await audit(env, { action: 'link-minted', owner: me.owner, site, via: me.via });
        return json({ ok: true, url: url.origin + '/login?t=' + encodeURIComponent(token), site }, 200, origin);
      }

      /* ---- the page a person fills in ---- */
      if (url.pathname === '/login' && request.method === 'GET') {
        let d;
        try { d = await readToken(env, url.searchParams.get('t')); }
        catch (e) { return errPage(String(e.message === 'expired' ? 'اللينك انتهت صلاحيته (10 دقايق).' : e.message === 'used' ? 'اللينك اتستخدم قبل كده.' : 'اللينك مش صالح.')); }
        const site = d.s;
        // The page promises who receives the credential at sign-in time, so it names the browser
        // service that is actually doing it now, not the one we used to use.
        const fillProc = String(env.FILL_VIA || 'browser') === 'firecrawl' ? 'Firecrawl' : 'Cloudflare';
        return page('دخول آمن لـ ' + esc(site), `
          <p>هتحفظ بيانات دخول <b>${esc(site)}</b> عشان Ayoub Ai يقدر يدخل مكانك ويساعدك جواه.</p>
          <p class="small"><b>اللي بيتحفظ:</b> اسم المستخدم والباسورد، مشفّرين بمفتاح موجود جوه السيرفر بس. محدش في Ayoub Ai يقدر يقرأهم أو يشوفهم، ولا صاحب التطبيق.
          <br><b>إمتى بيتفك التشفير:</b> وقت الدخول بس، عشان يتكتبوا في صفحة الموقع اللي انت اخترته. الكتابة دي بتحصل جوه متصفح في السحابة بنستخدمه (${fillProc})، فالقيمة بتوصل هناك في لحظة الدخول عشان تتكتب في الصفحة، ومش بتتخزن عندها. بعد كده بتتمسح من عندنا في الرد.
          <br><b>مين يقدر يستخدمهم:</b> صاحب الحساب ده بس، من حسابه هو. أي حد تاني بياخد رفض.
          <br><b>إزاي تمسحهم:</b> من البوت، أو من صفحة الحساب، في أي وقت.</p>
          <form method="POST" action="/login">
            <input type="hidden" name="t" value="${encodeURIComponent(url.searchParams.get('t'))}">
            <label>اسم المستخدم أو الإيميل</label>
            <input name="username" autocomplete="username" required>
            <label>الباسورد</label>
            <input name="password" type="password" autocomplete="current-password" required>
            <button type="submit">احفظ بأمان</button>
          </form>
          <p class="small">اللينك ده بيتستخدم مرة واحدة وبينتهي بعد 10 دقايق.</p>`);
      }

      /* ---- store the submitted login ---- */
      if (url.pathname === '/login' && request.method === 'POST') {
        const form = await request.formData();
        let d;
        try { d = await readToken(env, form.get('t')); }
        catch (e) { return errPage('اللينك مش صالح أو انتهت صلاحيته.'); }
        const username = String(form.get('username') || '').slice(0, 200);
        const password = String(form.get('password') || '');
        if (!username || !password) return errPage('ناقص اسم المستخدم أو الباسورد.');
        await env.VAULT.put('u:' + d.n, '1', { expirationTtl: 900 });
        await env.VAULT.put('c:' + d.o + ':' + d.s, await seal(env, { site: d.s, username, password, added: Date.now() }));
        await indexAdd(env, d.o, d.s);
        await audit(env, { action: 'stored', owner: d.o, site: d.s, via: 'link' });
        // Saving is not working: one real attempt follows, and the page tells him the truth about it.
        const v = await saveCheck(env, d.o, d.s, username, password);
        return page('تم الحفظ', '<p>تمام، حفظت بيانات <b>' + esc(d.s) + '</b> مشفّرة. مش هتظهر لأي حد تاني.</p>' + v.html + '<p class="small">لو غيّرت الباسورد بعد كده، ابعت لينك جديد وحدّثه.</p>');
      }

      /* ---- list / delete (owner) ---- */
      if (url.pathname === '/vault' && request.method === 'GET') {
        const me = await whoami(request, env);
        // The owner and nobody else: OWNER_UID is the extra guard the README promises.
        if (env.OWNER_UID && String(me.owner) !== String(env.OWNER_UID)) return json({ ok: false, error: 'forbidden' }, 403, origin);
        const list = await env.VAULT.list({ prefix: 'c:' + me.owner + ':' });
        // KV's list can lag behind a write or a delete by up to a minute, so take the
        // owner's index too and confirm every candidate key still exists.
        const cand = new Set(await indexRead(env, me.owner));
        for (const k of list.keys) cand.add(k.name.split(':').slice(2).join(':'));
        const sites = [];
        const used = {};
        const users = {};
        for (const s of cand) {
          const blob = await env.VAULT.get('c:' + me.owner + ':' + s);
          if (!blob) continue;
          sites.push(s);
          // The account name is his own label for the login, not a secret; the password never leaves
          // the sealed record and is not read here.
          try {
            const rec = await open(env, blob);
            const name = String((rec && rec.username) || '').trim();
            if (name) users[s] = name.slice(0, 120);
          } catch (e) { /* a record that will not open simply has no name to show */ }
          const u = await readUse(env, me.owner, s);
          if (u) used[s] = u;
        }
        await audit(env, { action: 'list', owner: me.owner, via: me.via });
        return json({ ok: true, sites, used, users }, 200, origin);
      }
      if (url.pathname === '/vault/delete' && request.method === 'POST') {
        const me = await whoami(request, env);
        // The owner and nobody else: OWNER_UID is the extra guard the README promises.
        if (env.OWNER_UID && String(me.owner) !== String(env.OWNER_UID)) return json({ ok: false, error: 'forbidden' }, 403, origin);
        const site = siteKey((await request.json()).site);
        await env.VAULT.delete('c:' + me.owner + ':' + site);
        await env.VAULT.delete('l:' + me.owner + ':' + site).catch(() => {});
        await indexDel(env, me.owner, site);
        await audit(env, { action: 'deleted', owner: me.owner, site, via: me.via });
        return json({ ok: true }, 200, origin);
      }

      /* ---- use a stored login inside a real browser ---- */
      if (url.pathname === '/use' && request.method === 'POST') {
        const me = await whoami(request, env);
        const b = await request.json();
        return await handleUse(env, me, origin, b);
      }

      async function handleUse(env, me, origin, b) {
        const site = siteKey(b.site);
        const blob = await env.VAULT.get('c:' + me.owner + ':' + site);
        if (!blob) return json({ ok: false, error: 'no login stored for that site' }, 404, origin);
        const cred = await open(env, blob);
        const loginUrl = String(b.url || loginUrlFor(site));
        const selUser = String(b.selUser || 'input[type=email], input[name*=user i], input[name*=email i], input[type=text]');
        const selPass = String(b.selPass || 'input[type=password]');
        const submit = String(b.selSubmit || 'button[type=submit], input[type=submit]');
        // The fill runs in a browser this account owns, so the plaintext never leaves Cloudflare.
        // FILL_VIA=firecrawl is the one-flag way back to the old path while this beds in.
        if (String(env.FILL_VIA || 'browser') !== 'firecrawl') {
          // The door, before a browser is launched: a login that cannot fit in what is left of
          // today's browser time is refused here, in his words, instead of dying halfway.
          const spent = await budgetUsed(env, me.owner);
          if (spent != null && spent + LOGIN_ESTIMATE_SECONDS > DAILY_BROWSER_SECONDS) {
            await audit(env, { action: 'budget-refused', owner: me.owner, site, spent });
            return json({ ok: false, budget: true, site, used: spent, why: 'daily browser budget spent' }, 200, origin);
          }
          const cf = await fillLogin(env, {
            url: loginUrl, username: cred.username, password: cred.password,
            selUser, selPass, selSubmit: submit,
          });
          await budgetAdd(env, me.owner, (Number(cf.ms) || 0) / 1000);
          await audit(env, { action: 'used', owner: me.owner, site, via: 'browser-rendering', ok: !!cf.ok, ms: cf.ms || 0 });
          await noteUse(env, me.owner, site, !!cf.ok);
          return json({
            ok: !!cf.ok, site,
            title: cf.title || '', url: cf.url || loginUrl,
            text: cf.text || '', error: cf.error || '', why: cf.why || '',
            shot: cf.shot || '',
            via: 'browser-rendering',
          }, 200, origin);
        }
        const profile = 'acct-' + me.owner.replace(/[^A-Za-z0-9-]/g, '').slice(0, 40) + '-' + site.replace(/[^A-Za-z0-9-]/g, '');
        const code = [
          'const T=8000;const out={ok:false,title:"",url:"",err:"",why:""};',
          'const USER=' + JSON.stringify(String(cred.username || '')) + ';',
          'try{',
          '  await page.fill(' + JSON.stringify(selUser) + ',' + JSON.stringify(cred.username) + ',{timeout:T});',
          '  await page.fill(' + JSON.stringify(selPass) + ',' + JSON.stringify(cred.password) + ',{timeout:T});',
          '  try{await page.click(' + JSON.stringify(submit) + ',{timeout:T});}catch(e){await page.keyboard.press("Enter");}',
          '  await page.waitForTimeout(3500);',
          // Signed in is decided from the page, not from the address: a wall at /two-factor,
          // /challenge or /?error=invalid is not a login, and a URL without the word "login" is not
          // a login either. Three things must hold: no visible password field, an authenticated
          // control on the page, and the identity the page itself shows.
          '  const bodyText=(await page.innerText("body")).slice(0,4000);',
          '  const hasPass=(await page.$("input[type=password]"))!==null;',
          '  const authed=/(sign ?out|log ?out|تسجيل الخروج|تسجيل خروج|my account|حسابي|profile|dashboard|settings|الأصدقاء|friends)/i.test(bodyText);',
          '  const showsIdentity=bodyText.toLowerCase().includes(String(USER).toLowerCase())||/[\\w.+-]+@[\\w.-]+\\.[A-Za-z]{2,}/.test(bodyText);',
          '  out.ok=(!hasPass)&&authed&&showsIdentity;',
          '  out.why=(hasPass?"password field":!authed?"no authenticated control":!showsIdentity?"no identity on the page":"page shows a signed-in account");',
          '  out.title=await page.title();out.url=page.url();',
          '  out.text=bodyText.slice(0,1500);',
          '}catch(e){out.err=String(e&&e.message||e).slice(0,200)}',
          'JSON.stringify(out);'
        ].join('\n');
        const sres = await fetch(FIRECRAWL + '/scrape', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: loginUrl, formats: ['markdown'], profile: { name: profile, saveChanges: true } })
        });
        const sj = await sres.json();
        if (!sj.success) throw new Error('scrape failed');
        const sid = sj.data.metadata.scrapeId;
        let out = null;
        try {
          const ir = await fetch(FIRECRAWL + '/scrape/' + sid + '/interact', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code, language: 'node' })
          });
          const ij = await ir.json();
          if (ij.result) out = JSON.parse(ij.result);
        } finally {
          await fetch(FIRECRAWL + '/scrape/' + sid + '/interact', { method: 'DELETE' }).catch(() => {});
        }
        // Nothing the site echoed back may carry the credential: a form that repeats the value it
        // was given would otherwise put the password in a response, and from there into the model.
        const scrub = (v) => {
          let t = String(v == null ? '' : v);
          for (const secret of [cred.password, cred.username]) {
            if (secret && String(secret).length >= 3) t = t.split(String(secret)).join('[•••]');
          }
          return t;
        };
        await audit(env, { action: 'used', owner: me.owner, site, via: me.via, ok: !!(out && out.ok) });
        await noteUse(env, me.owner, site, !!(out && out.ok));
        return json({
          ok: !!(out && out.ok), site,
          title: scrub((out && out.title) || ''), url: scrub((out && out.url) || loginUrl),
          text: scrub((out && out.text) || ''), error: scrub((out && out.err) || ''),
          why: scrub((out && out.why) || '')
        }, 200, origin);
      }

      /* ---- probe: run steps in a browser with no stored login, for checking what a public
         page actually returns (elements, handles, what a click did). Guarded by its own key so it
         can never touch anyone's session. ---- */
      if (url.pathname === '/probe' && request.method === 'POST') {
        // Two keys are accepted: the probe's own, and the bot key the backend already holds, so the
        // public probe page can go through the backend without the probe key ever leaving it.
        const k = String(request.headers.get('x-probe-key') || '');
        const bk = String(request.headers.get('x-bot-key') || '');
        const okProbe = !!env.PROBE_KEY && k === env.PROBE_KEY;
        const okBot = !!env.BOT_KEY && bk === env.BOT_KEY;
        // A key or nothing. An Origin header is a claim by the caller, not a credential: anyone can
        // send the site's origin, and the worst a stranger could do here is spend a scrape credit.
        if (!okProbe && !okBot) return json({ ok: false, error: 'no probe key', seen: { origin: String(request.headers.get('origin') || '-'), probe: k ? 'yes' : 'no', bot: bk ? 'yes' : 'no' } }, 403, origin);
        const b = await request.json();
        const start = String(b.url || '').trim();
        if (!/^https?:\/\//i.test(start)) return json({ ok: false, error: 'bad url' }, 400, origin);
        const steps = cleanSteps(b.steps);
        const sres = await fetch(FIRECRAWL + '/scrape', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: start, formats: ['markdown'] })
        });
        const sj = await sres.json();
        if (!sj || !sj.success) return json({ ok: false, error: 'page did not open' }, 200, origin);
        const sid = sj.data && sj.data.metadata && sj.data.metadata.scrapeId;
        let out = null;
        try {
          const ir = await fetch(FIRECRAWL + '/scrape/' + sid + '/interact', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: stepCode(steps, null, true), language: 'node' })
          });
          const ij = await ir.json();
          if (ij.result) { try { out = JSON.parse(ij.result); } catch (e) { out = { text: String(ij.result).slice(0, 2000) }; } }
          if (!out) return json({ ok: false, error: String(ij.error || 'interact failed').slice(0, 200) }, 200, origin);
        } finally {
          await fetch(FIRECRAWL + '/scrape/' + sid + '/interact', { method: 'DELETE' }).catch(() => {});
        }
        return json({
          ok: true, mode: 'keyless-scrape',
          shot: (typeof out.shot === 'string' && out.shot.length < 3000000) ? out.shot : '',
          url: out.url || start, title: out.title || '',
          text: String(out.text || '').slice(0, MAX_OUT),
          textLen: String(out.text || '').length,
          els: Array.isArray(out.els) ? out.els.slice(0, 80) : [],
          trace: Array.isArray(out.trace) ? out.trace : [],
          viewport: (out && out.viewport) || { w: 0, h: 0 },
          hasPassword: !!out.pw
        }, 200, origin);
      }

      /* ---- live: a real browser for one task, driven by coordinate clicks.
         Browserless runs Puppeteer code over plain HTTP. One call opens the page and replays every
         step of the task in a single browser session, so the page stays open in front of the model
         from the first look to the last click; the step list lives in KV so the next call resumes
         where the last one stopped. ---- */
      if (url.pathname === '/live' && request.method === 'POST') {
        const k = String(request.headers.get('x-probe-key') || '');
        const bk = String(request.headers.get('x-bot-key') || '');
        const okProbe = !!env.PROBE_KEY && k === env.PROBE_KEY;
        const okBot = !!env.BOT_KEY && bk === env.BOT_KEY;
        // A key or nothing, exactly as on /probe: an Origin header proves nothing about the caller.
        if (!okProbe && !okBot) return json({ ok: false, error: 'no probe key' }, 403, origin);
        if (!env.BROWSERLESS_TOKEN) return json({ ok: false, error: 'no browserless token on the server' }, 200, origin);
        const b = await request.json();
        const sid = String(b.sid || '');
        const key = sid ? 'live:' + sid : '';
        if (b.close) {
          if (key) await env.VAULT.delete(key).catch(() => {});
          return json({ ok: true, closed: true }, 200, origin);
        }
        let state = null;
        if (sid) {
          if (!/^[a-z0-9\-]{8,64}$/i.test(sid)) return json({ ok: false, error: 'bad sid' }, 400, origin);
          const raw = await env.VAULT.get(key);
          if (!raw) return json({ ok: false, error: 'session expired' }, 200, origin);
          try { state = JSON.parse(raw); } catch (e) { return json({ ok: false, error: 'bad session' }, 200, origin); }
        } else {
          const start = String(b.url || '').trim();
          if (!/^https?:\/\//i.test(start)) return json({ ok: false, error: 'bad url' }, 400, origin);
          state = { base: start, steps: [] };
          const nid = 'L' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
          const res = await liveRun(env, state);
          if (!res.ok) return json(res, 200, origin);
          await env.VAULT.put('live:' + nid, JSON.stringify(state), { expirationTtl: 1800 });
          return json({ ...res.body, sid: nid, liveView: '' }, 200, origin);
        }
        if (typeof b.x === 'number' && typeof b.y === 'number') {
          state.steps.push({ x: Math.max(0, Math.round(b.x)), y: Math.max(0, Math.round(b.y)) });
          if (state.steps.length > 12) state.steps = state.steps.slice(-12);
        }
        const res = await liveRun(env, state);
        if (!res.ok) return json(res, 200, origin);
        await env.VAULT.put(key, JSON.stringify(state), { expirationTtl: 1800 });
        return json({ ...res.body, sid: sid, liveView: String(b.liveView || '') }, 200, origin);
      }

      /* ---- a page we own, to prove the fill without touching anyone's account ---- */
      if (url.pathname === '/testlogin' && request.method === 'GET') {
        return testLoginPage(false);
      }
      if (url.pathname === '/testlogin' && request.method === 'POST') {
        const form = await request.formData();
        const u = String(form.get('u') || '');
        const p = String(form.get('p') || '');
        // The only login this page accepts, so a wrong fill is visibly wrong.
        if (u === 'test-user' && p === 'test-pass-123') return testSignedInPage('test-user');
        return testLoginPage(true);
      }
      if (url.pathname === '/testlogin/out') {
        return testLoginPage(false);
      }

      /* ---- prove the fill on that page: bot key or the one-time fill key ---- */
      if (url.pathname === '/filltest' && request.method === 'POST') {
        const bk = String(request.headers.get('x-bot-key') || '');
        const fk = String(request.headers.get('x-fill-key') || '');
        const okBot = !!env.BOT_KEY && bk === env.BOT_KEY;
        const okFill = !!env.FILLTEST_KEY && fk === env.FILLTEST_KEY;
        if (!okBot && !okFill) return json({ ok: false, error: 'no key' }, 403, origin);
        const b = await request.json().catch(() => ({}));
        const out = await fillLogin(env, {
          url: String(b.url || 'https://ayoub-ai-web.ayoub-ai-1979231978.workers.dev/testlogin'),
          username: String(b.username || 'test-user'),
          password: String(b.password || 'test-pass-123'),
          // The page we own uses plain field names, so the proof does not depend on a guess.
          selUser: b.selUser || 'input[name=u]', selPass: b.selPass || 'input[name=p]', selSubmit: b.selSubmit,
        });
        return json(out, 200, origin);
      }

      /* ---- run a short step list in a real browser, inside the owner's session ---- */
      if (url.pathname === '/run' && request.method === 'POST') {
        const me = await whoami(request, env);
        if (!(await rateOk(env, me.owner, 40))) {
          return json({ ok: false, error: 'وصلت لحد الاستخدام النهاردة. جرّب تاني بكرة.' }, 429, origin);
        }
        const b = await request.json();
        const start = String(b.url || '').trim();
        if (!/^https?:\/\//i.test(start)) return json({ ok: false, error: 'bad url' }, 400, origin);
        let host = '';
        try { host = new URL(start).hostname.toLowerCase(); } catch (e) { return json({ ok: false, error: 'bad url' }, 400, origin); }
        const site = siteKey(start);
        const steps = cleanSteps(b.steps);
        const wantShot = b.shot === true;
        let blob = await env.VAULT.get('c:' + me.owner + ':' + site);
        if (!blob && site.indexOf('/') > 0) blob = await env.VAULT.get('c:' + me.owner + ':' + hostKey(site));
        let cred = null;
        if (blob) { try { cred = await open(env, blob); } catch (e) { cred = null; } }
        const profile = profileFor(me.owner, site, !!blob);
        const sres = await fetch(FIRECRAWL + '/scrape', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: start, formats: ['markdown', 'screenshot'], profile: { name: profile, saveChanges: true } })
        });
        const sj = await sres.json();
        if (!sj || !sj.success) throw new Error('الصفحة ماتفتحتش');
        const sid = sj.data && sj.data.metadata && sj.data.metadata.scrapeId;
        let out = null, runErr = '';
        const code = stepCode(steps, cred, wantShot);
        // The keyless interact call comes back "Forbidden." now and then (rate limit).
        // One retry turns that into a normal answer instead of a page with no text or image.
        for (let attempt = 0; attempt < 3 && !out; attempt++) {
          try {
            const ir = await fetch(FIRECRAWL + '/scrape/' + sid + '/interact', {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ code, language: 'node' })
            });
            const ij = await ir.json();
            runErr = ij.error || '';
            if (ij.result) { try { out = JSON.parse(ij.result); } catch (e) { out = { text: String(ij.result).slice(0, MAX_OUT) }; } }
          } catch (e) { runErr = runErr || String((e && e.message) || e).slice(0, 200); }
          if (!out) await new Promise((r) => setTimeout(r, 1500 + attempt * 1500));
        }
        try {
          await fetch(FIRECRAWL + '/scrape/' + sid + '/interact', { method: 'DELETE' }).catch(() => {});
        } catch (e) {}
        let shotOut = (out && typeof out.shot === 'string') ? out.shot : '';
        if (wantShot && !shotOut) {
          // The interact call died (Firecrawl answers "Forbidden." now and then). The scrape
          // already rendered this page in the same profile, so its screenshot still shows
          // the page in the owner's session rather than no image at all.
          const sUrl = sj && sj.data && sj.data.screenshot;
          if (sUrl) {
            try {
              const ir2 = await fetch(sUrl);
              if (ir2.ok) shotOut = Buffer.from(await ir2.arrayBuffer()).toString('base64');
            } catch (e) { shotOut = ''; }
          }
        }
        await audit(env, { action: 'ran', owner: me.owner, site, via: me.via, steps: steps.length, session: !!blob });
        return json({
          ok: true, session: !!blob, site,
          title: (out && out.title) || '',
          url: (out && out.url) || start,
          text: (out && out.text) || '',
          stepError: (out && out.stepError) || runErr || '',
          shot: (typeof shotOut === 'string' && shotOut.length < 3000000) ? shotOut : '',
          hasPassword: !!(out && out.pw),
          // The page's actionable elements with handles, and what each click actually did.
          els: (out && Array.isArray(out.els)) ? out.els : [],
          trace: (out && Array.isArray(out.trace)) ? out.trace : [],
          fallback: String((sj.data && sj.data.markdown) || '').slice(0, MAX_OUT)
        }, 200, origin);
      }

      return json({ ok: false, error: 'not found' }, 404, origin);
    } catch (e) {
      return json({ ok: false, error: String((e && e.message) || e).slice(0, 200) }, 400, origin);
    }
  }
};

export { seal, open, mintToken, readToken, siteKey, verifyIdToken };