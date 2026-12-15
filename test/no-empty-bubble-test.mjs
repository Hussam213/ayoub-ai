// No empty bubble, ever.
//
// The sequence from his own screenshot: the cleanup line, a real picture, the answer, and then an
// empty white box. These are the shipped functions (visibleMsgs, shotHasContent, addShot,
// hydrateMedia) read out of app/app.js, driven with that history.
import fs from 'node:fs';

const APP = fs.readFileSync(new URL('../app/app.js', import.meta.url), 'utf8');

function grabFn(name) {
  const at = APP.indexOf('async function ' + name + '(') >= 0
    ? APP.indexOf('async function ' + name + '(')
    : APP.indexOf('function ' + name + '(');
  if (at < 0) throw new Error('missing ' + name);
  let i = APP.indexOf('{', at), depth = 0;
  for (; i < APP.length; i++) {
    if (APP[i] === '{') depth++;
    else if (APP[i] === '}') { depth--; if (!depth) return APP.slice(at, i + 1); }
  }
  throw new Error('unbalanced ' + name);
}

const SRC = ['visibleMsgs', 'shotHasContent', 'addShot', 'hydrateMedia'].map(grabFn).join('\n');

// A real JPEG header, long enough to be a picture, and a flat one that is not.
const JPEG = '\xff\xd8\xff\xe0' + 'A'.repeat(3000);
const jpegB64 = Buffer.from(JPEG, 'binary').toString('base64');

function makeEnv(opts) {
  const o = opts || {};
  const log = { pushed: [], renders: 0, puts: [], sets: [] };
  const S = {
    msgs: o.msgs || [], thread: null, db: {}, meta: {},
    states: {}, uid: 'u1'
  };
  const blobs = o.blobs || {};
  const factory = new Function(
    'S', 'idb', 'render', 'setDoc', 'doc', 'msgPath', 'nid', 'now', 'URL',
    SRC + '\nreturn { visibleMsgs, addShot, hydrateMedia, shotHasContent };'
  );
  const api = factory(
    S,
    { get: async (id) => blobs[id] || null, put: async (id, b) => { log.puts.push(id); blobs[id] = b; } },
    () => { log.renders++; },
    async (ref, rec) => { log.sets.push(rec.id || 'x'); },
    (...p) => p,
    () => ['users', 'u1', 'chats', 'app', 'messages'],
    () => 'newid' + Math.random().toString(36).slice(2, 7),
    () => Date.now(),
    { createObjectURL: () => 'blob:fake' }
  );
  return { api, S, log, blobs };
}

// A tiny stand-in for the two DOM calls hydrateMedia makes.
function fakeImg(id, src) {
  const el = {
    tagName: 'IMG', dataset: { mid: id },
    getAttribute: (k) => (k === 'src' ? src : null),
    src: '',
    closest: () => el.row,
    row: { removed: false, remove() { this.removed = true; } }
  };
  return el;
}

const cases = [];
const check = (n, p, x) => cases.push([n, p, x]);

// 1. The history from the screenshot: one of these is the empty box.
{
  const msgs = [
    { id: 'sys1', role: 'sys', text: 'شلت 9 رسالة قديمة كانت متسجلة باسمك من غير ما تكتبها.', ts: 1 },
    { id: 'img1', role: 'ai', text: '', media: { kind: 'image', thumb: 'data:image/jpeg;base64,AAA' }, ts: 2 },
    { id: 'ai1', role: 'ai', text: 'فتحت اللينك وأهي صورة الصفحة. الصفحة بتعرض خيارين.', ts: 3 },
    { id: 'ai2', role: 'ai', text: '', ts: 4 },
    { id: 'ai3', role: 'ai', text: '   ', ts: 5 }
  ];
  const env = makeEnv({ msgs });
  const shown = env.api.visibleMsgs().map((m) => m.id);
  check('the empty answer bubbles are not messages', shown.join(',') === 'sys1,img1,ai1', JSON.stringify(shown));
  check('a picture with bytes is still a message', shown.indexOf('img1') >= 0, JSON.stringify(shown));
}

// 2. addShot refuses anything that is not a picture, so no bubble is created for it.
{
  const env = makeEnv();
  const a = await env.api.addShot('');
  const b = await env.api.addShot('BASE64');
  const c = await env.api.addShot(Buffer.from('not an image at all'.repeat(200), 'binary').toString('base64'));
  check('an empty capture creates no message', a === '' && env.S.msgs.length === 0, JSON.stringify([a, b, c, env.S.msgs.length]));
  check('a stub creates no message', b === '' && env.S.msgs.length === 0, JSON.stringify(env.S.msgs.length));
  check('bytes that are not an image create no message', c === '' && env.S.msgs.length === 0, JSON.stringify(env.S.msgs.length));
}

// 3. A real picture is still posted, with its own bytes stored.
{
  const env = makeEnv();
  const id = await env.api.addShot(jpegB64);
  check('a real picture is posted', !!id && env.S.msgs.length === 1 && env.S.msgs[0].media.kind === 'image', JSON.stringify(env.S.msgs.length));
  check('its bytes are stored under its id', env.log.puts[0] === id, JSON.stringify(env.log.puts));
}

// 4. An image bubble with no source behind it is removed, not left as an empty frame.
{
  const env = makeEnv();
  const noBytes = fakeImg('gone', '');
  const withBytes = fakeImg('kept', 'data:image/jpeg;base64,AAA');
  const root = { querySelectorAll: () => [noBytes, withBytes] };
  env.blobs.kept = { size: 10 };
  await env.api.hydrateMedia(root);
  check('a picture with no bytes leaves no frame', noBytes.row.removed === true, JSON.stringify(noBytes.row));
  check('a picture with bytes gets its source', withBytes.src === 'blob:fake' && withBytes.row.removed === false, withBytes.src);
}

let failed = 0;
for (const [n, p, x] of cases) { console.log((p ? 'PASS ' : 'FAIL ') + n + (p ? '' : ' -> ' + x)); if (!p) failed++; }
process.exit(failed ? 1 : 0);
