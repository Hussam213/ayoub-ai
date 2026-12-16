// The page-action vocabulary: what he says, and the exact steps the app runs on the page.
//
// The real code is read out of app.js (normIntent, hasAnyOf, urlFromText, siteFromText and the
// part37 block), so this test fails if the shipped script changes shape. The hidden browser is
// faked: it answers the way the native side does, and the test checks the commands that were
// sent, in order, and what he would see at the end.
import fs from 'node:fs';

const APP = fs.readFileSync(new URL('../app/app.js', import.meta.url), 'utf8');

function grabFn(name) {
  const at = APP.indexOf('function ' + name + '(');
  if (at < 0) throw new Error('missing function ' + name);
  let i = APP.indexOf('{', at), depth = 0;
  for (; i < APP.length; i++) {
    if (APP[i] === '{') depth++;
    else if (APP[i] === '}') { depth--; if (!depth) return APP.slice(at, i + 1); }
  }
  throw new Error('unbalanced ' + name);
}

const mark = APP.indexOf('/* ---------- part37: page actions');
if (mark < 0) throw new Error('part37 missing');
const SRC = ['normIntent', 'urlFromText', 'siteFromText'].map(grabFn).join('\n')
  + '\nconst hasAnyOf = (t, list) => list.some((w) => t.indexOf(w) >= 0);\n'
  + APP.slice(mark);

// The page the app is looking at: the real chooser he landed on.
const PAGE = {
  url: 'https://me-portal.qureo.education/login',
  text: 'QUREO for Where would you like to go? ابدأ Go to Learning Login Go to Sprix Portal',
  elements: 'link: Go to Learning Login\nlink: Go to Sprix Portal'
};

// The same normalisation the click script uses on the phone: hamza forms folded, ء dropped,
// ة to ه, ى to ي, and everything that is not a letter or digit removed.
function norm(s) {
  return String(s || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/[ىي]/g, 'ي')
    .replace(/[\u064b-\u0652\u0640\u0621]/g, '').replace(/[^\p{L}\p{N}]+/gu, '').trim();
}

