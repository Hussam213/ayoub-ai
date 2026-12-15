// The screenshot request, straight from the shipped app.js: the phrasings he used must be
// recognised, the app must photograph the site it already worked on, and an empty capture must say
// so rather than post a white rectangle. Run with: node test/shot-test.mjs
import fs from "fs";

const src = fs.readFileSync(new URL("../app/app.js", import.meta.url), "utf8");
const cut = (a, b) => {
  const i = src.indexOf(a);
  const j = src.indexOf(b, i);
  if (i < 0 || j < 0) throw new Error("cannot slice " + a);
  return src.slice(i, j);
};
const code =
  cut("function normIntent(text) {", "const hasAnyOf") +
  cut("const hasAnyOf", "const V_SIGNIN") +
  cut("let LAST_SITE", "Object.assign(EN, {\n  \"بصوّر \"") + "\n";

function makeEnv({ native }) {
  const log = { said: [], shots: [], images: [] };
  const env = {
    log,
    S: { meta: {}, msgs: [], thread: null },
    setDoc: () => Promise.resolve(),
    doc: () => ({}),
    msgPath: () => [],
    siteFromText: (t) => (/qureo/.test(t) ? "me-portal.qureo.education" : ""),
    recordUserMessage: () => true,
    $: () => ({ value: "", dispatchEvent: () => {} }),
    sysSay: (t) => { log.said.push(String(t)); },
    addShot: (b64) => { log.images.push(b64); return Promise.resolve("shot1"); },
    aiReply: (job) => { log.jobs = log.jobs || []; log.jobs.push(job); },
    nid: () => "m" + (log.ids = (log.ids || 0) + 1),
    now: () => 1765800000000,
    maybeSiteSignInNow: () => false,
    window: {
      Native: native ? { shotSite: (...a) => { log.shots.push(a); } } : undefined,
      onSiteFact: () => {},
    },
  };
  const fn = new Function(...Object.keys(env), code + "\nreturn { shotIntent, maybeSiteShotNow, maybeShotTarget, maybePageExplainNow, pageExplainIntent, onSiteShot: window.onSiteShot, rememberSite, getLast: () => LAST_SITE };");
  return { env, api: fn(...Object.keys(env).map((k) => env[k])) };
}

let fails = 0;
const check = (name, ok, extra) => {
  console.log((ok ? "ok   " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra));
  if (!ok) fails++;
};

// 1) the phrasings, including the two he actually typed
const { api } = makeEnv({ native: true });
const yes = ["ابعت سكرين من عندك", "ابعت سكرينت من الموقع", "ابعت سكرين", "ابعت سكرين شوت",
  "صوّر الصفحة", "وريني شكل الموقع", "ابعتلي صورة الصفحة", "screenshot", "send me a screen shot", "لقطة للصفحة"];
for (const t of yes) check("recognised: " + t, api.shotIntent(t) === true);
const no = ["ابعتلي صورة", "الدرس الأول إيه", "سجل دخول على qureo", "قولي إيه الأخبار"];
for (const t of no) check("not a screenshot request: " + t, api.shotIntent(t) === false);

// 2) with a site named, the app photographs it and says so once
{
  const { env, api: a } = makeEnv({ native: true });
  const consumed = a.maybeSiteShotNow("ابعت سكرين من qureo");
  check("consumed the message", consumed === true);
  check("called shotSite with url + host", JSON.stringify(env.log.shots[0]) === JSON.stringify(["https://me-portal.qureo.education", "me-portal.qureo.education"]), JSON.stringify(env.log.shots));
  check("one line to the chat", env.log.said.length === 1 && env.log.said[0].indexOf("بصوّر") === 0, JSON.stringify(env.log.said));
}

// 3) no site named: it uses the last site the app worked on
{
  const { env, api: a } = makeEnv({ native: true });
  a.rememberSite("me-portal.qureo.education");
  a.maybeSiteShotNow("ابعت سكرين من عندك");
  check("falls back to the last site", env.log.shots[0] && env.log.shots[0][1] === "me-portal.qureo.education", JSON.stringify(env.log.shots));
}

