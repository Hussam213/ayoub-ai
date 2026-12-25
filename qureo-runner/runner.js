// Qureo runner — runs on a GitHub-hosted runner and drives a real browser.
// This version reads one account's state and reports it back to the Worker.
// The chapter walk and the review engine come next, in the same shape as the cloud-browser run.
import { chromium } from 'playwright';

const WORKER = process.env.WORKER_URL;
const RUN_KEY = process.env.RUN_KEY;
const ACCOUNT = process.env.ACCOUNT;
const JOB = process.env.JOB_ID;

const t0 = Date.now();
const mark = (k, extra = {}) => console.log(JSON.stringify({ k, ms: Date.now() - t0, ...extra }));

async function post(path, body) {
  const r = await fetch(`${WORKER}${path}?key=${encodeURIComponent(RUN_KEY)}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return r.text();
}

async function creds() {
  const r = await fetch(`${WORKER}/creds?key=${encodeURIComponent(RUN_KEY)}&account=${ACCOUNT}`);
  if (!r.ok) return null;
  return r.json();
}

const browser = await chromium.launch({ headless: true });
mark('launch');
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, locale: 'ar-EG' });
const page = await ctx.newPage();

const c = await creds();
if (!c || !c.password) {
  await post('/progress', { id: JOB, status: 'failed', line: `لا توجد كلمة مرور للحساب ${ACCOUNT}.` });
  await browser.close();
  process.exit(0);
}

await page.goto('https://me-portal.qureo.education/login', { waitUntil: 'domcontentloaded', timeout: 60000 });
mark('goto');

let formOk = false;
try {
  await page.getByRole('button', { name: /Learning Login/i }).click({ timeout: 30000 });
  await page.waitForSelector('#student_id', { timeout: 30000 });
  formOk = true;
} catch (e) {
  mark('no-form', { err: String(e).slice(0, 140) });
}
mark('form', { formOk });

if (formOk) {
  await page.fill('#student_id', ACCOUNT);
  await page.fill('#password', c.password);
  await page.getByRole('button', { name: /^Login$/ }).click();
  await page.waitForURL(/me-tp\.qureo\.education/, { timeout: 45000 }).catch(() => {});
  mark('login', { url: page.url().slice(0, 60) });
}

if (/me-tp\.qureo\.education/.test(page.url())) {
  const state = await page.evaluate(() => {
    const g = (u) => {
      const x = new XMLHttpRequest();
      x.open('GET', u, false);
      x.send();
      return x.status === 200 ? x.responseText : null;
    };
    const rows = JSON.parse(g('/api/study/students/sections/5/chapters') || '[]');
    const done = rows.filter((r) => r.completed_at).length;
    const dia = rows.reduce((a, r) => a + (r.diamond || 0), 0);
    const next = rows.filter((r) => !r.completed_at).sort((a, b) => a.chapter_id - b.chapter_id)[0];
    let name = null;
    if (next) {
      const m = JSON.parse(g('/api/study/chapters/' + next.chapter_id) || '{}');
      name = m.chapter && m.chapter.name;
    }
    return { done, total: rows.length, dia, next: next ? next.chapter_id - 90000 : null, name };
  });
  mark('state', state);
  await post('/progress', {
    id: JOB,
    status: 'reading',
    chapter: state.next,
    chapters_done: state.done,
    diamonds: state.dia,
    line: state.next
      ? `الحساب ${ACCOUNT}: اكتمل ${state.done} من ${state.total} فصلاً، و${state.dia} من 210 ماسة. الفصل التالي: ${state.next} — ${state.name || ''}`
      : `هذا الحساب مكتمل بالفعل: ${state.total} فصلاً و${state.dia} ماسات.`,
  });
} else {
  await post('/progress', { id: JOB, status: 'failed', line: `تعذّر الدخول إلى الحساب ${ACCOUNT}.` });
}

await browser.close();
mark('done');
