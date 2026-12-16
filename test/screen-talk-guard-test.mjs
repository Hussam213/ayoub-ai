// The old sentence about his screen must never reach the bubble. This runs the real guard from the
// shipped app.js: whatever the model says, a line that talks about his screen is replaced with the
// truth about the page the app holds, or with an offer to open one.
import fs from 'node:fs';

const APP = fs.readFileSync(new URL('../app/app.js', import.meta.url), 'utf8');
const a = APP.indexOf('const SCREEN_TALK');
const b = APP.indexOf('const BLOCKED_NATIVE');
const src = APP.slice(a, b) + '\nreturn { guardScreenTalk, screenTalkLine, setHeld: (p) => { heldPage = p; }, setPG: (p) => { PG = p; } };';
globalThis.PG = { url: '', title: '', text: '' };
const api = new Function('PG', src)(globalThis.PG);

const cases = [];
const check = (n, ok, extra) => cases.push([n, ok, extra]);

const bad = 'مش شايف شاشتك، وده بيتم من شريط التحكم في الموبايل عندك.';
api.setHeld({ url: 'https://almasryalyoum.com', title: 'المصري اليوم', text: 'عنوان الخبر' });
const one = api.guardScreenTalk(bad);
check('the old sentence is replaced', !/مش شايف|شاشتك|شريط التحكم/.test(one), one);
check('and the replacement names the page it holds', /almasryalyoum\.com|المصري اليوم/.test(one), one);

api.setHeld(null);
api.setPG({ url: '', title: '', text: '' });
const two = api.guardScreenTalk(bad);
check('with no page it says there is no page open', /مفيش صفحة مفتوحة/.test(two), two);
check('and never mentions his screen', !/مش شايف|شاشتك|شريط التحكم/.test(two), two);

api.setHeld({ url: 'https://example.org', title: 'Example Domain', text: 'x' });
const mixed = 'أهلاً بيك.\n' + bad + '\nتحب أفتح حاجة تانية؟';
const three = api.guardScreenTalk(mixed);
check('a clean line survives', /أهلاً بيك/.test(three) && /تحب أفتح/.test(three), three);
check('and the bad line does not', !/مش شايف|شاشتك|شريط التحكم/.test(three), three);

const fine = 'الصفحة اللي ماسكها «Example Domain» وفيها لينك Learn more.';
check('an honest answer is left untouched', api.guardScreenTalk(fine) === fine);

let fail = 0;
for (const [n, ok, extra] of cases) {
  if (ok) console.log('PASS', n);
  else { fail++; console.log('FAIL', n, extra || ''); }
}
console.log(fail ? `\n${fail} failed` : `\nall ${cases.length} guard cases passed`);
process.exit(fail ? 1 : 0);
