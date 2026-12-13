/**
 * Ayoub Ai - web actions gateway (Cloudflare Worker, free plan).
 *
 * The app posts a small, fixed-shape plan and the Worker runs it in a real
 * browser. The model never sends code: it sends data, and this file compiles
 * that data into Playwright statements with JSON.stringify, so nothing it
 * writes can escape into executable code.
 *
 *   POST /run   Authorization: Bearer <firebase id token>
 *   { "plan": { "url": "https://...", "steps": [ {"a":"type","sel":"#q","txt":"..."} ] } }
 *
 * Free path: Firecrawl /interact (2 credits per browser minute, prorated) for
 * anything that clicks or types; Jina Reader (no key, 20 rpm) for a plain read.
 * No secrets are required: both are called keyless.
 */

const PROJECT = 'ayoub-ai-chat';
const ISSUER = 'https://securetoken.google.com/' + PROJECT;
const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const FIRECRAWL = 'https://api.firecrawl.dev/v2';
const JINA = 'https://r.jina.ai/';

const ALLOWED_ORIGINS = [
  'https://hussam213.github.io',
  'http://localhost:8080',
  'http://127.0.0.1:8080'
];

const MAX_STEPS = 12;
const MAX_TEXT = 400;
const MAX_BODY = 20000;
const MAX_OUT = 12000;

/* ------------------------------------------------------------------ auth */

function b64uToBytes(s) {
  s = String(s).replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function b64uToJson(s) {
  return JSON.parse(new TextDecoder().decode(b64uToBytes(s)));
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

/** Verify a Firebase ID token. Returns the payload, or throws. */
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
    'jwk',
    { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify']
  );
  const sig = b64uToBytes(parts[2]);
  const ok = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    key,
    sig,
    new TextEncoder().encode(parts[0] + '.' + parts[1])
  );
  if (!ok) throw new Error('bad signature');

  const now = Math.floor(Date.now() / 1000);
  if (payload.aud !== PROJECT) throw new Error('bad aud');
  if (payload.iss !== ISSUER) throw new Error('bad iss');
  if (!payload.sub || typeof payload.sub !== 'string') throw new Error('bad sub');
  if (!payload.exp || payload.exp < now) throw new Error('expired');
  if (payload.iat && payload.iat > now + 300) throw new Error('bad iat');

  return payload;
}

/* ------------------------------------------------------- plan -> code */

function okStr(v, max) {
  return typeof v === 'string' && v.length > 0 && v.length <= max;
}

