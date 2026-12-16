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
    else if (APP[i] === '}') { depth--; if (!depth) { i++; break; } }
  }
  return APP.slice(at, i);
}

const cases = [];
const check = (n, ok, extra) => cases.push([n, ok, extra]);

// Accessibility is out of the product: the primitives never reach the device, and the bridge that
// would drive it refuses every command. This test now proves the removal, not the old sign-in.
const sent = [];
globalThis.window = globalThis;
globalThis.PG = { on: false, dead: null, text: '', url: '', els: '' };
globalThis.window.Native = { pageCmd: (cmd, arg) => { sent.push(cmd); } };

const blockSrc = APP.slice(APP.indexOf('function blockDevicePageCmds()'), APP.indexOf('blockDevicePageCmds();') + 22);
new Function(blockSrc)();
globalThis.window.Native.pageCmd('atree', '');
globalThis.window.Native.pageCmd('aready', '');
check('every device page command is refused', sent.length === 0, JSON.stringify(sent));

const aReady = new Function(grabFn('aReady') + '; return aReady;')();
const aTree = new Function(grabFn('aTree') + '; return aTree;')();
const aTap = new Function(grabFn('aTap') + '; return aTap;')();
const aType = new Function(grabFn('aType') + '; return aType;')();

check('aReady never says the service is on', (await aReady()) === false);
check('aTree never reads a screen', (await aTree()) === '');
check('aTap never taps his phone', (await aTap(1)) === false);
check('aType never types on his phone', (await aType(1, 'x')) === false);
check('and none of them sent a command', sent.length === 0, JSON.stringify(sent));

// No startup prompt, no notification, no button: the words themselves are gone from the app.
check('the startup accessibility prompt is gone', APP.indexOf('accPrompt') < 0);
for (const cmd of ['anotify', 'ainfo', 'aset', 'aready', 'atree', 'atap', 'atype']) {
  check('nothing sends the ' + cmd + ' command', APP.indexOf('pageCmd("' + cmd + '"') < 0);
}

let fail = 0;
for (const [n, ok, extra] of cases) {
  if (ok) console.log('PASS', n);
  else { fail++; console.log('FAIL', n, extra || ''); }
}
console.log(fail ? `\n${fail} failed` : `\nall ${cases.length} accessibility-removal cases passed`);
process.exit(fail ? 1 : 0);
