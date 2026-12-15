// The one-time cleanup of the old page-context records: exactly those, once, and nothing else.
//
// The real part38 block is read out of app/app.js, so this fails if the shipped code changes.
import fs from 'node:fs';

const APP = fs.readFileSync(new URL('../app/app.js', import.meta.url), 'utf8');
const mark = APP.indexOf('/* ---------- part38');
if (mark < 0) throw new Error('part38 missing');
const end = APP.indexOf('/* ---------- part39');
const SRC = APP.slice(mark, end > mark ? end : undefined);

const CTX = 'دي صورة الصفحة me-portal.qureo.education (https://me-portal.qureo.education/login). ونص الصفحة اللي اتقري منها: «QUREO for». بص على الصورة وقول لي إيه اللي فيها.';

function harness(opts) {
  const o = opts || {};
  const log = { deleted: [], said: [], diag: [], metaWrites: [] };
  const docs = [
    { id: 'a', role: 'user', hidden: true, text: CTX, ts: 1 },
    { id: 'b', role: 'user', hidden: true, text: CTX, ts: 2 },
    { id: 'c', role: 'user', hidden: true, text: 'دي صورة الصفحة github.com (https://github.com). والنص اللي اتقري منها فاضي.', ts: 3 },
    { id: 'd', role: 'user', text: 'دوس على ابدأ', ts: 4 },
    { id: 'e', role: 'ai', text: 'الملف الشخصي فيه 3 مستودعات.', ts: 5 },
    { id: 'f', role: 'user', hidden: true, text: 'حاجة تانية خالص', ts: 6 }
  ];
  const S = { db: {}, uid: 'u1', msgs: docs.map((d) => ({ id: d.id, role: d.role, text: d.text, hidden: d.hidden })), meta: o.meta || {} };
  const factory = new Function(
    'S', 'msgsCol', 'getDocs', 'deleteDoc', 'doc', 'msgPath', 'setDoc', 'render', 'diagAdd', 'sysSay', 'CTX_SRC',
    SRC.replace(/const CTX_CLEAN = 1;/, 'const CTX_CLEAN = 1;') + '\nreturn { cleanHiddenContextOnce };'
  );
  const api = factory(
    S,
    () => ({}),
    async () => { if (o.failRead) throw new Error('permission'); return { forEach: (fn) => docs.forEach((d) => fn({ id: d.id, data: () => d })) }; },
    async (ref) => { log.deleted.push(ref); },
    (...parts) => parts[parts.length - 1],
    () => ['users', 'u1', 'chats', 'app'],
    async (ref, patch) => { log.metaWrites.push(patch); },
    () => {},
    (k, h, d) => log.diag.push([k, h, d]),
    (t) => log.said.push(t),
    null
  );
  return { api, S, log };
}

const cases = [];
const check = (n, p, x) => cases.push([n, p, x]);

// 1. The first run removes the page-context records and only them.
{
  const h = harness();
  await h.api.cleanHiddenContextOnce();
  check('only the page-context records are deleted', h.log.deleted.join(',') === 'a,b,c', JSON.stringify(h.log.deleted));
  check('the count is reported in one short line', h.log.said.length === 1 && /شلت 3 /.test(h.log.said[0]), JSON.stringify(h.log.said));
  check('the pass is marked done on the account', h.S.meta.ctxClean === 1 && h.log.metaWrites.length === 1, JSON.stringify(h.log.metaWrites));
  check('they leave the screen too', h.S.msgs.map((m) => m.id).join(',') === 'd,e,f', JSON.stringify(h.S.msgs.map((m) => m.id)));
  check('the log records what happened', h.log.diag.length === 1 && /3 من 3/.test(h.log.diag[0][2]), JSON.stringify(h.log.diag));
}

// 2. It never runs twice on the same account.
{
  const h = harness({ meta: { ctxClean: 1 } });
  await h.api.cleanHiddenContextOnce();
  check('a second open does nothing', h.log.deleted.length === 0 && h.log.said.length === 0, JSON.stringify(h.log));
}

// 3. A failed read changes nothing, so the next open tries again.
{
  const h = harness({ failRead: true });
  await h.api.cleanHiddenContextOnce();
  check('a failed read deletes nothing', h.log.deleted.length === 0, JSON.stringify(h.log.deleted));
  check('and does not mark the pass done', h.S.meta.ctxClean === undefined && h.log.metaWrites.length === 0, JSON.stringify(h.log.metaWrites));
}

let failed = 0;
for (const [n, p, x] of cases) { console.log((p ? 'PASS ' : 'FAIL ') + n + (p ? '' : ' -> ' + x)); if (!p) failed++; }
process.exit(failed ? 1 : 0);
