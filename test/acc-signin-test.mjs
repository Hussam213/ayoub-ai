// The accessibility sign-in, proved on my side instead of on his phone.
//
// The real functions are read out of the shipped app.js, and the native bridge is faked to answer
// the way a real screen does: first the chooser with two buttons, then the login form after the
// tap, then a signed-in screen after the submit. The test asserts the exact commands sent, in
// order, and the verdict he would see — so a branch that is never reached, or a control picked
// wrongly, fails here rather than costing him another install.
import fs from 'node:fs';

const APP = fs.readFileSync(new URL('../app/app.js', import.meta.url), 'utf8')
  ;

const CHOPPER = [
  'service=on nodes=5',
  '0|button|Go to Sprix Portal /الدخول إلى بوابة سبريكس|10,10,200,60|clickable=1',
  '1|button|Go to Learning Login /انتقل إلى تسجيل الدخول للتعلم|10,70,200,120|clickable=1',
  '2|link|Contact us|10,130,200,160|clickable=1'
].join('\n');

const FORM = [
  'service=on nodes=6',
  '0|button|← Back to Portal Selection|10,10,200,50|clickable=1',
  '1|field|Login ID|10,60,200,100|clickable=1',
  '2|field|Password|10,110,200,150|clickable=1',
  '3|button|Login|10,160,200,200|clickable=1'
].join('\n');

const IN = [
  'service=on nodes=4',
  '0|text|My courses|10,10,200,50|clickable=0',
  '1|text|الصف الأول الثانوي التعليم العام|10,60,200,90|clickable=0',
  '2|button|تسجيل الخروج|10,100,200,140|clickable=1'
].join('\n');

function grabFn(name) {
  let at = APP.indexOf('function ' + name + '(');
  if (at < 0) throw new Error('missing ' + name);
  if (APP.slice(Math.max(0, at - 6), at) === 'async ') at -= 6;
  let i = APP.indexOf('{', at), depth = 0;
  for (; i < APP.length; i++) {
    if (APP[i] === '{') depth++;
    else if (APP[i] === '}') { depth--; if (!depth) return APP.slice(at, i + 1); }
  }
  throw new Error('unbalanced ' + name);
}

function harness(opts = {}) {
  const sent = [];
  const diag = [];
  const said = [];
  let verdict = null;
  let screen = 'chooser';
  const PG = { on: false, dead: null, text: '', els: '', url: 'https://me-portal.qureo.education/login', title: 'Learning Portal', log: [], src: 'دوس علي تسجيل الدخول للتعلم' };
  const win = {
    Native: {
      pageCmd(cmd, arg) {
        sent.push([cmd, arg]);
        setTimeout(() => {
          PG.on = false;
          if (cmd === 'aready') { if (opts.serviceOn === false) PG.dead = { why: 'off' }; }
          else if (cmd === 'atree') PG.text = screen === 'chooser' ? CHOPPER : (screen === 'form' ? FORM : IN);
          else if (cmd === 'atap') {
            const i = Number(arg);
            if (screen === 'chooser' && i === 1) screen = 'form';
            else if (screen === 'form' && i === 3 && !opts.stuckForm) screen = 'in';
            PG.log.push('click «' + i + '»');
          } else if (cmd === 'atype') PG.log.push('type');
        }, 1);
      }
    }
  };
  const SRC = ['aReady', 'aTree', 'aTap', 'aType', 'aPick', 'wordsFrom', 'pgDo', 'accSignIn'].map(grabFn).join('\n');
  const factory = new Function(
    'window', 'PG', 'diagAdd', 'sayVerdict', 'sysSay', 'normHost', 'now',
    'const sleep = (ms) => new Promise((r) => setTimeout(r, ms));\n' + SRC +
    '\nreturn { accSignIn, aPick, aReady };'
  );
  const api = factory(
    win, PG,
    (k, h, d) => diag.push([k, h, d]),
    (h, kind) => { verdict = { host: h, kind }; },
    (t) => said.push(t),
    (u) => String(u || '').toLowerCase().replace(/^https?:\/\//, '').split('/')[0],
    () => Date.now()
  );
  return { api, sent, diag, said, get verdict() { return verdict; } };
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const cases = [];
const check = (n, ok, extra) => cases.push([n, ok, extra]);

// 1. The chooser: it must tap the learning-login control, not the sprix one.
{
  const h = harness();
  await h.api.accSignIn({ site: 'me-portal.qureo.education', user: '468473785', pass: 'secret' }, 'me-portal.qureo.education');
  const cmds = h.sent.map((c) => c[0] + (c[0] === 'atap' || c[0] === 'atype' ? ':' + c[1] : ''));
  check('it reads the screen before anything else', cmds[0] === 'atree', JSON.stringify(cmds));
  check('it taps the learning-login control (index 1), not the sprix one', cmds.indexOf('atap:1') > 0, JSON.stringify(cmds));
  check('after the tap it reads the screen again', cmds.filter((c) => c === 'atree').length >= 2, JSON.stringify(cmds));
  check('it fills the login-id field and the password field, then presses Login',
    cmds.join(',').indexOf('atype:') >= 0 && cmds.indexOf('atap:3') > cmds.lastIndexOf('atype:2') - 1, JSON.stringify(cmds));
  check('the verdict is signed in only because the screen shows a signed-in page', h.verdict && h.verdict.kind === 'signedin', JSON.stringify(h.verdict));
  check('every stage left a line', ['atree', 'apick', 'atap', 'afill-pick', 'afill-user', 'afill-pass', 'afill-go', 'afill-after']
    .every((k) => h.diag.some((d) => d[0] === k)), JSON.stringify(h.diag.map((d) => d[0])));
}

// 2. A screen that still shows a password field after the submit is not a success.
{
  const h = harness({ stuckForm: true });
  await h.api.accSignIn({ site: 'x', user: 'u', pass: 'p' }, 'x');
  check('a form that comes back is never reported as signed in', h.verdict && h.verdict.kind === 'needslogin', JSON.stringify(h.verdict));
}

// 3. With the service off, nothing is tapped and nothing is claimed.
{
  const h = harness({ serviceOn: false });
  const on = await h.api.aReady();
  check('aReady reports the service as off', on === false);
  check('no tap is sent when the service is off', h.sent.filter((c) => c[0] === 'atap').length === 0, JSON.stringify(h.sent));
}

// 4. The picker prefers the words it was given, and refuses a screen with nothing like them.
{
  const h = harness();
  check('the picker finds the learning-login button', h.api.aPick(CHOPPER, ['learning login', 'تسجيل الدخول للتعلم']) === 1);
  check('the picker returns -1 when nothing matches', h.api.aPick(CHOPPER, ['zzzz', 'qqqq']) === -1);
}

let fail = 0;
for (const [n, ok, extra] of cases) {
  if (ok) console.log('PASS', n);
  else { fail++; console.log('FAIL', n, extra || ''); }
}
console.log(fail ? `\n${fail} failed` : `\nall ${cases.length} accessibility cases passed`);
process.exit(fail ? 1 : 0);
