// The browser loop: the model decides each step, the app performs it and feeds back what happened.
//
// The real part41 block is read out of app/app.js. The model is scripted and the hidden browser is
// faked, so what this proves is the loop itself: the state the model is given, one action per turn,
// a failed step coming back as an observation, the budget, and the single line he ends up hearing.
import fs from 'node:fs';

const APP = fs.readFileSync(new URL('../app/app.js', import.meta.url), 'utf8');

function grabFn(name) {
  const at = APP.indexOf('function ' + name + '(') >= 0 ? APP.indexOf('function ' + name + '(') : APP.indexOf('async function ' + name + '(');
  if (at < 0) throw new Error('missing ' + name);
  let i = APP.indexOf('{', at), depth = 0;
  for (; i < APP.length; i++) {
    if (APP[i] === '{') depth++;
    else if (APP[i] === '}') { depth--; if (!depth) return APP.slice(at, i + 1); }
  }
  throw new Error('unbalanced ' + name);
}

const mark = APP.indexOf('/* ---------- part41');
if (mark < 0) throw new Error('part41 missing');
const SRC = ['normIntent', 'urlFromText', 'siteFromText', 'pgClauses', 'pgTarget', 'pgTypeStep', 'pgStepOf']
  .map(grabFn).join('\n')
  + '\nconst hasAnyOf = (t, list) => list.some((w) => t.indexOf(w) >= 0);\n'
  + APP.slice(mark);

const PAGE0 = { href: 'https://me-portal.qureo.education/login', title: 'QUREO', text: 'Where would you like to go? ابدأ Go to Learning Login', els: 'button: ابدأ\nlink: Go to Learning Login' };
const PAGE1 = { href: 'https://me-portal.qureo.education/learn', title: 'Learning', text: 'اختر الكورس: JavaScript، Python', els: 'link: JavaScript\nlink: Python' };

