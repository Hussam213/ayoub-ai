// The three repeat/invention fixes, straight from the shipped app.js:
// one fact line per fact, a queued message that already has an answer is never re-sent, and a feed
// URL is never presented as a source. Run with: node test/repeat-test.mjs
import fs from "fs";

const src = fs.readFileSync(new URL("../app/app.js", import.meta.url), "utf8");
const cut = (a, b) => {
  const i = src.indexOf(a);
  const j = src.indexOf(b, i);
  if (i < 0 || j < 0) throw new Error("cannot slice " + a);
  return src.slice(i, j);
};

let fails = 0;
const check = (name, ok, extra) => {
  console.log((ok ? "ok   " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra));
  if (!ok) fails++;
};

// ---------- 1) cleanSources ----------
{
  const code = cut("function cleanSources(text) {", "async function aiReply(job)");
  const cleanSources = new Function(code + "\nreturn cleanSources;")();
  const feed = "من أهم الأخبار:\n* خبر أول\n* خبر تاني\n\nالمصدر: https://news.google.com/rss/search?q=%D8%A7%D9%84%D8%A3%D8%AE%D8%A8%D8%A7%D8%B1&hl=ar&gl=EG&ceid=EG:ar";
  const out = cleanSources(feed);
  check("feed URL removed", out.indexOf("news.google.com") < 0, out);
  check("empty المصدر line removed", !/المصدر\s*:\s*$/m.test(out), out);
  check("the news itself survives", out.indexOf("خبر أول") > 0 && out.indexOf("خبر تاني") > 0, out);

  const blob = "المصدر: https://news.google.com/rss/articles/CBMixgNBVV95cUxNOW5jcE9fZWwxQ1RDYV9UV3dCV25yejBLSDNkVzZFME1SNExzR1ZqTmFSWmNw";
  check("the opaque google article blob goes too", cleanSources(blob).indexOf("CBMixgNB") < 0, cleanSources(blob));

  const good = "من الأخبار:\n* خبر — الموقع: bbc.com — https://www.bbc.com/arabic/articles/c4nnyv87gn4o";
  check("a real article link and its site stay", cleanSources(good) === good, cleanSources(good));
}

// ---------- 2) one fact line per fact ----------
{
  const env = {
    S: { msgs: [], thread: null },
    now: (() => { let t = 1765800000000; return () => (t += 1000); })(),
    nid: (() => { let i = 0; return () => "id" + (++i); })(),
    setDoc: () => Promise.resolve(),
    doc: () => ({}),
    msgPath: () => [],
    render: () => {},
  };
  const code = cut("let lastFact = {", "window.onSiteFact") ;
  const fn = new Function(...Object.keys(env), code + "\nreturn sysSay;");
  const sysSay = fn(...Object.keys(env).map((k) => env[k]));
  const line = "مفيش حساب محفوظ لـ me-portal.qureo.education على الموبايل، فمفيش حاجة أقدر أفتحها.";
  for (let i = 0; i < 6; i++) await sysSay(line);
  check("six identical facts become one line", env.S.msgs.length === 1, env.S.msgs.length + " lines");
  await sysSay("سطر تاني مختلف");
  check("a different fact still posts", env.S.msgs.length === 2, env.S.msgs.length + " lines");
}

// ---------- 3) a queued message with an answer is never re-sent ----------
{
  const log = { replied: 0 };
  const S = {
    busy: false, pending: [], msgs: [], states: {}, thread: null,
  };
  const env = {
    S,
    hasAnswer: (id) => S.msgs.some((m) => m.role === "ai" && m.for === id && String(m.text || "").trim()),
    navigator: { onLine: true },
    toast: () => {},
    render: () => {},
    savePending: () => {},
    saveStates: () => {},
    aiSay: () => {},
    aiReply: async () => { log.replied++; },
    hasAnswer2: null,
    setTimeout: (f) => f(),
    errAr: (e) => String(e),
  };
  delete env.hasAnswer2;
  const code = cut("async function drainPending() {", "function retryMsg");
  const fn = new Function(...Object.keys(env), code + "\nreturn drainPending;");
  const drainPending = fn(...Object.keys(env).map((k) => env[k]));

  // one message that already got its answer, replayed from a stale queue, and one that never did
  S.msgs.push({ id: "m1", role: "user", text: "افتح الموقع" });
  S.msgs.push({ id: "a1", role: "ai", for: "m1", text: "تم" });
  S.pending.push({ msgId: "m1", text: "افتح الموقع" });
  await drainPending();
  check("an already-answered message is dropped, not answered twice", log.replied === 0 && S.pending.length === 0, JSON.stringify({ replied: log.replied, left: S.pending.length }));

  S.msgs.push({ id: "m2", role: "user", text: "سؤال جديد" });
  S.pending.push({ msgId: "m2", text: "سؤال جديد" });
  await drainPending();
  check("a message without an answer still goes through", log.replied === 1, String(log.replied));
}