// 4) nothing to photograph: it asks, it does not guess a site
{
  const { env, api: a } = makeEnv({ native: true });
  a.maybeSiteShotNow("ابعت سكرين");
  check("asks which site", env.log.shots.length === 0 && /أي موقع/.test(env.log.said[0] || ""), JSON.stringify(env.log.said));
}

// 5) in a browser there is no capture: say what is true
{
  const { env, api: a } = makeEnv({ native: false });
  a.maybeSiteShotNow("ابعت سكرين من qureo");
  check("browser: says it needs the app", /الأندرويد/.test(env.log.said[0] || ""), JSON.stringify(env.log.said));
  check("browser: no capture attempted", env.log.shots.length === 0);
}

// 6) the capture comes back: an image is posted; empty: a sentence, no image
{
  const { env, api: a } = makeEnv({ native: true });
  await a.onSiteShot("BASE64", "https://me-portal.qureo.education/course/javascript_ar/", "me-portal.qureo.education", "", "كورس جافاسكريبت الدرس الأول");
  check("posts the image", env.log.images.length === 1 && env.log.images[0] === "BASE64");
  check("the picture needs no caption line of its own", env.log.said.length === 0, JSON.stringify(env.log.said));
  const job = (env.log.jobs || [])[0];
  check("asks the model in the same turn", !!job, JSON.stringify(env.log.jobs));
  check("the picture goes with the turn", job && job.imgId === "shot1", JSON.stringify(job));
  const ctx = String((job && job.context) || "");
  check("the page text rides along", ctx.indexOf("كورس جافاسكريبت") > 0, ctx.slice(0, 80));
  check("the context is model input, not a message of his", env.S.msgs.length === 0, JSON.stringify(env.S.msgs.map((m) => m.role)));

  const { env: env2, api: a2 } = makeEnv({ native: true });
  await a2.onSiteShot("", "", "me-portal.qureo.education", "الصورة طلعت فاضية");
  check("empty capture posts no image", env2.log.images.length === 0);
  check("empty capture is one short sentence", env2.log.said[0] === "معرفت أصوّر الصفحة.", JSON.stringify(env2.log.said));
}

// 7) a hidden prompt never shows up in the chat, and normal messages still do
{
  const vs = src.slice(src.indexOf("function visibleMsgs() {"), src.indexOf("function draftOf"));
  const S2 = { thread: null, msgs: [{ id: "a", role: "user", text: "hi" }, { id: "b", role: "user", text: "prompt", hidden: true }, { id: "c", role: "ai", text: "yo" }] };
  const f = new Function("S", vs + "\nreturn visibleMsgs;");
  const shown = f(S2)();
  check("hidden prompt is not rendered", shown.length === 2 && !shown.some((m) => m.hidden), JSON.stringify(shown.map((m) => m.id)));
}


// 6a) the routing he hit: "ابعت صورة من الموقع", and then a bare link as the answer
{
  const { env, api: a } = makeEnv({ native: true });
  a.rememberSite("me-portal.qureo.education");
  check("ابعت صوره من الموقع is a screenshot request", a.shotIntent("ابعت صوره من الموقع") === true);
  check("and it captures the site already open", a.maybeSiteShotNow("ابعت صوره من الموقع") === true && env.log.shots.length === 1, JSON.stringify(env.log.shots));
}
{
  const { env, api: a } = makeEnv({ native: true });
  a.maybeSiteShotNow("ابعت اسكرين من الموقع");
  check("with nothing open it asks which site", env.log.shots.length === 0 && /أي موقع/.test(env.log.said[0] || ""), JSON.stringify(env.log.said));
  const got = a.maybeShotTarget("https://me-portal.qureo.education/login");
  check("the link he sends next is the capture target", got === true, String(got));
  check("and it captures that link, not a sign-in", env.log.shots.length === 1 && env.log.shots[0][0] === "https://me-portal.qureo.education/login", JSON.stringify(env.log.shots));
  check("a second bare link is not captured again", a.maybeShotTarget("https://example.com") === false);
}