function harness(opts) {
  const o = opts || {};
  const said = [];
  const cmds = [];
  const asked = [];
  let page = o.page || PAGE0;
  const win = {
    Native: {
      pageCmd(cmd, arg) {
        cmds.push([cmd, arg]);
        setTimeout(() => {
          if (cmd === 'open') { win.onPageResult('open', true, '', page.href, page.title, page.text, page.els, 'JPEGDATA'); return; }
          if (cmd === 'click') {
            const hit = page.els.indexOf(String(arg)) >= 0;
            if (hit) { page = PAGE1; win.onPageResult('click', true, String(arg), page.href, page.title, page.text, page.els, 'JPEGDATA'); }
            else win.onPageResult('click', false, 'مفيش حاجة على الصفحة بالاسم ده', page.href, page.title, page.text, page.els, '');
            return;
          }
          win.onPageResult(cmd, true, '', page.href, page.title, page.text, page.els, 'JPEGDATA');
        }, 0);
      }
    },
    onPageResult: function () {}
  };
  const script = (o.script || []).slice();
  const factory = new Function(
    'window', 'S', 'LAST_SITE', 'sysSay', 'diagAdd', 'now', '$', 'recordUserMessage', 'rememberSite',
    'PG', 'PGE', 'PGV', 'fetch', 'maybePageActNow',
    SRC + '\nreturn { agentStart, agentIntent, AG };'
  );
  const api = factory(
    win, { meta: {}, msgs: [], user: null }, o.lastSite || 'me-portal.qureo.education', (t) => said.push(t), () => {}, () => Date.now(), () => null, () => {}, () => {},
    { on: false }, { on: false }, { on: false },
    async (url, init) => {
      const body = JSON.parse(init.body);
      asked.push(body);
      const next = script.shift() || { act: 'finish', say: 'خلصت.' };
      return { ok: true, json: async () => ({ act: next }) };
    },
    () => false
  );
  return { api, win, said, cmds, asked };
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const cases = [];
const check = (n, p, x) => cases.push([n, p, x]);

// 1. A real job runs step by step, and the model is handed the page each time.
{
  const h = harness({
    script: [
      { act: 'click', label: 'ابدأ', why: 'الدخول على صفحة التعلم' },
      { act: 'click', label: 'JavaScript', why: 'الكورس المطلوب' },
      { act: 'finish', say: 'فتحت كورس JavaScript.' }
    ]
  });
  h.api.agentStart('روح على موقع المدرسة وسجل دخول واختار كورس الجافاسكريبت');
  await wait(60);
  const asked1 = h.asked[0] || {};
  check('the loop starts by opening the site', h.cmds[0] && h.cmds[0][0] === 'open', JSON.stringify(h.cmds));
  check('the model is given the page state, not a summary', /العناصر/.test(String(asked1.state)) && /ابدأ/.test(String(asked1.state)), String(asked1.state).slice(0, 80));
  check('the model is given the goal', /كورس/.test(String(asked1.goal)), String(asked1.goal));
  check('each action is executed in order', h.cmds.map((c) => c[0]).join(',') === 'open,click,click', JSON.stringify(h.cmds));
  check('he hears one short line, the model\'s result', h.said.length === 1 && h.said[0] === 'فتحت كورس JavaScript.', JSON.stringify(h.said));
  check('the trace records every step', h.api.AG.trace.length >= 3, JSON.stringify(h.api.AG.trace));
}

// 2. A failed step goes back into the loop as an observation, not to him as a reply.
{
  const h = harness({
    script: [
      { act: 'click', label: 'زرار مش موجود', why: 'أول محاولة' },
      { act: 'click', label: 'ابدأ', why: 'محاولة تانية بالاسم الصح' },
      { act: 'finish', say: 'دخلت.' }
    ]
  });
  h.api.agentStart('روح على الموقع واضغط الزرار');
  await wait(80);
  const trace = h.api.AG.trace.join(' | ');
  check('a miss is recorded as a miss', /✘/.test(trace), trace.slice(0, 120));
  check('and the loop keeps going instead of answering him', h.cmds.map((c) => c[0]).join(',') === 'open,click,click', JSON.stringify(h.cmds));
  check('he still hears one line at the end', h.said.length === 1 && h.said[0] === 'دخلت.', JSON.stringify(h.said));
}

// 3. The step budget stops a runaway loop, and he hears where it got to.
{
  const many = [];
  for (let i = 0; i < 20; i++) many.push({ act: 'scroll', why: 'خطوة ' + i });
  const h = harness({ script: many });
  h.api.agentStart('روح على الموقع وانزل لتحت خالص');
  await wait(200);
  const scrolls = h.cmds.filter((c) => c[0] === 'scroll').length;
  check('the loop stops at the budget', scrolls === 12, 'scrolls=' + scrolls);
  check('and says where it stopped', h.said.length === 1 && /وقفت/.test(h.said[0]), JSON.stringify(h.said));
}

// 3b. The whole page, grouped, with an honest line about what did not fit.
{
  const longText = 'سطر في الصفحة. '.repeat(900);
  const manyEls = 'scroll=0/3200 view=800 full=1\n' + Array.from({ length: 100 }, (_, i) => 'link: رابط رقم ' + i).join('\n') + '\nbutton: ابدأ [تحت الشاشة]';
  const h = harness({ script: [{ act: 'finish', say: 'خلصت.' }], page: { href: 'https://x.example/', title: 'X', text: longText, els: manyEls } });
  h.api.agentStart('روح على الموقع ده وشوف الصفحه كامله');
  await wait(40);
  const st = String((h.asked[0] || {}).state || '');
  check('the whole page is sent, not a head', st.indexOf('حرف كمان مش مبعوتين') >= 0, st.slice(0, 120));
  check('the elements are grouped', /button:/.test(st) && /link:/.test(st), st.slice(0, 160));
  check('offscreen elements are marked', /تحت الشاشة/.test(st), '');
  check('the scroll position is a fact it gets', /التمرير: 0\/3200/.test(st), '');
  check('the picture rides with every step', !!((h.asked[0] || {}).shot || (h.asked[1] || {}).shot), JSON.stringify(Object.keys(h.asked[0] || {})));
  check('and what was left out is stated', /وفيه \d+ كمان مش مبعوتين/.test(st), '');
  check('a cropped picture says it is cropped', /الصورة مقطوعة/.test(st), '');
}

// 3c. "Find this on the page" is an action the loop can take.
{
  const h = harness({ script: [{ act: 'find', word: 'الكورسات', why: 'تحت الشاشة' }, { act: 'finish', say: 'لقيتها.' }] });
  h.api.agentStart('روح على الموقع ودور على الكورسات');
  await wait(60);
  check('find scrolls to the word', h.cmds.some((c) => c[0] === 'find' && c[1] === 'الكورسات'), JSON.stringify(h.cmds));
}

// 3d. Going forward again after a back is an action, not a dead end.
{
  const h = harness({ script: [{ act: 'back', why: 'رجوع' }, { act: 'forward', why: 'أرجع تاني' }, { act: 'finish', say: 'رجعت.' }] });
  h.api.agentStart('روح على الموقع وارجع وكمّل');
  await wait(60);
  check('forward is in the vocabulary', h.cmds.some((c) => c[0] === 'forward'), JSON.stringify(h.cmds));
}

// 3e. His exact sentence opens that exact URL, path included — never the app's own site.
{
  const h = harness({ lastSite: 'hussam213.github.io/ayoub-ai/app' });
  h.api.agentStart('افتح https://me-portal.qureo.education/login و سجل عليه و دوس علي تسجيل دخول للتعلم و ابعتلي اسكرين');
  await wait(30);
  check('the URL in his message is the target, with its path', h.cmds[0] && h.cmds[0][1] === 'https://me-portal.qureo.education/login', JSON.stringify(h.cmds[0]));
}

// 4. A message with no site in it is not a browser job.
{
  const h = harness({ script: [] });
  check('no site, no loop', h.api.agentIntent('دوس على ابدأ') === false, 'intent');
}

let failed = 0;
for (const [n, p, x] of cases) { console.log((p ? 'PASS ' : 'FAIL ') + n + (p ? '' : ' -> ' + x)); if (!p) failed++; }
process.exit(failed ? 1 : 0);
