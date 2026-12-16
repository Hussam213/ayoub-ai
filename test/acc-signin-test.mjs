// Accessibility is out of the product. This test proves it from the shipped app.js itself: the
// words, the entry points and the device bridge are all gone, and nothing can start the overlay or
// read the screen. It used to prove the accessibility sign-in; that flow no longer exists.
import fs from 'node:fs';

const APP = fs.readFileSync(new URL('../app/app.js', import.meta.url), 'utf8');
const cases = [];
const check = (n, ok, extra) => cases.push([n, ok, extra]);

for (const gone of ['خدمة الوصول', 'إمكانية الوصول', 'مش شايف شاشتك', 'aReady', 'accSignIn', 'accPrompt']) {
  check('app.js no longer contains «' + gone + '»', APP.indexOf(gone) < 0);
}
for (const cmd of ['aready', 'atree', 'atap', 'atype', 'anotify', 'ainfo', 'aset']) {
  check('nothing sends the ' + cmd + ' command', APP.indexOf('pageCmd("' + cmd + '"') < 0);
}

// The one guard every device call passes: with a fake bridge, nothing gets through.
const sent = [];
globalThis.window = globalThis;
globalThis.window.Native = {
  pageCmd: () => sent.push('pageCmd'),
  startOverlay: () => sent.push('startOverlay'),
  stopOverlay: () => sent.push('stopOverlay'),
  seeScreen: () => sent.push('seeScreen'),
};
const guard = APP.slice(APP.indexOf('const BLOCKED_NATIVE'), APP.indexOf('blockDevicePageCmds();') + 22);
new Function(guard)();
for (const k of ['pageCmd', 'startOverlay', 'stopOverlay', 'seeScreen']) {
  globalThis.window.Native[k]('x');
}
check('the device bridge refuses every screen, tap and overlay call', sent.length === 0, JSON.stringify(sent));

// The overlay and screen-capture entry points say the truth and start nothing.
check('no control bar to offer', APP.indexOf('function overlayToggle() { vmSay("شريط التحكم اتشال."); }') >= 0);

let fail = 0;
for (const [n, ok, extra] of cases) {
  if (ok) console.log('PASS', n);
  else { fail++; console.log('FAIL', n, extra || ''); }
}
console.log(fail ? `\n${fail} failed` : `\nall ${cases.length} accessibility-removal cases passed`);
process.exit(fail ? 1 : 0);