// 6b) "اشرح الدرس الأول" with a page open reads that page, and says so
{
  const { env, api: a } = makeEnv({ native: true });
  a.rememberSite("me-portal.qureo.education");
  const got = a.maybePageExplainNow("اشرح الدرس الأول");
  check("explain-the-lesson is a question about the open page", got === true);
  check("it reads the site it has open", env.log.shots[0] && env.log.shots[0][1] === "me-portal.qureo.education", JSON.stringify(env.log.shots));
  check("it says it is reading the page, without a lecture", String(env.log.said[0] || "").indexOf("بقرا") === 0 && env.log.said[0].length < 40, JSON.stringify(env.log.said));
  await a.onSiteShot("BASE64", "https://me-portal.qureo.education/course/javascript_ar/", "me-portal.qureo.education", "", "الدرس الأول: المتغيرات");
  const job = (env.log.jobs || [])[0];
  const ctx2 = String((job && job.context) || "");
  check("his question rides with the page", ctx2.indexOf("اشرح الدرس الأول") > 0, ctx2.slice(0, 120));
  check("and so does the lesson text", ctx2.indexOf("المتغيرات") > 0, ctx2.slice(0, 160));
  check("still nothing of it is stored as his message", env.S.msgs.length === 0, JSON.stringify(env.S.msgs.map((m) => m.role)));
  check("no screenshot caption when it is an explanation", !/📷/.test(env.log.said.join(" ")), JSON.stringify(env.log.said));
}

// 6c) nothing open: the answer is called general, not passed off as his lesson
{
  const { env, api: a } = makeEnv({ native: true });
  check("no page open: not intercepted", a.maybePageExplainNow("اشرح الدرس الأول") === false);
  check("no page open: it says the explanation is general, in one line", env.log.said[0] === "مفيش صفحة مفتوحة عندي، فالشرح ده عام.", JSON.stringify(env.log.said));
}

// 6d) an unrelated explanation is left to the model
{
  const { api: a } = makeEnv({ native: true });
  a.rememberSite("me-portal.qureo.education");
  check("اشرح لي الجاذبية is not hijacked", a.maybePageExplainNow("اشرح لي الجاذبية") === false);
  check("explain intent needs a page word", a.pageExplainIntent("اشرح الدرس") === true && a.pageExplainIntent("اشرح الجاذبية") === false);
}


// 6e) one sentence that opens a page and asks for a picture of it
{
  const combos = [
    "افتح https://me-portal.qureo.education/course/javascript_ar/ وابعت صورة",
    "افتح الموقع ده وصوّره",
    "روح للينك ده وهات سكرين",
    "افتح صفحة الكورس وابعتلي صورة منها",
  ];
  for (const c of combos) {
    const { env, api: a } = makeEnv({ native: true });
    a.rememberSite("me-portal.qureo.education");
    const took = a.maybeSiteShotNow(c);
    check("combined open+capture: " + c, took === true && env.log.shots.length === 1, JSON.stringify({ took, shots: env.log.shots }));
    check("  never asks which site when he named it", !/أي موقع/.test((env.log.said || []).join(" ")), JSON.stringify(env.log.said));
  }
}

// 6f) the path he named is the page photographed
{
  const { env, api: a } = makeEnv({ native: true });
  a.maybeSiteShotNow("افتح https://me-portal.qureo.education/login وابعت صورة");
  check("the link keeps its path", env.log.shots[0] && env.log.shots[0][0] === "https://me-portal.qureo.education/login", JSON.stringify(env.log.shots));
}


// 8) the site's own "just a preview" placeholder is never posted as the page
{
  const { env, api: a } = makeEnv({ native: true });
  await a.onSiteShot("BASE64", "https://me-portal.qureo.education/login", "me-portal.qureo.education", "", "This is just a preview");
  check("placeholder: nothing posted", env.log.images.length === 0, JSON.stringify(env.log.images));
  check("placeholder: it asks for another capture", (env.log.shots || []).length === 1, JSON.stringify(env.log.shots));
  check("placeholder: no model turn yet", (env.log.jobs || []).length === 0);
  await a.onSiteShot("BASE64", "https://me-portal.qureo.education/login", "me-portal.qureo.education", "", "This is just a preview");
  check("placeholder twice: one short sentence, still nothing posted", env.log.images.length === 0 && env.log.said[env.log.said.length - 1] === "معرفت أصوّر الصفحة.", JSON.stringify(env.log.said));
}

console.log(fails ? fails + " failed" : "all passed");
process.exit(fails ? 1 : 0);