function harness(opts) {
  const o = opts || {};
  const sent = [];
  const said = [];
  let reply = null, shot = null;
  const shots = [];
  const win = {
    Native: {
      pageCmd(cmd, arg) {
        sent.push([cmd, arg]);
        setTimeout(() => {
          if (cmd === 'open') win.onPageResult('open', true, '', PAGE.url, 'QUREO', PAGE.text, PAGE.elements, '');
          else if (cmd === 'click') {
            const hit = norm(PAGE.text).includes(norm(arg));
            if (hit) win.onPageResult('click', true, '', PAGE.url, 'QUREO', PAGE.text, PAGE.elements, '');
            else win.onPageResult('click', false, 'مفيش حاجة على الصفحة بالاسم ده', PAGE.url, 'QUREO', '', PAGE.elements, '');
          } else if (cmd === 'type') win.onPageResult('type', true, '', PAGE.url, 'QUREO', PAGE.text, PAGE.elements, '');
          else if (cmd === 'press') win.onPageResult('press', true, '', PAGE.url, 'QUREO', PAGE.text, PAGE.elements, '');
          else if (cmd === 'shot') win.onPageResult('shot', true, '', PAGE.url, 'QUREO', PAGE.text, '', 'BASE64JPEG');
          else win.onPageResult(cmd, true, '', PAGE.url, 'QUREO', PAGE.text, PAGE.elements, '');
        }, 0);
      }
    },
    onSiteShot(b64, url, label, why, text) { shot = { b64, url, label, why, text }; }
  };
  // These cases cover the on-device loop, which now lives behind the escape hatch: server-side
  // browsing is the default, so the switch is off here on purpose.
  const S = { meta: { lastSite: o.lastSite || '', settings: { serverPages: false } }, msgs: [], thread: null };
  const factory = new Function(
    'window', 'S', 'LAST_SITE', 'sysSay', '$', 'recordUserMessage', 'rememberSite', 'aiReply', 'nid', 'now', 'setDoc', 'signInIntent', 'maybeSiteSignInNow', 'addShot', 'diagAdd',
    SRC + '\nreturn { maybePageActNow, pgClauses, pgStepOf, pgTarget, PG };'
  );
  const api = factory(
    win, S, o.lastSite || '', (t) => said.push(t), () => null, () => {}, () => {},
    (job) => { reply = job; }, () => 'id' + Math.random(), () => Date.now(), () => {},
    () => false, () => {}, async (b64) => { shots.push(b64); return 'shotid'; }, () => {}
  );
  return { api, sent, said, win, shots, get reply() { return reply; }, get shot() { return shot; } };
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const cases = [];
function check(name, pass, extra) { cases.push([name, pass, extra]); }

// 1. His own words: "دوس علي بداء" on the page he is already on.
{
  const h = harness({ lastSite: 'me-portal.qureo.education' });
  const took = h.api.maybePageActNow('دوس علي بداء');
  await wait(30);
  const cmds = h.sent.map((c) => c[0]);
  check('"دوس علي بداء" opens the page it is on and clicks the name', took && cmds.join(',') === 'open,click' && h.sent[1][1] === 'بداء', JSON.stringify(h.sent));
  check('the app answers the action itself, in one short line', h.said.length === 1 && /دوست على/.test(h.said[0]), JSON.stringify(h.said));
  check('and the model is not asked about it', h.reply === null, JSON.stringify(h.reply));
}

// 2. Four steps in one instruction, ending in a picture.
{
  const h = harness();
  const took = h.api.maybePageActNow('افتح me-portal.qureo.education/login ودوس على Go to Learning Login وابعت صورة');
  await wait(60);
  const cmds = h.sent.map((c) => c[0]);
  check('open, click and a picture run in order', took && cmds.join(',') === 'open,click,shot', JSON.stringify(h.sent));
  check('the picture goes into the chat', h.shots.length === 1 && h.shots[0] === 'BASE64JPEG', JSON.stringify(h.shots));
}

// 3. Typing into a named field, then submitting.
{
  const h = harness({ lastSite: 'me-portal.qureo.education' });
  const took = h.api.maybePageActNow('اكتب في خانة الايميل test@x.com واضغط تسجيل الدخول');
  await wait(40);
  const cmds = h.sent.map((c) => c[0]);
  const typed = h.sent.find((c) => c[0] === 'type');
  check('type then click, on the field he named', took && cmds.join(',') === 'open,type,click', JSON.stringify(h.sent));
  check('the typed value is what he wrote', !!typed && /test@x\.com/.test(typed[1]) && /ايميل/.test(typed[1]), typed && typed[1]);
}

// 4. A name that is not on the page: one sentence, not silence.
{
  const h = harness({ lastSite: 'me-portal.qureo.education' });
  h.api.maybePageActNow('دوس على الزرار اللي مش موجود');
  await wait(30);
  check('a missing element is one short sentence', h.said.length === 1 && /مفيش حاجة/.test(h.said[0]), JSON.stringify(h.said));
  check('nothing is invented when the element is missing', h.reply === null, JSON.stringify(h.reply));
  check('the failed turn is remembered so the model cannot answer it', !!h.api.PG.dead && h.api.PG.dead.text === 'دوس على الزرار اللي مش موجود', JSON.stringify(h.api.PG.dead));
}

// 5. An action with no page open asks which site, instead of guessing.
{
  const h = harness();
  h.api.maybePageActNow('دوس على ابدأ');
  await wait(20);
  check('no open page asks which site', h.said.length === 1 && /أي موقع/.test(h.said[0]), JSON.stringify(h.said));
  check('and sends no command', h.sent.length === 0, JSON.stringify(h.sent));
}

// 5b. "Find this on the page" is a step, so it needs no model round trip.
{
  const h = harness({ lastSite: 'me-portal.qureo.education' });
  const took = h.api.maybePageActNow('دور على الكورسات');
  await wait(30);
  check('find is a fast-path step', took && h.sent.some((c) => c[0] === 'find' && c[1] === 'الكورسات'), JSON.stringify(h.sent));
}

// 6. A plain picture request is not an action: the older path keeps it.
{
  const h = harness({ lastSite: 'me-portal.qureo.education' });
  const took = h.api.maybePageActNow('ابعت صورة من الموقع');
  check('a plain picture request is left to the picture path', took === false && h.sent.length === 0, JSON.stringify(h.sent));
}

let failed = 0;
for (const [name, pass, extra] of cases) {
  console.log((pass ? 'PASS ' : 'FAIL ') + name + (pass ? '' : ' -> ' + extra));
  if (!pass) failed++;
}
process.exit(failed ? 1 : 0);
