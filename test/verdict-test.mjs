// The sign-in verdict: signed in, not signed in, or honestly unknown — never a hedge.
//
// The real part39 block is read out of app/app.js and driven with a fake hidden browser, so this
// fails if the shipped code changes. routeVerdict is read from the same file, since the verdict
// depends on it.
import fs from 'node:fs';

const APP = fs.readFileSync(new URL('../app/app.js', import.meta.url), 'utf8');

function grabFn(name) {
  const at = APP.indexOf('function ' + name + '(');
  if (at < 0) throw new Error('missing ' + name);
  let i = APP.indexOf('{', at), depth = 0;
  for (; i < APP.length; i++) {
    if (APP[i] === '{') depth++;
    else if (APP[i] === '}') { depth--; if (!depth) return APP.slice(at, i + 1); }
  }
  throw new Error('unbalanced ' + name);
}
function grabConst(name) {
  const m = new RegExp('const ' + name + ' = \\[[\\s\\S]*?\\];').exec(APP);
  if (!m) throw new Error('missing const ' + name);
  return m[0];
}

const mark = APP.indexOf('/* ---------- part39');
if (mark < 0) throw new Error('part39 missing');
const end39 = APP.indexOf('/* ---------- part40');
const SRC = [grabConst('LOGIN_TOKENS'), grabConst('AUTH_TOKENS'), grabFn('routeVerdict'), grabFn('factParts'), grabFn('evidence'), APP.slice(mark, end39 > mark ? end39 : undefined)].join('\n');

function harness(opts) {
  const o = opts || {};
  const said = [];
  const cmds = [];
  const win = {
    Native: { pageCmd(cmd, arg) { cmds.push([cmd, arg]); } },
    onSiteFact: function () { said.push('SUBMIT-LINE'); },   // the old handler, must not be reached
    onPageResult: function () { said.push('OLD-PAGE-RESULT'); }
  };
  const factory = new Function(
    'window', 'sysSay', 'diagAdd', 'siteFactRemember', 'PG', 'routeVerdict', 'now',
    SRC.replace(/function verdictOf/, 'function verdictOf') + '\nreturn { onSiteFact: window.onSiteFact, onPageResult: window.onPageResult, verdictOf, verdictLine };'
  );
  const api = factory(
    win, (t) => said.push(t), () => {}, () => {}, { on: false },
    new Function(grabConst('LOGIN_TOKENS') + grabConst('AUTH_TOKENS') + grabFn('routeVerdict') + ' return routeVerdict;')(),
    () => Date.now()
  );
  return { api, win, said, cmds };
}

const cases = [];
const check = (n, p, x) => cases.push([n, p, x]);

// 1. The page still asks for a password: not signed in.
{
  const h = harness();
  h.api.onSiteFact({ kind: 'submitted', detail: 'me-portal.qureo.education|pw=1;len=800;url=https://me-portal.qureo.education/login' });
  check('a submit says nothing yet', h.said.length === 0, JSON.stringify(h.said));
  await new Promise((r) => setTimeout(r, 2700));   // the sign-in path gets its chance first
  check('then a page check starts', h.cmds.length === 1 && h.cmds[0][0] === 'open', JSON.stringify(h.cmds));
  h.api.onPageResult('open', true, '', 'https://me-portal.qureo.education/login', 'QUREO', 'x'.repeat(300), 'field: email\npassword: كلمة المرور', '');
  check('a password field still there means not signed in', h.said.length === 1 && h.said[0] === 'الدخول على me-portal.qureo.education مانجحش.', JSON.stringify(h.said));
}

// 2. A real page on an authenticated route, no password field: signed in.
{
  const h = harness();
  h.api.onSiteFact({ kind: 'submitted', detail: 'portal.example.com|url=https://portal.example.com/dashboard' });
  await new Promise((r) => setTimeout(r, 2700));
  h.api.onPageResult('open', true, '', 'https://portal.example.com/dashboard', 'Dashboard', 'y'.repeat(900), 'link: Courses\nbutton: Sign out', '');
  check('a dashboard with content and no password field means signed in', h.said.length === 1 && /شغال\.$/.test(h.said[0]), JSON.stringify(h.said));
}

// 2b. A password field on a page that is not a login route is not a failure (change-password).
{
  const h = harness();
  h.api.onSiteFact({ kind: 'submitted', detail: 'portal.example.com|url=https://portal.example.com/settings/security' });
  await new Promise((r) => setTimeout(r, 2700));
  h.api.onPageResult('open', true, '', 'https://portal.example.com/settings/security', 'Security', 'z'.repeat(900), 'password: Current password\nbutton: Save', '');
  check('a password field on a settings page is not "failed"', h.said.length === 1 && /مش عارف/.test(h.said[0]), JSON.stringify(h.said));
}

// 2c. The sign-in path reports its own verdict while our check is loading: it wins.
{
  const h = harness();
  h.api.onSiteFact({ kind: 'submitted', detail: 'portal.example.com|url=https://portal.example.com/login' });
  h.api.onSiteFact({ kind: 'signedin', detail: 'portal.example.com|url=https://portal.example.com/dashboard' });
  h.api.onPageResult('open', true, '', 'https://portal.example.com/login', 'Login', 'x'.repeat(300), 'password: pass', '');
  check('the sign-in path verdict wins over the fresh-load check', h.said.filter((t) => /الدخول على/.test(t)).length === 0, JSON.stringify(h.said));
}

// 3. Nothing conclusive: say so, do not guess.
{
  const h = harness();
  h.api.onSiteFact({ kind: 'submitted', detail: 'example.com|url=https://example.com/' });
  await new Promise((r) => setTimeout(r, 2700));
  h.api.onPageResult('open', true, '', 'https://example.com/', 'Example', 'short', 'link: More', '');
  check('no evidence means an honest unknown', h.said.length === 1 && /مش عارف الدخول على example\.com نجح ولا لأ\./.test(h.said[0]), JSON.stringify(h.said));
}

// 4. The page never answered: still a verdict, and still no hedge.
{
  const h = harness();
  h.api.onSiteFact({ kind: 'submitted', detail: 'example.com|url=https://example.com/' });
  await new Promise((r) => setTimeout(r, 2700));
  h.api.onPageResult('open', false, 'الصفحة مفتحتش', '', '', '', '', '');
  check('a failed check is an honest unknown', h.said.length === 1 && /مش عارف/.test(h.said[0]), JSON.stringify(h.said));
}

// 5. Every other fact still goes through untouched.
{
  const h = harness();
  h.api.onSiteFact({ kind: 'nocreds', detail: 'example.com' });
  check('other facts are not hijacked', h.said.join(',') === 'SUBMIT-LINE', JSON.stringify(h.said));
}

let failed = 0;
for (const [n, p, x] of cases) { console.log((p ? 'PASS ' : 'FAIL ') + n + (p ? '' : ' -> ' + x)); if (!p) failed++; }
process.exit(failed ? 1 : 0);