// ---------- 4) the model's context never reaches the bubble ----------
{
  const code = cut("function stripContext(text) {", "function cleanSources(text) {") +
               cut("function shortReply(text, max) {", "async function aiReply(job)");
  const { stripContext, shortReply } = new Function(code + "\nreturn { stripContext, shortReply };")();
  // the exact shape his screenshots showed
  const echoed = "فتحت اللينك وأهي صورة الصفحة.\n\n(الصورة دي من غير تسجيل دخولك، مش من جلسةك.)" +
    "[من التطبيق — حقيقة من التطبيق نفسه، مش كلام المستخدم] بصوّر me-portal.qureo.education…" +
    "[من التطبيق — حقيقة من التطبيق نفسه، مش كلام المستخدم] دي صورة me-portal.qureo.education\n\n" +
    "ونص الصفحة اللي اتقري منها: «QUREO for SPRIX LEARNING JavaScript 4»";
  const out = stripContext(echoed);
  check("no bracketed app annotation survives", out.indexOf("[من التطبيق") < 0, out);
  check("no 'حقيقة من التطبيق' survives", out.indexOf("حقيقة من التطبيق") < 0, out);
  check("no page-text marker survives", out.indexOf("ونص الصفحة") < 0, out);
  check("no picture annotation survives", out.indexOf("دي صورة") < 0, out);
  check("the answer itself is kept", out.indexOf("فتحت اللينك") === 0, out);

  const para = "الصفحة دي فيها كورس جافاسكريبت كامل. ".repeat(12);
  const short = shortReply(para, 220);
  check("a paragraph after a picture is cut to one short line", short.length <= 240, short.length + " chars");
  check("and it ends like a sentence", /[.؟!…]$/.test(short), short.slice(-12));
  check("a short answer is left alone", shortReply("الدرس الأول عن المتغيرات.", 220) === "الدرس الأول عن المتغيرات.");
}


// ---------- 5) the 1:51 bubble: app lines and progress text mixed into one reply ----------
{
  const code = cut("function stripContext(text) {", "function shortReply(text, max) {") +
               cut("function shortReply(text, max) {", "async function aiReply(job)");
  const { stripContext } = new Function(code + "\nreturn { stripContext };")();
  const bubble = "بسجّل الدخول على me-portal.qureo.education\n" +
    "الدخول على me-portal.qureo.education شغال.\n" +
    "جاري الضغط على زر ابدأ…📷 دي صورة me-portal.qureo.education دي صورة الصفحة (me-portal.qureo.education)\n" +
    "دخلت الحساب وضغطت على ابدأ، وادي الصورة قدامك.";
  const out = stripContext(bubble);
  check("app lines are gone from the bubble", !/بسجّل|الدخول على .*شغال|جاري الضغط|دي صورة/.test(out), out);
  check("what the assistant actually said survives", out === "دخلت الحساب وضغطت على ابدأ، وادي الصورة قدامك.", out);

  const onlyAnnotations = "جاري الفتح…\nدي صورة الموقع";
  // A caption is never posted for a picture that is not there: with nothing of its own to say,
  // the turn says nothing and the picture (if one landed) is the message.
  check("nothing but annotations leaves no bubble at all", stripContext(onlyAnnotations) === "", stripContext(onlyAnnotations));
}

console.log(fails ? fails + " failed" : "all passed");
process.exit(fails ? 1 : 0);