const SAFE_SEL = /^[^'"`\n\r\\]{1,160}$/;

/** Validate a plan; throws on anything the browser should not run. */
function validatePlan(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('plan missing');
  const url = String(raw.url || '').trim();
  if (!/^https?:\/\/[^\s]+$/i.test(url)) throw new Error('url must be http(s)');
  const steps = Array.isArray(raw.steps) ? raw.steps.slice(0, MAX_STEPS) : [];
  const clean = [];
  for (const s of steps) {
    if (!s || typeof s !== 'object') continue;
    const a = String(s.a || '').toLowerCase();
    if (!['type', 'click', 'press', 'wait', 'scroll', 'read'].includes(a)) continue;
    const c = { a };
    if (okStr(s.sel, 160) && SAFE_SEL.test(s.sel)) c.sel = s.sel;
    if (okStr(s.ph, 80)) c.ph = s.ph;
    if (okStr(s.lbl, 80)) c.lbl = s.lbl;
    if (typeof s.txt === 'string' && s.txt.length <= MAX_TEXT) c.txt = s.txt;
    if (Number.isFinite(s.ms)) c.ms = Math.max(0, Math.min(8000, Math.round(s.ms)));
    clean.push(c);
  }
  return { url, steps: clean };
}

const PRELUDE = [
  'const T=6000;const out={text:"",title:"",url:"",stepError:""};',
  'const bad=e=>{out.stepError=out.stepError||String(e&&e.message||e).slice(0,200)};',
  'const pick=c=>c.css?page.locator(c.css):(c.role?page.getByRole(c.role,{name:c.text,exact:false}):page.getByText(c.text,{exact:false}));',
  'async function grab(cs){let last;for(const c of cs){try{const b=pick(c);const n=await b.count();for(let i=0;i<Math.min(n,6);i++){const l=b.nth(i);try{if(await l.isVisible())return l}catch(e2){}}last=new Error("not visible: "+String(c.css||c.text||c.role))}catch(e){last=e}}throw last||new Error("no target")}'
].join('\n');

function cssEsc(s) {
  return String(s).replace(/["\\]/g, '');
}

function compile(plan) {
  const J = JSON.stringify;
  const lines = [PRELUDE];
  for (const s of plan.steps) {
    const a = s.a;
    const cands = [];
    if (s.sel) cands.push({ css: s.sel });
    if (s.ph) {
      const p = cssEsc(s.ph);
      cands.push({ css: 'input[placeholder*="' + p + '"], textarea[placeholder*="' + p + '"]' });
    }
    if (s.lbl) cands.push({ css: '[aria-label*="' + cssEsc(s.lbl) + '"]' });

    if (a === 'type') {
      if (typeof s.txt !== 'string' || !cands.length) continue;
      lines.push('try{const l=await grab(' + J(cands) + ');await l.fill(' + J(s.txt) + ')}catch(e){bad(e)}');
    } else if (a === 'click') {
      if (typeof s.txt === 'string') {
        cands.push({ role: 'button', text: s.txt });
        cands.push({ role: 'link', text: s.txt });
        cands.push({ text: s.txt });
      }
      if (!cands.length) continue;
      lines.push('try{const l=await grab(' + J(cands) + ');await l.click();await page.waitForTimeout(1200)}catch(e){bad(e)}');
    } else if (a === 'press') {
      const key = okStr(s.txt, 24) ? s.txt : 'Enter';
      lines.push('try{await page.keyboard.press(' + J(key) + ');await page.waitForTimeout(1200)}catch(e){bad(e)}');
    } else if (a === 'wait') {
      lines.push('await page.waitForTimeout(' + (s.ms || 1500) + ');');
    } else if (a === 'scroll') {
      lines.push('await page.mouse.wheel(0,800);await page.waitForTimeout(800);');
    }
  }
  lines.push('try{out.title=await page.title();out.url=page.url();out.text=(await page.innerText("body")).slice(0,' + MAX_OUT + ')}catch(e){bad(e)}');
  lines.push('JSON.stringify(out);');
  return lines.join('\n');
}

/* ------------------------------------------------------------ providers */

async function firecrawlRun(plan) {
  const started = Date.now();
  const sres = await fetch(FIRECRAWL + '/scrape', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: plan.url, formats: ['markdown'] })
  });
  const sj = await sres.json().catch(() => ({}));
  if (!sj.success) throw new Error('scrape failed: ' + (sj.error || sres.status));
  const sid = sj.data && sj.data.metadata && sj.data.metadata.scrapeId;
  if (!sid) throw new Error('no scrape id');

  let out = null;
  let rawError = '';
  try {
    const r = await fetch(FIRECRAWL + '/scrape/' + sid + '/interact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: compile(plan), language: 'node' })
    });
    const j = await r.json().catch(() => ({}));
    rawError = j.error || '';
    if (j.result) {
      try {
        out = JSON.parse(j.result);
      } catch (e) {
        out = { text: String(j.result).slice(0, MAX_OUT) };
      }
    }
  } finally {
    await fetch(FIRECRAWL + '/scrape/' + sid + '/interact', { method: 'DELETE' }).catch(() => {});
  }

  const page = sj.data && sj.data.markdown ? String(sj.data.markdown) : '';
  return {
    provider: 'firecrawl',
    url: (out && out.url) || plan.url,
    title: (out && out.title) || '',
    text: (out && out.text) || page.slice(0, MAX_OUT),
    stepError: (out && out.stepError) || rawError || '',
    ms: Date.now() - started
  };
}

async function jinaRead(url) {
  const started = Date.now();
  const r = await fetch(JINA + url, { headers: { Accept: 'text/plain' } });
  if (!r.ok) throw new Error('reader ' + r.status);
  const text = await r.text();
  return {
    provider: 'jina',
    url,
    title: (text.match(/^Title:\s*(.+)$/m) || [])[1] || '',
    text: text.slice(0, MAX_OUT),
    stepError: '',
    ms: Date.now() - started
  };
}

/* -------------------------------------------------------------- worker */

function cors(origin) {
  const allow = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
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

export default {
  async fetch(request) {
    const origin = request.headers.get('Origin') || '';
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors(origin) });
    }

    if (request.method === 'GET') {
      return json(
        {
          ok: true,
          service: 'ayoub-ai web actions',
          providers: ['firecrawl:/interact', 'jina:reader'],
          maxSteps: MAX_STEPS
        },
        200,
        origin
      );
    }

    if (request.method !== 'POST' || url.pathname !== '/run') {
      return json({ ok: false, error: 'not found' }, 404, origin);
    }

    let payload;
    try {
      payload = await verifyIdToken(request.headers.get('Authorization'));
    } catch (e) {
      return json({ ok: false, error: 'unauthorized', detail: String(e.message || e) }, 401, origin);
    }

    const raw = await request.text();
    if (raw.length > MAX_BODY) return json({ ok: false, error: 'too large' }, 413, origin);

    let plan;
    try {
      plan = validatePlan((JSON.parse(raw || '{}') || {}).plan);
    } catch (e) {
      return json({ ok: false, error: String(e.message || e) }, 400, origin);
    }

    const interactive = plan.steps.some((s) => s.a === 'type' || s.a === 'click' || s.a === 'press');

    try {
      let result;
      if (interactive) {
        result = await firecrawlRun(plan);
      } else {
        try {
          result = await jinaRead(plan.url);
        } catch (e) {
          result = await firecrawlRun(plan);
        }
      }
      return json(Object.assign({ ok: true, uid: payload.sub, interactive }, result), 200, origin);
    } catch (e) {
      return json(
        { ok: false, error: 'run failed', detail: String((e && e.message) || e).slice(0, 300) },
        502,
        origin
      );
    }
  }
};

export { verifyIdToken, validatePlan, compile };
