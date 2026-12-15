// A real page, the shipped click and type scripts, and his own words.
import { JSDOM } from 'jsdom';
import { javaScript } from './extract.mjs';

const HTML = `<!doctype html><html><body>
<h1>QUREO for</h1><p>Where would you like to go?</p>
<a id="learn" href="#learn">Go to Learning Login</a>
<a id="sprix" href="#sprix">Go to Sprix Portal</a>
<button id="start">ابدأ</button>
<form id="f"><label for="em">البريد الإلكتروني</label><input id="em" type="email" name="email">
<label for="pw">كلمة المرور</label><input id="pw" type="password" name="pass">
<button type="submit" id="go">تسجيل الدخول</button></form>
<select id="lang"><option value="a">اختر</option><option value="ar">العربية</option></select>
<input id="when" type="date">
<div id="out">—</div>
<script>
window.clicked = [];
document.querySelectorAll('a,button').forEach(function (e) {
  e.addEventListener('click', function () { window.clicked.push(e.id); document.getElementById('out').textContent = 'clicked:' + e.id; });
});
document.getElementById('f').addEventListener('submit', function (ev) { ev.preventDefault(); window.clicked.push('submit'); });
</script></body></html>`;

function page() {
  const dom = new JSDOM(HTML, { runScripts: 'dangerously', pretendToBeVisual: true });
  const w = dom.window;
  // jsdom has no layout: give every element a box so the "is it visible" test means what it means.
  w.Element.prototype.getBoundingClientRect = function () { return { width: 120, height: 24, left: 10, top: 10, right: 130, bottom: 34 }; };
  w.getComputedStyle = () => ({ display: 'block', visibility: 'visible', opacity: '1' });
  // jsdom has no innerText (a real WebView does); textContent is what it would return.
  Object.defineProperty(w.Element.prototype, 'innerText', { get() { return this.textContent; }, configurable: true });
  return w;
}

const CLICK = javaScript('eval("(function(want)', { arg: '__TARGET__' });
const TYPE = javaScript('eval("(function(field,val)', { field: '__FIELD__', value: '__VALUE__' });
const results = [];
const check = (n, p, x) => results.push([n, p, x]);

function click(w, target) {
  const js = CLICK.replace('__TARGET__', JSON.stringify(target));
  return w.eval(js);
}

// 1. His own spelling: "بداء" for the "ابدأ" button.
{
  const w = page();
  const r = click(w, 'بداء');
  check('"بداء" finds the "ابدأ" button', r.startsWith('ok') && w.clicked.join(',') === 'start', r + ' clicked=' + w.clicked);
}
// 2. The chooser he landed on, by its own label.
{
  const w = page();
  const r = click(w, 'Go to Learning Login');
  check('a link is found by its visible text', r.startsWith('ok') && w.clicked.join(',') === 'learn', r + ' clicked=' + w.clicked);
}
// 3. A name that is not there says so instead of clicking the wrong thing.
{
  const w = page();
  const r = click(w, 'الزرار اللي مش موجود');
  check('an unknown name matches nothing', r === 'none' && w.clicked.length === 0, r + ' clicked=' + w.clicked);
}
// 4. Typing into the field he named.
{
  const w = page();
  const js = TYPE.replace('__FIELD__', JSON.stringify('الايميل')).replace('__VALUE__', JSON.stringify('hussam@example.com'));
  const r = w.eval(js);
  const val = w.document.getElementById('em').value;
  check('typing goes into the named field', r === 'ok' && val === 'hussam@example.com', r + ' value=' + val);
}
// 5. And submitting lands on the form's own submit.
{
  const w = page();
  w.eval(TYPE.replace('__FIELD__', JSON.stringify('كلمة المرور')).replace('__VALUE__', JSON.stringify('secret')));
  const r = click(w, 'تسجيل الدخول');
  check('the login button is clicked by name', r.startsWith('ok') && w.clicked.indexOf('go') >= 0, r + ' clicked=' + w.clicked);
  check('the password reached its field', w.document.getElementById('pw').value === 'secret', w.document.getElementById('pw').value);
}

// 6. A dropdown is chosen by its option text, and a date field takes the date.
{
  const w = page();
  const r1 = w.eval(TYPE.replace('__FIELD__', JSON.stringify('اللغة')).replace('__VALUE__', JSON.stringify('العربية')));
  check('a dropdown is set by its option text', r1 === 'ok' && w.document.getElementById('lang').value === 'ar', r1 + ' value=' + w.document.getElementById('lang').value);
  const r2 = w.eval(TYPE.replace('__FIELD__', JSON.stringify('التاريخ')).replace('__VALUE__', JSON.stringify('2026-12-15')));
  check('a date field takes the date as it is', r2 === 'ok' && w.document.getElementById('when').value === '2026-12-15', r2 + ' value=' + w.document.getElementById('when').value);
}

let failed = 0;
for (const [n, p, x] of results) { console.log((p ? 'PASS ' : 'FAIL ') + n + (p ? '' : ' -> ' + x)); if (!p) failed++; }
process.exit(failed ? 1 : 0);
