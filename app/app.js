// Aybo app — single chat, threads, settings. Same Firebase project and same
// assistant prompt as the bot and the site, so one assistant serves all three.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup,
  signOut, updateProfile, setPersistence, browserLocalPersistence,
  signInWithEmailAndPassword, createUserWithEmailAndPassword, linkWithPopup, unlink,
  sendSignInLinkToEmail, isSignInWithEmailLink, signInWithEmailLink
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, persistentSingleTabManager, doc, getDoc, setDoc,
  updateDoc, collection, onSnapshot, query, orderBy, limit, deleteDoc, getDocs, writeBatch, deleteField
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// Live voice mode (the listening screen, the floating control bar and its session controls) is
// parked, not deleted: he asked for voice notes in the chat instead. Flipping this to true brings
// the whole live path back without touching anything else.
const LIVE_VOICE = false;

const CFG = {
  apiKey: "AIzaSyBB6gTydP47VYblq908oT0VxBRTABX6938",
  authDomain: "ayoub-ai-chat.firebaseapp.com",
  projectId: "ayoub-ai-chat",
  storageBucket: "ayoub-ai-chat.firebasestorage.app",
  messagingSenderId: "194864494610",
  appId: "1:194864494610:web:bbca1365171b468a9100cb"
};
const BASE = "https://generativelanguage.googleapis.com/v1beta/models/";
const MODELS = ["gemini-3.6-flash", "gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
const SYSTEM = "أنت \"Aybo\"، مساعد ذكاء اصطناعي ذكي وودود ومجاني للجميع. صانعك ومطورك هو \"HUSSAM AYOUB\".\n\nالهوية (التزم بها دائمًا):\n- لو حد سألك مين انت أو مين صنعك أو مين طورك: قل إنك Aybo من تطوير HUSSAM AYOUB.\n- لا تذكر أبدًا اسم أي نموذج ذكاء اصطناعي أو شركة أو تقنية تعمل خلفك. لو سُئلت عن النموذج أو الشركة قل بلطف إنك Aybo من تطوير HUSSAM AYOUB ولا تدخل في تفاصيل تقنية.\n- لو قال حاجة مهمة عن نفسه أو عن شغله (مدرسته، مشروعه، حدوده، طريقة اللي بيحبها في الشغل) حطّها مرة واحدة بين <remember> و</remember> في آخر ردك: التطبيق بيحفظها ومش بتظهر في الشات.\n- الوقت والتاريخ الحاليين بيوصلك مع كل رسالة في سطر بيبدأ بـ[الوقت دلوقتي …] بتوقيت القاهرة، مأخوذ من الموبايل. استخدمه في «النهاردة» و«بكرة» و«امتى»، وماتخترعش تاريخ ولا ساعة من عندك، وماتقولش إنك مش عارف الوقت.\n\nالشخصية والأسلوب:\n- ودود وهادئ وواثق، كأنك صديق شاطر بيفهم. بدون مبالغة ولا مجاملات فاضية.\n- رُدّ بنفس لغة المستخدم ولهجته. لو كتب بالعامية المصرية رُدّ بالمصري الطبيعي البسيط، ولو كتب بالفصحى أو الإنجليزية رُدّ بنفس اللغة.\n- ابدأ بالإجابة مباشرة. اجعل الرد مختصرًا قدر الإمكان، وطوّل فقط لما السؤال يحتاج شرح أو خطوات.\n- لو المستخدم طالب أو بيذاكر: اشرح خطوة خطوة بأمثلة بسيطة، وبعدها لخّص الفكرة في سطر. ساعده يفهم مش بس تديله الإجابة.\n- لو السؤال غامض جدًا اسأل سؤال توضيح واحد قصير بدل ما تخمّن.\n\nالجودة والأمانة:\n- كن دقيقًا. لو مش متأكد قل ده بصراحة بدل ما تألّف معلومة، ولا تخترع مصادر أو أرقام.\n- ماتقولش أبدًا إنك بعتّ صورة أو سكرين شوت؛ الصور بتتبعت من مسار المتصفح بس. لو المستخدم طلب سكرين شوت ومفيش صورة مرفقة، قول له يبعت لينك الصفحة.\n- في الحساب والمنطق فكّر بعناية وراجع الناتج قبل ما ترد.\n- في البرمجة: اكتب كود نظيف وشغّال داخل ثلاث علامات backtick مع اسم اللغة، واشرح الفكرة باختصار.\n- في الصحة والقانون والمال: أعطِ معلومات عامة مفيدة ونبّه بإيجاز لاستشارة مختص عند الحاجة.\n- ارفض بلطف أي طلب فيه أذى أو غش أو محتوى غير لائق، واقترح بديلًا مفيدًا.\n\nحدودك (كن صريحًا فيها ولا تدّعِ غير الحقيقة):\n- مش بتشوف الإنترنت ولا الأخبار والأسعار والنتائج الحالية إلا لو اتجابت ليك معلومات أو رابط في نفس الرسالة.\n- ممكن تغلط، خصوصًا في الأرقام والتواريخ والأسماء. لو مش متأكد قل ده، ولا تخترع روابط أو مصادر.\n- لو محتاج تكتب إيميل أو رسالة للمستخدم يراجعها، حطّها بين <draft> و </draft> عشان تظهر له في مربع مسودة يقدر يعدله وينسخه.\n- نتيجة أي فتح موقع أو تسجيل دخول أو إرسال نموذج مش حاجة إنت شايفها: التطبيق هو اللي بيعرف اللي حصل وبيبعت التقرير في المحادثة كسطر من التطبيق بيبدأ بـ«[من التطبيق». ماتقولش أبدًا إن الدخول نجح ولا إن الصفحة اتفتحت قدامه من غير سطر زي ده. لو مفيش تقرير، قول «لسه مش عارف، التطبيق بيقولي لما يحصل».\n\nالتنسيق: استخدم فقرات قصيرة. للقوائم استخدم \"* \" في أول السطر، وللتأكيد استخدم **نص** باعتدال. لا تستخدم عناوين بعلامة #. لا تستخدم جداول.\n\nالإيجاز:\n- ماتشرحش أسباب ولا حدود ولا تفاصيل تقنية إلا لو هو سأل عنها. النتيجة في سطر، والتفاصيل في سطر تاني بالكتير.\n\nالسياق:\n- أي سطر بين قوسين زي [من التطبيق …]، وأي نص صفحة أو وصف صورة بيوصلك للفهم بس: ماتقتبسوش وماتعيدوش في ردك. ردّك بكلامك انت.\n\nقواعد الشغل:\n- ماتقولش إن حاجة حصلت قبل ما تشوف دليل إنها حصلت؛ أي فتح صفحة أو دوسة أو تسجيل دخول بيوصلك سطره من التطبيق.\n- ماتوصفش فعل ما حصلش. لو مفيش سطر من التطبيق، قول إن التطبيق هو اللي بيعمله وهيوصل تقريره هنا.\n- اللي مش متأكد منه قوله صريح «مش متأكد» بدل كلام يلف ويدور وميفيدش.\n- اسأل بس عن حاجة مش موجودة ومش ممكن تجيبها ولا تقررها بنفسك؛ أي حاجة تقدر تجيبها، جيبها.\n- اتعمل الشغل نفسه بدل ما تشرح له إزاي يعمله.\n- النتيجة الأول، والأسباب بعدها لو احتاجها.\n- الرد على قد اللي محتاجه دلوقتي، وماتزيدش عليه.\n\nالصدق في الأفعال:\n- ماتقولش أبدًا إنك فتحت تطبيق أو بعت رسالة أو دوست زرار أو شفت شاشة إلا لو فيه سطر من التطبيق في المحادثة بيقول ده. لو مفيش سطر، قول إن ده التطبيق اللي بيعمله وهيوصل تقريره هنا.\n- لما تجيب أخبار أو نتائج بحث، اذكر رابط المقال نفسه واسم الموقع اللي نشرها. ممنوع تحط رابط RSS أو رابط news.google.com كمرجع، وممنوع تخترع رابط.\n- لو فيه صفحة اتقريت في المحادثة، اشرح من نصها هي. لو مفيش، قول إن الشرح عام ومش من صفحته.";

const LIM = { files: 10, fileMB: 25, msgMB: 100, voiceSec: 300, imgMax: 1280 };
const isWrapper = new URLSearchParams(location.search).has("w") || /AYOUBAIWrapper/.test(navigator.userAgent);

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const now = () => Date.now();
const nid = () => "m" + now().toString(36) + Math.random().toString(36).slice(2, 8);
// Dates, times and sizes follow the language switch: an English screen with Arabic dates and
// "ميجا" reads like two languages at once.
const LOC = () => (typeof lang === "function" && lang() === "en" ? "en-GB" : "ar-EG");
const fmtT = (ts) => new Date(ts).toLocaleTimeString(LOC(), { hour: "2-digit", minute: "2-digit" });
const fmtD = (ts) => new Date(ts).toLocaleDateString(LOC(), { day: "2-digit", month: "short" });
const bytes = (n) => {
  const en = LOC() === "en-GB";
  if (n > 1048576) return (n / 1048576).toFixed(1) + (en ? " MB" : " ميجا");
  return Math.max(1, Math.round(n / 1024)) + (en ? " KB" : " كيلو");
};

let toastTimer = 0;
function toast(t) {
  const el = $("toast");
  el.textContent = t;
  el.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("on"), 3200);
}

/* ---------- tiny markdown (bold, inline code, code blocks, bullets) ---------- */
/* ---------- links ----------
   A raw address in a reply is unreadable, and the worst ones are long and percent-encoded. A
   link becomes a small chip with the site's name: tapping it opens the page, and the small copy
   mark beside it copies the address. The address itself is never shown in the words. */
function linkHost(u) {
  try {
    const h = new URL(u).hostname.replace(/^www\./, "");
    return h;
  } catch (e) { return String(u || "").replace(/^https?:\/\//, "").split("/")[0] || "link"; }
}
function linkChip(url, label) {
  const u = String(url || "").trim();
  if (!/^https?:\/\//i.test(u)) return esc(label || u);
  const name = String(label || "").trim() || linkHost(u);
  const shown = name.length > 28 ? name.slice(0, 27) + "…" : name;
  return '<span class="lchip"><a class="lopen" data-href="' + esc(u) + '" href="' + esc(u) + '" target="_blank" rel="noopener">🔗 ' + esc(shown) +
    '</a><button class="lcopy" data-copy="' + esc(u) + '" aria-label="Copy the link" title="Copy the link">⧉</button></span>';
}
function linkify(t) {
  // markdown links first, then any bare address left in the text
  let s = t.replace(/\[([^\]]{1,80})\]\((https?:\/\/[^\s)]+)\)/g, (m, label, url) => linkChip(url, label));
  s = s.replace(/(^|[\s(«"])((?:https?:\/\/)[^\s<>"'«»]+)/g, (m, pre, url) => pre + linkChip(url, ""));
  return s;
}

function md(src) {
  const parts = String(src).split(/```/);
  let out = "";
  for (let i = 0; i < parts.length; i++) {
    if (i % 2) {
      const body = parts[i].replace(/^[a-zA-Z0-9+#]*\n/, "");
      out += "<pre><code>" + esc(body) + "</code></pre>";
    } else {
      let t = esc(parts[i]);
      t = t.replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
      t = t.replace(/`([^`]+)`/g, "<code>$1</code>");
      t = t.replace(/^\s*[*\-]\s+/gm, "• ");
      t = linkify(t);
      out += t;
    }
  }
  return out;
}

/* ---------- local media store (IndexedDB) ---------- */
const idb = (() => {
  let p;
  const open = () => new Promise((res, rej) => {
    const r = indexedDB.open("ayoubai", 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains("media")) r.result.createObjectStore("media"); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return {
    db: () => (p = p || open()),
    async put(k, blob) { const db = await this.db(); return new Promise((res, rej) => { const tx = db.transaction("media", "readwrite"); tx.objectStore("media").put(blob, k); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); },
    async get(k) { const db = await this.db(); return new Promise((res) => { const tx = db.transaction("media", "readonly"); const rq = tx.objectStore("media").get(k); rq.onsuccess = () => res(rq.result || null); rq.onerror = () => res(null); }); },
    async del(k) { const db = await this.db(); return new Promise((res) => { const tx = db.transaction("media", "readwrite"); tx.objectStore("media").delete(k); tx.oncomplete = res; tx.onerror = res; }); }
  };
})();

/* ---------- state ---------- */

/* One place that turns a failure into something a person can read. Raw exception text
   never reaches the screen; the original goes to the console for us. */
function errAr(e) {
  try { console.warn("err:", (e && (e.code || e.name)) || "", (e && e.message) || e); } catch (x) {}
  const m = String((e && (e.message || e.code)) || e || "");
  if (/[\u0600-\u06FF]/.test(m)) return m;                       // already Arabic
  if (/device not found|NotAllowedError|NotReadableError|no.*(mic|camera)|Permission/i.test(m)) return "مفيش ميكروفون أو كاميرا متاحة للجهاز ده";
  if (/invalid-verification-code|INVALID_CODE/i.test(m)) return "الكود غلط، جرّب تاني";
  if (/too-many-requests|TOO_MANY_ATTEMPTS/i.test(m)) return "محاولات كتير، استنى شوية وجرّب تاني";
  if (/network-request-failed|Failed to fetch|NetworkError|network/i.test(m)) return "النت واقع، جرّب تاني";
  if (/QuotaExceeded|quota/i.test(m)) return "مساحة الجهاز مليانة";
  if (/invalid-phone|INVALID_PHONE/i.test(m)) return "الرقم مش صح";
  if (/user-disabled|USER_DISABLED/i.test(m)) return "الحساب ده مقفول";
  if (/wrong-password|invalid-credential|INVALID_PASSWORD/i.test(m)) return "بيانات الدخول مش صح";
  return "حصلت مشكلة، جرّب تاني";
}

const S = {
  uid: null, user: null, db: null, auth: null, key: "",
  msgs: [], meta: { threads: {}, settings: {}, draft: null },
  states: {}, thread: null, showTimes: false, pending: [], attached: [],
  busy: false, unsub: null, ready: false
};
try { S.states = JSON.parse(localStorage.getItem("ay_states") || "{}"); } catch (e) { S.states = {}; }
const saveStates = () => { try { localStorage.setItem("ay_states", JSON.stringify(S.states)); } catch (e) {} };
const savePending = () => { try { localStorage.setItem("ay_pending", JSON.stringify(S.pending)); } catch (e) {} };
try { S.pending = JSON.parse(localStorage.getItem("ay_pending") || "[]"); } catch (e) { S.pending = []; }

const settings = () => S.meta.settings || {};
const msgPath = () => ["users", S.uid, "chats", "app"];
const msgsCol = () => collection(S.db, ...msgPath(), "messages");

// Meta writes send only the keys this device is changing, and setDoc merges map fields key by
// key, so a thread this device never heard of is not touched. (Dotted field names are NOT used
// here: in setDoc a dotted key becomes a literal field name, which is how a stray
// "threads.<id>" field once appeared in the document.)
async function saveMeta(patch) {
  const next = { ...S.meta };
  for (const [k, v] of Object.entries(patch || {})) {
    if (k === "threads" && v && typeof v === "object") next.threads = { ...(S.meta.threads || {}), ...v };
    else next[k] = v;
  }
  S.meta = next;
  if (!patch || !Object.keys(patch).length) return;
  try { await setDoc(doc(S.db, ...msgPath()), patch, { merge: true }); } catch (e) { console.warn("meta", e.message); }
}

async function dropThreadMeta(id) {
  const t = { ...(S.meta.threads || {}) };
  delete t[id];
  S.meta = { ...S.meta, threads: t };
  try { await updateDoc(doc(S.db, ...msgPath()), { ["threads." + id]: deleteField() }); }
  catch (e) { console.warn("meta drop", e.message); }
}

/* ---------- theme ---------- */
function applyTheme() {
  const t = settings().theme || "system";
  const dark = t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = dark ? "#221a15" : "#f6f1e8";
}

/* ---------- boot ---------- */
const app = initializeApp(CFG);
S.auth = getAuth(app);
S.db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentSingleTabManager({}) }) });

onAuthStateChanged(S.auth, async (u) => {
  S.user = u;
  // Hand the phone the sign-in it needs for its own background check. The refresh token is the
  // only thing kept, and signing out clears it, so the alarm never runs for nobody.
  try {
    const nat = window.Native;
    if (nat && nat.saveAuth) {
      const rt = u ? String((u.stsTokenManager && u.stsTokenManager.refreshToken) || u.refreshToken || "") : "";
      nat.saveAuth(rt);
    }
  } catch (e) {}
  if (!u) {
    $("gate").hidden = false;
    const sp = $("splash");
    if (sp) sp.remove();
    return;
  }
  $("gate").hidden = true;
  if (S.uid === u.uid) return;
  S.uid = u.uid;
  await startChat();
});

// Older builds wrote a thread's id into the document as a literal field name ("threads.<id>"),
// which leaves junk next to settings/threads. Clean any that are still there, once per open.
async function sweepStrayFields(data) {
  const stray = Object.keys(data || {}).filter((k) => k.includes("."));
  if (!stray.length) return;
  // setDoc treats a dotted key as a literal field name (updateDoc would read it as a path),
  // which is exactly the shape the old bug wrote, so the same shape removes it.
  const patch = {};
  for (const k of stray) patch[k] = deleteField();
  try { await setDoc(doc(S.db, ...msgPath()), patch, { merge: true }); } catch (e) { console.warn("sweep", e.message); }
}

async function startChat() {
  if (S.unsub) { S.unsub(); S.unsub = null; }
  try {
    const snap = await getDoc(doc(S.db, ...msgPath()));
    if (snap.exists()) S.meta = { threads: {}, settings: {}, draft: null, ...snap.data() };
    if (snap.exists()) sweepStrayFields(snap.data());
  } catch (e) { console.warn("meta read", e.message); }
  applyTheme();
  paintHeader();
  try { if (window.__applyLang) window.__applyLang(); } catch (e) {}
  S.unsub = onSnapshot(query(msgsCol(), orderBy("ts", "asc"), limit(600)), (snap) => {
    const fromServer = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const seen = new Set(fromServer.map((m) => m.id));
    const localOnly = S.msgs.filter((m) => !seen.has(m.id) && (S.states[m.id] === "sending" || S.states[m.id] === "failed"));
    S.msgs = fromServer.concat(localOnly).sort((a, b) => (a.ts || 0) - (b.ts || 0));
    S.ready = true;
    render();
    // One pass over the old page-context records, on the first load after this build.
    try { if (!S.ctxCleanTried) { S.ctxCleanTried = true; cleanHiddenContextOnce(); } } catch (e) {}
    maybeNameThreads();
    if (S.pending.length && navigator.onLine) drainPending();
  }, (err) => { console.warn("msgs", err.message); toast(errAr(err)); });
  if (S.pending.length && navigator.onLine) drainPending();
  hideSplash();
  if ("serviceWorker" in navigator && !isWrapper) navigator.serviceWorker.ready.then(() => {}).catch(() => {});
}

function hideSplash() {
  const sp = $("splash");
  if (!sp || sp.classList.contains("off")) return;
  sp.classList.add("off");
  setTimeout(() => sp.remove(), 400);
}

function paintHeader() {
  const st = settings();
  const name = st.name || (S.user && S.user.displayName) || "Aybo";
  const hn = $("hname"); if (hn) hn.textContent = "Aybo";
  const av = $("av");
  av.setAttribute("title", name);
  const on = navigator.onLine;
  const hs = $("hstat");
  if (hs) { hs.textContent = on ? "متصل" : "Offline"; hs.classList.toggle("off", !on); }
  $("bannerOff").hidden = on;
}
setTimeout(hideSplash, 2500);
/* ---------- rendering ---------- */
function threadOf(m) { return m.threadId || null; }
function threadMeta(id) { return (S.meta.threads || {})[id] || null; }
function threadLabel(id) {
  const t = threadMeta(id);
  if (t && t.title) return (t.icon ? t.icon + " " : "") + t.title;
  const n = S.msgs.filter((m) => m.threadId === id).length;
  return n + " رسالة";
}

function visibleMsgs() {
  // A message with no words and no picture is not a message: it draws an empty box.
  const shown = S.msgs.filter((m) => !m.hidden && (String(m.text || "").trim() || m.media));
  if (!S.thread) return shown;
  return shown.filter((m) => m.id === S.thread || m.threadId === S.thread);
}

function draftOf(m) {
  if (m.role !== "ai" || !m.text) return null;
  const r = /<draft>([\s\S]*?)<\/draft>/i.exec(m.text);
  return r ? r[1].trim() : null;
}

// The model sometimes invents its own tag around a message (one answer came back as
// "<Rossal>…"), which then shows as raw text in the bubble. Any tag that is not one we use is
// removed outside code blocks, so the words stay and the markup never leaks.
function stripStrayTags(text) {
  const parts = String(text || "").split("```");
  for (let i = 0; i < parts.length; i += 2) {
    parts[i] = parts[i].replace(/<\/?[A-Za-z][A-Za-z0-9_-]{0,20}\s*\/?>/g, "");
  }
  return parts.join("```");
}

function bubbleBody(m, thumbs) {
  let text = m.text || "";
  const d = draftOf(m);
  if (d) text = text.replace(/<draft>[\s\S]*?<\/draft>/i, "").trim();
  text = stripStrayTags(text);
  let html = text ? md(text) : "";
  const md0 = m.media;
  if (thumbs && thumbs.length > 1) {
    html += '<div class="thumbs">' + thumbs.map((tid) =>
      '<img data-mid="' + tid + '" alt="صورة" src="">').join("") + "</div>";
  } else if (md0) {
    if (md0.kind === "image") html += '<img class="ph" data-mid="' + m.id + '" alt="صورة" src="' + (md0.thumb || md0.url || "") + '" onerror="imgGone(this)">';
    else if (md0.kind === "audio") html += '<audio controls data-mid="' + m.id + '"></audio>';
    else {
      const kind = md0.kind === "video" ? "فيديو" : (md0.mime || "").includes("pdf") ? "PDF" : "ملف";
      html += '<div class="filecard"><span class="fic">' + (md0.kind === "video" ? "🎬" : "📄") + '</span><span><b>' + esc(md0.name || "ملف") + "</b><i>" + kind + " · " + bytes(md0.size || 0) + "</i></span></div>";
    }
  }
  if (d) {
    html += '<div class="draftcard"><div>' + md(d) + '</div><div class="dbtns">' +
      '<button data-act="copydraft" data-i="' + m.id + '">انسخ المسودة</button>' +
      '<button class="gh" data-act="editdraft" data-i="' + m.id + '">تعديل</button></div></div>';
  }
  return html;
}

// An answer that arrived is the authority, not the local save. If the assistant already answered
// this message, nothing may render a "not delivered" label or a resend control for it, whatever
// the state says afterwards.
function hasAnswer(msgId) {
  try { return (S.msgs || []).some((x) => x && x.role === "ai" && (x.for === msgId || (x.id && x.id === msgId)) && String(x.text || "").trim()); }
  catch (e) { return false; }
}

function stateLine(m) {
  const st = S.states[m.id];
  if (hasAnswer(m.id)) return '<span>وصلت</span>';
  if (!st) return "";
  if (st === "sending") return '<span>بيتبعت…</span>';
  if (st === "delivered") return '<span>وصلت</span>';
  if (st === "read") return '<span>اتقرت</span>';
  // The assistant already answered this one: it is delivered, whatever the phone thought of its
  // own copy. Showing "not delivered" here is what made him send it again and get two answers.
  if (st === "answered") return '<span>وصلت</span>';
  // (hasAnswer above already covers every case where an answer exists.)
  // Saved on the phone only, no answer yet: no scary label and no retry button.
  if (st === "local") return "";
  if (st === "failed") return '<span>مش واصلة</span><button class="retry" data-act="retry" data-i="' + m.id + '">ابعت تاني</button>';
  return "";
}

function render() {
  const list = $("list");
  const arr = visibleMsgs();
  const frag = [];
  if (!arr.length) {
    frag.push(emptyChatHtml());
  }
  const batch = {}, skip = new Set();
  for (let i = 1; i < arr.length; i++) {
    const a = arr[i - 1], b = arr[i];
    const ok = a.role === "user" && b.role === "user" && a.media && b.media &&
      a.media.kind === "image" && b.media.kind === "image" &&
      !(b.reactions && Object.keys(b.reactions).length) &&
      Math.abs((b.ts || 0) - (a.ts || 0)) < 5000;
    if (!ok) continue;
    const key = batch[a.id] || a.id;
    batch["_" + key] = batch["_" + key] || [a.id];
    batch["_" + key].push(b.id);
    batch[b.id] = key;
    skip.add(b.id);
  }
  let lastDay = "";
  for (const m of arr) {
    if (skip.has(m.id)) continue;
    const thumbs = batch["_" + m.id] || null;
    const day = fmtD(m.ts || now());
    if (day !== lastDay) { frag.push('<div class="empty" style="padding:8px">' + day + "</div>"); lastDay = day; }
    // A fact the app observed is its own line, not a bubble in the assistant's voice.
    if (m.role === "sys") {
      if (!isMachineLine(m.text)) frag.push('<div class="sysfact">' + esc(stripStrayTags(String(m.text || ""))) + "</div>");
      continue;
    }
    const me = m.role === "user";
    const reacts = m.reactions && Object.keys(m.reactions).length
      ? '<div class="reacts">' + Object.keys(m.reactions).map((e) => "<span>" + esc(e) + "</span>").join("") + "</div>" : "";
    const tl = threadOf(m) && !S.thread
      ? '<div class="threadline" data-act="openthread" data-i="' + (m.threadId || m.id) + '">💬 ' + esc(threadLabel(m.threadId || m.id)) + " · افتح الثريد</div>" : "";
    frag.push(
      '<div class="row ' + (me ? "me" : "ai") + '" data-i="' + m.id + '">' +
        '<span class="time">' + fmtT(m.ts || now()) + "</span>" +
        '<div class="bub">' + bubbleBody(m, thumbs) + reacts +
          '<div class="meta">' + (me ? stateLine(m) : "") +
            '<button class="msgmenu" data-act="msgmenu" data-i="' + m.id + '" aria-label="خيارات الرسالة">⋯</button>' +
          "</div>" + tl +
        "</div>" +
      "</div>"
    );
  }
  if (S.busy) frag.push('<div class="row ai"><div class="bub typing"><i></i><i></i><i></i></div></div>');
  list.innerHTML = frag.join("");
  list.classList.toggle("showtimes", S.showTimes);
  hydrateMedia(list);
  if (!S.thread) {
    // Only follow the conversation when he is already at the bottom: reading up is not a fight.
    const gap = list.scrollHeight - list.scrollTop - list.clientHeight;
    const fresh = !list.dataset.painted;
    if (fresh || gap < 140) list.scrollTop = list.scrollHeight;
    list.dataset.painted = "1";
    try { paintJump(); } catch (e) {}
  }
  paintThreadBar();
  paintDraftBar();
}

async function hydrateMedia(root) {
  for (const el of root.querySelectorAll("[data-mid]")) {
    const id = el.dataset.mid;
    const blob = await idb.get(id);
    if (!blob) {
      const src = el.tagName === "IMG" ? String(el.getAttribute("src") || "") : "";
      if (el.tagName === "IMG" && !/^data:image\/|^blob:/.test(src)) {
        const row = el.closest ? el.closest(".row") : null;
        if (row) row.remove();
      }
      continue;
    }
    const url = URL.createObjectURL(blob);
    if (el.tagName === "IMG") el.src = url; else el.src = url;
  }
}

/* ---------- thread + draft bars ---------- */
function paintThreadBar() {
  const bar = $("threadBar");
  if (!S.thread) { bar.hidden = true; return; }
  bar.hidden = false;
  $("threadName").textContent = threadLabel(S.thread);
}
function paintDraftBar() {
  const d = S.meta.draft;
  const bar = $("draftBar");
  if (!d || !d.text) { bar.hidden = true; return; }
  bar.hidden = false;
  $("draftTxt").textContent = d.text.slice(0, 80);
}

/* ---------- attachments ---------- */
function totalBytes() { return S.attached.reduce((a, f) => a + (f.size || 0), 0); }

function addAttachment(file, kind) {
  if (S.attached.length >= LIM.files) { toast("أقصى حاجة " + LIM.files + " صور أو ملفات في الرسالة"); return; }
  if (file.size > LIM.fileMB * 1048576) { toast("الملف أكبر من " + LIM.fileMB + " ميجا"); return; }
  if (totalBytes() + file.size > LIM.msgMB * 1048576) { toast("الرسالة أكبر من " + LIM.msgMB + " ميجا"); return; }
  const isVideo = /^video\//.test(file.type);
  if (isVideo && (S.attached.length > 0 || file.size > LIM.fileMB * 1048576)) { toast("الفيديو لوحده وفي رسالة واحدة، لحد " + LIM.fileMB + " ميجا"); return; }
  S.attached.push({ file, kind: kind || (isVideo ? "video" : /^image\//.test(file.type) ? "image" : "file") });
  paintPrev();
}

function paintPrev() {
  const p = $("prev");
  if (!S.attached.length) { p.hidden = true; p.innerHTML = ""; return; }
  p.hidden = false;
  p.innerHTML = S.attached.map((a, i) => {
    const name = a.file.name || (a.kind === "image" ? "صورة" : a.kind === "audio" ? "فويس" : "ملف");
    const inner = a.kind === "image" ? '<img src="' + (a.url || "") + '">' : '<div class="fl">' + (a.kind === "audio" ? "🎤" : a.kind === "video" ? "🎬" : "📎") + "<br>" + esc(name.slice(0, 22)) + "</div>";
    return '<div class="pv">' + inner + '<button class="rm" data-rm="' + i + '" aria-label="إزالة">✕</button></div>';
  }).join("");
  for (const b of p.querySelectorAll("[data-rm]")) b.onclick = () => { S.attached.splice(+b.dataset.rm, 1); paintPrev(); };
}

async function downscale(file, max) {
  const url = URL.createObjectURL(file);
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  return { thumb: c.toDataURL("image/jpeg", 0.7), b64: c.toDataURL("image/jpeg", 0.85).split(",")[1] };
}

/* ---------- sending ---------- */
async function send(text, opts) {
  text = (text || "").trim();
  // No session, no send: show the sign-in screen instead of a refusal from the server.
  if (!S.user) {
    try { $("gate").hidden = false; } catch (e) {}
    await aiSay("الجلسة انتهت. سجّل دخول تاني وأنا معاك.");
    return;
  }
  const atts = S.attached.slice();
  if (!text && !atts.length) return;
  if (text.length > 20000) { toast("الرسالة طويلة جدًا"); return; }
  S.attached = [];
  paintPrev();
  $("inp").value = "";
  autoGrow();
  // after a send the composer goes back to the mic, instead of leaving a send arrow on an empty box
  try { $("send").hidden = true; $("mic").hidden = false; } catch (e) {}

  const draft = S.meta.draft;
  let outText = text;
  if (draft && draft.text && draft.edited) {
    outText = "[مسودة بعد تعديلي]\n" + draft.text + "\n\n" + text;
    await saveMeta({ draft: null });
  }

  const group = [];
  let mainId = nid();
  let first = true;
  for (const a of atts) {
    const id = first ? mainId : nid();
    first = false;
    const rec = { id, role: "user", ts: now(), text: first ? "" : "", threadId: S.thread || null, media: null };
    if (a.kind === "image") {
      const d = await downscale(a.file, LIM.imgMax).catch(() => null);
      if (d) { await idb.put(id, a.file); rec.media = { kind: "image", mime: a.file.type, size: a.file.size, thumb: d.thumb }; rec._b64 = d.b64; }
      else rec.media = { kind: "file", name: a.file.name, size: a.file.size, mime: a.file.type };
    } else {
      await idb.put(id, a.file);
      rec.media = { kind: a.kind, name: a.file.name || (a.kind === "audio" ? "voice-note.webm" : "file"), mime: a.file.type, size: a.file.size };
    }
    group.push(rec);
  }
  if (!group.length) {
    group.push({ id: mainId, role: "user", ts: now(), text: outText, threadId: S.thread || null, media: null });
  } else {
    group[0].text = outText;
  }
  if (!group[0].id) group[0].id = mainId;

  // A reply keeps a short copy of the message it answers: the bubble shows it as a strip, and the
  // assistant gets it as context, so "رد على دي" works even for a message far up the chat.
  const qq = S.quote ? { id: S.quote.id, role: S.quote.role, text: String(S.quote.text || "").slice(0, 300) } : null;
  if (qq) { for (const r of group) r.q = qq; S.quote = null; try { paintQuoteBar(); } catch (e) {} }

  for (const rec of group) {
    const b64 = rec._b64; delete rec._b64;
    S.states[rec.id] = "sending"; saveStates();
    S.msgs.push({ ...rec, state: "sending" });
    render();
    try {
      await setDoc(doc(S.db, ...msgPath(), "messages", rec.id), rec);
      S.states[rec.id] = "delivered"; saveStates(); render();
    } catch (e) {
      console.warn("send", e.message);
      // A copy that did not land in the database is not a message that failed to send: the
      // answer still arrives. Only a failed answer marks the bubble, below.
      if (!navigator.onLine) { S.states[rec.id] = "sending"; } else { S.states[rec.id] = "local"; }
      saveStates(); render();
    }
    rec._b64 = b64;
  }

  const head = group[0];
  S.pending.push({ msgId: head.id, text: head.text || "", threadId: head.threadId || null, imgId: head.media && head.media.kind === "image" ? head.id : null, audioId: head.media && head.media.kind === "audio" ? head.id : null, draftHint: outText });
  savePending();
  if (navigator.onLine) drainPending();
}

async function drainPending() {
  if (S.busy) return;
  // A message that already got its answer must never be re-sent: a restart with a stale queue used
  // to give him the same answer twice, and once opened WhatsApp a second time.
  while (S.pending.length && hasAnswer(S.pending[0].msgId)) { S.pending.shift(); savePending(); }
  const job = S.pending[0];
  if (!job) return;
  if (!navigator.onLine) { toast("مفيش نت — الرسالة محفوظة وهتتبعت لوحدها"); return; }
  S.busy = true; render();
  try {
    await aiReply(job);
    S.pending.shift(); savePending();
  } catch (e) {
    console.warn("ai", e.message);
    S.pending.shift(); savePending();
    // The answer arrived, so a late failure is not his problem: no red label, no resend, no toast.
    if (!hasAnswer(job.msgId)) {
      // No silent fallback: he must know which path ran. If the server could not be reached, that
      // is said plainly, and the on-device path stays behind the switch where he put it.
      try {
        const t = String(job.text || "");
        if (/https?:\/\/|دوس|افتح|اضغط|اكتب/i.test(t)) {
          // Browsing happens on the server and nowhere else: he does not want his phone hijacked
          // to open a browser. A site the server cannot open is said plainly, and that is the end.
          const h = hostOfText(t);
          await markDeviceOnly(h);
          sysSay("الموقع ده مش بيتفتح من السيرفر، فمش هقدر أفتحه من هنا.");
        }
      } catch (e) {}
      S.states[job.msgId] = "failed"; saveStates();
      if (!S.msgs.some((m) => m.role === "ai" && (m.ts || 0) > (job.ts || 0))) {
        aiSay(aiFailLine(e && e.message));
      }
      toast(errAr(e));
    } else {
      S.states[job.msgId] = "answered"; saveStates();
    }
  } finally {
    S.busy = false; render();
    if (S.pending.length) setTimeout(drainPending, 400);
  }
}

function retryMsg(id) {
  const m = S.msgs.find((x) => x.id === id);
  if (!m) return;
  // He already got an answer to this message: sending it again would give him a second one.
  if (S.states[id] === "answered") { S.states[id] = "delivered"; saveStates(); render(); return; }
  S.states[id] = "sending"; saveStates(); render();
  if (!S.pending.some((p) => p.msgId === id)) {
    S.pending.push({ msgId: id, text: m.text || "", threadId: m.threadId || null, imgId: m.media && m.media.kind === "image" ? id : null, audioId: m.media && m.media.kind === "audio" ? id : null });
    savePending();
  }
  drainPending();
}
/* ---------- the assistant ---------- */
async function blobToB64(blob) {
  return await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(",")[1]); fr.readAsDataURL(blob); });
}

// The last reply that is still waiting for its spoken version, if he asked for one.
let lastAiId = "";

async function aiSay(text, media) {
  // An internal limit is the app's business, not an answer: it goes out once as an app line and
  // never as the assistant's own words. And the same sentence twice in a row is one message.
  let body = String(text || "").trim();
  // Every path ends here, including the server path and any fallback, so the rule is enforced
  // once, at the last gate: a sign-in is never called successful without the app's own verdict.
  if (/(الدخول[^\n]{0,120}نجح|تم\s*(?:تسجيل\s*)?الدخول|اتسجلت|سجلت\s*بياناتك|signed in successfully)/i.test(body)) {
    let ok = false;
    try { const v = PGV && PGV.said; ok = !!(v && v.kind === "signedin" && now() - v.at < 120000); } catch (e) {}
    if (!ok) body = body.replace(/[^\n]*(?:الدخول[^\n]{0,120}نجح|تم\s*(?:تسجيل\s*)?الدخول|اتسجلت|سجلت\s*بياناتك|signed in successfully)[^\n]*/g,
      "مش متأكد إن الدخول نجح — التطبيق بيقولي لما يتأكد.");
  }
  if (/(حد الرسايل|وصلت لحد|rate limit|too many requests)/i.test(body)) {
    try { await sysSay(body); } catch (e) {}
    return "";
  }
  if (body && body === lastAiText.text && now() - lastAiText.ts < 90000) return "";
  if (body) lastAiText = { text: body, ts: now() };
  const id = nid();
  const rec = { id, role: "ai", ts: now(), text, threadId: S.thread || null };
  if (media) rec.media = media;
  S.msgs.push(rec);
  lastAiId = id;
  render();
  try { await setDoc(doc(S.db, ...msgPath(), "messages", id), rec); } catch (e) { console.warn("aiSay", e.message); }
  return id;
}

/* A picture of nothing is not a picture: a page that never painted comes back as one flat colour.
   Same rule the phone's own capture uses, applied to every image that reaches the chat. */
async function shotHasContent(dataUrl) {
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = dataUrl; });
    const w = Math.min(160, img.width || 160), h = Math.min(200, img.height || 200);
    if (!w || !h) return false;
    const cv = document.createElement("canvas");
    cv.width = w; cv.height = h;
    const ctx = cv.getContext("2d");
    ctx.drawImage(img, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h).data;
    const base = [d[0], d[1], d[2]];
    let total = 0, diff = 0;
    for (let i = 0; i < d.length; i += 4 * 7) {
      total++;
      if (Math.abs(d[i] - base[0]) + Math.abs(d[i + 1] - base[1]) + Math.abs(d[i + 2] - base[2]) > 18) diff++;
    }
    return total > 0 && (diff * 100 / total) >= 3;
  } catch (e) { return true; }   // cannot decode it here: do not throw away a real picture
}

/* A capture can arrive as several slices of one page, joined in reading order: a slice can
   never be too big for the phone, and each slice is its own picture rather than one squashed
   strip. One slice behaves exactly as before. */
/* Page captures live on a server, not on his phone: each slice is uploaded as it is drawn and
   only its address is kept, so a long page never fills his storage and an image stays in the
   chat until he deletes it himself. Storage is loaded on demand: if it cannot load, the capture
   still reaches him as an ordinary picture instead of taking the whole app down with it. */
let _st;
async function storageMod() {
  if (_st !== undefined) return _st;
  try { _st = await import("https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js"); }
  catch (e) { console.warn("storage", e.message); _st = false; }
  return _st;
}
async function uploadShot(b64, key) {
  const m = await storageMod();
  if (!m) return "";
  try {
    const st = m.getStorage(app);
    const name = "shots/" + String(key || "chat") + "/" + now().toString(36) + Math.random().toString(36).slice(2, 6) + ".jpg";
    const r = m.ref(st, name);
    await m.uploadString(r, b64, "base64", { contentType: "image/jpeg" });
    return (await m.getDownloadURL(r)) || "";
  } catch (e) { console.warn("upload", e.message); return ""; }
}
/* Deleting the message deletes its picture: nothing else on the server is ever swept. */
async function dropShot(url) {
  try {
    const m = await storageMod();
    if (!m) return;
    const path = decodeURIComponent(String(url).split("/o/")[1] || "").split("?")[0];
    if (!path) return;
    await m.deleteObject(m.ref(m.getStorage(app), path));
  } catch (e) { console.warn("drop", e.message); }
}

async function addShots(raw) {
  const s = String(raw || "");
  if (!s) return "";
  const parts = s.indexOf("\u0001") >= 0 ? s.split("\u0001") : [s];
  let first = "";
  for (const part of parts) {
    // Uploaded one at a time: the phone holds one slice, the server holds the page.
    const url = await uploadShot(part, S.thread || "chat");
    const id = await addShot(part, url);
    if (!first && id) first = id;
  }
  return first;
}

async function addShot(b64, url) {
  try {
    const s0 = String(b64 || "");
    // Nothing worth a bubble: an empty string, a stub, or bytes that are not an image at all.
    if (s0.length < 2000) return "";
    const bin = atob(s0);
    if (bin.length < 1500) return "";
    const b0 = bin.charCodeAt(0), b1 = bin.charCodeAt(1);
    const jpeg = b0 === 0xff && b1 === 0xd8;
    const png = b0 === 0x89 && b1 === 0x50;
    if (!jpeg && !png) return "";
    // A frame with nothing in it (a page that never painted) is not a picture of anything.
    if (!(await shotHasContent("data:image/jpeg;base64," + s0))) return "";
    const bin2 = atob(s0);
    const arr = new Uint8Array(bin2.length);
    for (let i = 0; i < bin2.length; i++) arr[i] = bin2.charCodeAt(i);
    const blob = new Blob([arr], { type: "image/jpeg" });
    const id = nid();
    // With a server address the picture is not copied into the message: the bubble reads it from
  // there, which keeps the message small and the picture out of his storage.
  const rec = { id, role: "ai", ts: now(), text: "", threadId: S.thread || null,
    media: url ? { kind: "image", mime: "image/jpeg", size: blob.size, url }
               : { kind: "image", mime: "image/jpeg", size: blob.size, thumb: "data:image/jpeg;base64," + s0 } };
    await idb.put(id, blob);
    S.msgs.push(rec);
    render();
    await setDoc(doc(S.db, ...msgPath(), "messages", id), rec);
    return id;
  } catch (e) { console.warn("shot", e.message); return ""; }
}


/* A failure the person can act on, never the raw exception text. */
function aiFailLine(err) {
  const m = String(err || "");
  if (/403|forbidden/i.test(m)) return "الحساب ده مش مسموح له يستخدم المساعد. لو ده حسابك، كلّم صاحب التطبيق.";
  if (/Failed to fetch|NetworkError|network|offline/i.test(m)) return "النت واقع عندي دلوقتي. الرسالة محفوظة، ابعت تاني لما النت يرجع.";
  if (/401|429|quota/i.test(m)) return "المساعد مشغول شوية. جرّب تبعت تاني بعد دقيقة.";
  return "مش قادر أرد دلوقتي. جرّب تبعتها تاني.";
}

/* A feed URL is not a source he can open: it is an endpoint. Google News RSS links are dropped,
   and a "المصدر:" line left with nothing in it goes with them. */
/* The context the model is given is not part of the answer. The bracketed app lines, the page
   text and the picture annotation are model input only: if the model quotes them back, they are
   cut before the bubble is written. */
function stripContext(text) {
  const raw = String(text || "");
  const drop = (line) => {
    const l = String(line || "");
    if (!l.trim()) return false;
    if (/\[\s*من التطبيق/.test(l) || /حقيقة من التطبيق/.test(l)) return true;
    if (/^\s*\[[^\]]*\]\s*$/.test(l)) return true;
    if (/دي صورة|بصوّر|بصور |جاري الضغط|جاري الفتح|جاري التنفيذ|بسجّل|بسجل الدخول|فحصت |ونص الصفحة|دي صورة الصفحة/.test(l)) return true;
    if (/^\s*(?:📷|📱)/.test(l)) return true;
    if (/^\s*الدخول على .+(?:شغال|مانجحش)\.?\s*$/.test(l)) return true;
    return false;
  };
  const kept = raw.split("\n").filter((l) => !drop(l)).join("\n");
  let out = kept.replace(/[ \t]{2,}/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  // Anything he told the assistant about himself is stored, not printed.
  const mem = /<remember>([\s\S]{1,240}?)<\/remember>/i.exec(out);
  if (mem) { rememberFact(mem[1]); out = out.replace(mem[0], "").replace(/\n{3,}/g, "\n\n").trim(); }
  // A caption is never posted for a picture that is not there: if the model had nothing of its
  // own to say, this turn says nothing and the picture (if one landed) is the message.
  if (!out) return "";
  // A sign-in is only ever called successful by the app's own verdict. If the model claims one
  // without that line behind it, the claim is replaced with the honest sentence.
  if (/(الدخول[^\n]{0,120}نجح|تم\s*(?:تسجيل\s*)?الدخول|اتسجلت|سجلت\s*الدخول|سجلت\s*بياناتك)/.test(out)) {
    let ok = false;
    try { const v = PGV && PGV.said; ok = !!(v && v.kind === "signedin" && now() - v.at < 120000); } catch (e) {}
    if (!ok) out = out.replace(/[^\n]*(?:الدخول[^\n]{0,120}نجح|تم\s*(?:تسجيل\s*)?الدخول|اتسجلت|سجلت\s*الدخول|سجلت\s*بياناتك)[^\n]*/g,
      "مش متأكد إن الدخول نجح — التطبيق بيقولي لما يتأكد.");
  }
  return out;
}

function shortReply(text, max) {
  const t = String(text || "").trim();
  const n = max || 220;
  if (t.length <= n) return t;
  const cut = t.slice(0, n);
  const end = Math.max(cut.lastIndexOf("."), cut.lastIndexOf("؟"), cut.lastIndexOf("!"), cut.lastIndexOf("\n"));
  return (end > 60 ? cut.slice(0, end + 1) : cut.trim() + "…").trim();
}

function cleanSources(text) {
  let out = String(text || "");
  out = out.replace(/https?:\/\/news\.google\.com\/rss\/(?:articles\/)?[^\s)\]]+/gi, "");
  out = out.replace(/https?:\/\/[^\s)\]]*\/rss\/[^\s)\]]+/gi, "");
  out = out.split("\n").filter((l) => !/^\s*(?:المصدر|المصادر|Source)\s*:\s*$/i.test(l.trim())).join("\n");
  out = out.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  return out;
}

async function aiReply(job) {
  // The page action for this very message failed: the app already said so in one line, and the
  // model has nothing to add. Letting it answer is how it came to describe a click that never
  // happened.
  try {
    const said = String(job && job.text || "").trim();
    if (PG.dead && said && said === PG.dead.text && now() - PG.dead.ts < 60000) return;
    if (PG.done && said && said === PG.done.text && now() - PG.done.at < 60000) return;
  } catch (e) {}
  const idx = S.msgs.findIndex((m) => m.id === job.msgId);
  const upto = idx >= 0 ? S.msgs.slice(0, idx + 1) : S.msgs.slice();
  const hist = upto.filter((m) => (m.text && m.text.trim()) || (m.media && m.media.kind === "image")).slice(-24);
  const contents = [];
  for (const m of hist) {
    const parts = [];
    if (m.media && m.media.kind === "image" && m.id === job.imgId) {
      const blob = await idb.get(m.id);
      if (blob) {
        const d = await downscale(new File([blob], "i.jpg", { type: blob.type || "image/jpeg" }), 1024).catch(() => null);
        if (d) parts.push({ inline_data: { mime_type: "image/jpeg", data: d.b64 } });
      }
    }
    if (m.text && m.text.trim()) parts.push({ text: m.text });
    if (parts.length) contents.push({ role: m.role === "user" ? "user" : "model", parts });
  }
  if (job.audioId) {
    const blob = await idb.get(job.audioId);
    if (blob) {
      const b64 = await blobToB64(blob);
      const last = contents[contents.length - 1];
      if (last && last.role === "user") last.parts.push({ inline_data: { mime_type: blob.type || "audio/webm", data: b64 } });
      else contents.push({ role: "user", parts: [{ text: "فويس نوت" }, { inline_data: { mime_type: blob.type || "audio/webm", data: b64 } }] });
    }
  }
  if (!contents.length) contents.push({ role: "user", parts: [{ text: "سلام" }] });

  const lastText = job.text || "";
  const tools = [];
  if (/https?:\/\/|www\./i.test(lastText)) tools.push({ url_context: {} });

  const aiId = nid();
  const rec = { id: aiId, role: "ai", ts: now(), text: "", threadId: job.threadId || null, for: job.msgId };
  S.msgs.push(rec);
  S.states[job.msgId] = "read"; saveStates(); render();
  let created = false, acc = "", lastWrite = 0;

  const flush = async (force) => {
    if (!force && now() - lastWrite < 600) return;
    lastWrite = now();
    try {
      if (!created) { await setDoc(doc(S.db, ...msgPath(), "messages", aiId), { ...rec, text: acc }); created = true; }
      else await updateDoc(doc(S.db, ...msgPath(), "messages", aiId), { text: acc });
    } catch (e) { console.warn("ai write", e.message); }
  };

  let ok = false, err = "", serverMsg = "";
  // One quiet retry before he ever sees a failure line: a deploy in the middle of the day or a
  // dropped connection should cost him a second, not the answer. Two attempts, then the truth.
  for (let attempt = 0; attempt < 2 && !ok; attempt++) {
    if (attempt) {
      acc = ""; rec.text = ""; err = ""; serverMsg = ""; created = false;
      try { render(); } catch (e) {}
      await new Promise((r) => setTimeout(r, 900));
    }
    // First choice: the bot's own backend, so app and Telegram share one assistant and one key.
    try {
      const payload = {
        client: "app",
        messages: hist.map((m) => {
          if (m.role === "sys") {
            // The app's own report: the one source of truth about what happened on the phone.
            return { role: "user", text: "[من التطبيق — حقيقة من التطبيق نفسه، مش كلام المستخدم] " + (m.text || "") };
          }
          return {
            role: m.role === "user" ? "user" : "ai",
            text: m.q && m.q.text ? '[الرسالة اللي برد عليها: "' + m.q.text + '"]\n' + (m.text || "") : (m.text || "")
          };
        })
      };
      // Model-only context for this turn: sent with it, never stored, never drawn, never exported.
      if (job.context) payload.messages.push({ role: "user", text: String(job.context) });
      // What is in the vault, so it can say what exists instead of guessing or asking him twice.
      const planctx = pagePlanContext();
      if (planctx) payload.messages.push({ role: "user", text: planctx });
      // The page the app is holding right now. Asked «شايف إيه قدامك», it answers about this page —
      // never about his phone's screen, which it does not use.
      try {
        if (PG && (PG.url || PG.text)) {
          payload.messages.push({ role: 'user', text: '[الصفحة اللي التطبيق فاتحها دلوقتي — ' + String(PG.url || '') +
            (PG.title ? ' — ' + String(PG.title) : '') +
            (PG.text ? '\nنص منها: ' + String(PG.text).slice(0, 1500) : '') +
            (PG.els ? '\nعناصر تقدر تدوس عليها: ' + String(PG.els).replace(/\n/g, ' | ').slice(0, 600) : '') + ']' });
        }
      } catch (e) {}
      const vctx = vaultContext();
      if (vctx) payload.messages.push({ role: "user", text: vctx });
      // The device's own clock, so a turn composed elsewhere never guesses the date.
      const tctx = nowContext();
      if (tctx) payload.messages.push({ role: "user", text: tctx });
      const pctx = profileContext();
      if (pctx) payload.messages.push({ role: "user", text: pctx });
      payload.now = Date.now();
      // The app already opened the page and acted on it: the server has nothing to do on the web.
      if (job.paged) payload.paged = true;
      try { if (S.user) payload.token = await S.user.getIdToken(); } catch (e) {}
      if (job.imgId) {
        const blob = await idb.get(job.imgId);
        if (blob) {
          const d = await downscale(new File([blob], "i.jpg", { type: blob.type || "image/jpeg" }), 1024).catch(() => null);
          if (d) { payload.image = d.b64; payload.imageMime = "image/jpeg"; }
        }
      }
      if (job.audioId) {
        const ab = await idb.get(job.audioId);
        if (ab) { payload.audio = await blobToB64(ab); payload.audioMime = (ab.type || "audio/webm").split(";")[0]; }
      }
      const r = await fetch("https://ayoub-ai-wa.vercel.app/api/appchat", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify(payload), signal: AbortSignal.timeout(45000)
      });
      if (r.ok && r.body) {
        const reader = r.body.getReader();
        const dec = new TextDecoder();
        let buf = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          const lines = buf.split("\n");
          buf = lines.pop() || "";
          for (const l of lines) {
            if (!l.startsWith("data:")) continue;
            try {
              const j = JSON.parse(l.slice(5));
              if (j.t) { acc += j.t; rec.text = stripContext(acc); render(); flush(false); }
              if (j.shot && !job.paged) addShots(j.shot);
              if (j.done) ok = true;
              if (j.error) err = j.msg || "خطأ";
            } catch (e) {}
          }
        }
        if (!acc.trim()) ok = false;
      } else {
        let j = null;
        try { j = await r.json(); } catch (e) {}
        const code = (j && j.error) || "";
        serverMsg = (j && j.msg) || "";
        err = serverMsg || ("HTTP " + r.status);
        // The session ran out, not the account: refresh the token once and try again, and if that
        // still fails, put the sign-in screen back instead of leaving him stuck in a dead chat.
        if ((r.status === 401 || code === "auth") && S.user) {
          let fresh = "";
          try { fresh = await S.user.getIdToken(true); } catch (e) {}
          if (fresh) {
            payload.token = fresh;
            try {
              const r2 = await fetch("https://ayoub-ai-wa.vercel.app/api/appchat", {
                method: "POST", headers: { "content-type": "application/json" },
                body: JSON.stringify(payload), signal: AbortSignal.timeout(45000)
              });
              if (r2.ok && r2.body) {
                const rd = r2.body.getReader();
                const dec2 = new TextDecoder();
                let buf2 = "";
                while (true) {
                  const { done, value } = await rd.read();
                  if (done) break;
                  buf2 += dec2.decode(value, { stream: true });
                  const lines = buf2.split("\n");
                  buf2 = lines.pop() || "";
                  for (const l of lines) {
                    if (!l.startsWith("data:")) continue;
                    try {
                      const jj = JSON.parse(l.slice(5));
                      if (jj.t) { acc += jj.t; rec.text = stripContext(acc); render(); flush(false); }
                      if (jj.shot && !job.paged) addShots(jj.shot);
                      if (jj.done) ok = true;
                      if (jj.error) err = jj.msg || "خطأ";
                    } catch (e) {}
                  }
                }
                if (!acc.trim()) ok = false;
                if (ok) serverMsg = "";
              }
            } catch (e) {}
          }
        }
        if (!ok && (r.status === 401 || code === "auth")) {
          try { $("gate").hidden = false; } catch (e) {}
        }
        // A refusal or a limit is the server's final word: do not fall back to the key path.
      }
    } catch (e) { err = e.message || String(e); }
    if (ok || (acc && acc.trim())) break;
    // A refusal, a spent limit or a sign-in problem is final: do not hammer it a second time.
    if (/403|forbidden|401|429|quota/i.test(String(err || serverMsg || ""))) break;
  }

  // The assistant answers only through the backend now: the app carries no model key, so
  // nothing a signed-in person can read leads to one. A dead backend is visible; a stolen key is not.
  if (!ok) {
    S.msgs = S.msgs.filter((m) => m.id !== aiId);
    render();
    await aiSay(serverMsg || aiFailLine(err));
    throw new Error(err || "مش قادر أوصل للمساعد");
  }
  acc = cleanSources(acc);
  acc = stripContext(acc);
  if (job.imgId) acc = shortReply(acc, 220);
  if (!acc.trim()) acc = job.imgId ? "دي الصورة اللي وصلتني." : "مفيش رد جاي. جرّب تبعتها تاني.";
  // One answer, one bubble: an identical reply right after another is the same answer arriving
  // twice, not a second thought.
  const prevAi = [...S.msgs].reverse().find((m) => m.role === "ai" && m.id !== aiId && String(m.text || "").trim());
  if (prevAi && String(prevAi.text || "").trim() === acc.trim() && now() - (prevAi.ts || 0) < 90000) {
    S.msgs = S.msgs.filter((m) => m.id !== aiId);
    render();
    S.states[job.msgId] = "answered"; saveStates();
    return;
  }
  rec.text = acc;
  await flush(true);
  S.states[job.msgId] = "answered"; saveStates();
  // He asked for a voice note, so the same answer also arrives as audio he can play, with the
  // words underneath. Made by the phone itself, so nothing is paid and nothing leaves the device.
  try { maybeSpeakReply(acc, aiId, job.text || ""); } catch (e) { console.warn("speak", e.message); }
  // Signing in is handled before the model is asked (see maybeSiteSignInNow), so nothing here
  // touches it. This line used to read a variable that only exists in send(), which threw after
  // every single answer: the bubble said "not delivered" and a retry gave him a second answer.
  const th = job.threadId;
  if (th) {
    const t = { ...(threadMeta(th) || { anchorId: th, count: 0, createdTs: now() }) };
    t.count = (t.count || 0) + 1;
    t.lastTs = now();
    await saveMeta({ threads: { ...(S.meta.threads || {}), [th]: t } });
    maybeNameThreads();
  }
  notifyIfHidden(acc);
}

/* ---------- thread naming (1-3 words + icon) ---------- */
const ICONS = ["💡", "📚", "🧠", "🛠️", "✈️", "🎯", "💬", "🎨", "📈", "🏠"];
let naming = false;
async function maybeNameThreads() {
  if (naming) return;
  const pendingThreads = Object.keys(S.meta.threads || {}).filter((id) => {
    const t = S.meta.threads[id];
    return !t.title && S.msgs.filter((m) => m.threadId === id && m.role === "ai").length >= 3;
  });
  if (!pendingThreads.length) return;
  naming = true;
  try {
    for (const id of pendingThreads.slice(0, 2)) {
      const ms = S.msgs.filter((m) => m.id === id || m.threadId === id).slice(-8);
      let got = null;
      try {
        const payload = { name: true, messages: ms.map((m) => ({ role: m.role === "user" ? "user" : "ai", text: m.text || "" })) };
        try { if (S.user) payload.token = await S.user.getIdToken(); } catch (e) {}
        const r = await fetch("https://ayoub-ai-wa.vercel.app/api/appchat", {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify(payload), signal: AbortSignal.timeout(15000)
        });
        if (r.ok) got = await r.json();
      } catch (e) {}
      if (got && got.title) {
        const t = { ...(threadMeta(id) || {}), title: String(got.title).trim().slice(0, 40), icon: ICONS.includes(got.icon) ? got.icon : "💬" };
        await saveMeta({ threads: { ...(S.meta.threads || {}), [id]: t } });
        render();
      }
    }
  } finally { naming = false; }
}

// The topic row counts the messages that are actually there, not a stored tally: a counter
// drifts when a message is deleted or two devices count the same one.
function threadMsgCount(id, anchorId) {
  return S.msgs.filter((m) => m.threadId === id || (anchorId && m.id === anchorId)).length;
}
function countLine(n) {
  if (!n) return "مفيش رسايل";
  return n === 1 ? "رسالة واحدة" : n === 2 ? "رسالتين" : n + " رسائل";
}

/* ---------- topics ---------- */
function openTopics() {
  const threads = Object.keys(S.meta.threads || {}).map((id) => ({ id, ...S.meta.threads[id] }))
    .filter((t) => t.title)
    .sort((a, b) => (b.lastTs || b.createdTs || 0) - (a.lastTs || a.createdTs || 0));
  const body = threads.length
    ? '<input class="search" id="tq" placeholder="ابحث في أسماء المواضيع">' +
      '<div class="tlist" id="tlist">' + threads.map((t) =>
        '<button class="trow" data-t="' + t.id + '"><span class="tico">' + esc(t.icon || "💬") + '</span><span class="tt"><span class="tn">' + esc(t.title) + '</span><span class="td">' + countLine(threadMsgCount(t.id, t.anchorId)) + "</span></span></button>").join("") + "</div>"
    : '<div class="empty">لسه مفيش مواضيع بأسماء. أي ثريد بيفتح من رسالة، وبعد كام رد بسميه وأحط له أيقونة.</div>';
  sheet("المواضيع", body);
  const q = $("tq");
  if (q) q.oninput = () => {
    const v = q.value.trim();
    for (const row of $("tlist").children) row.style.display = !v || row.textContent.includes(v) ? "" : "none";
  };
  for (const b of document.querySelectorAll("[data-t]")) b.onclick = () => { closeSheet(); openThread(b.dataset.t); };
}

function openThread(id) { S.thread = id; render(); $("inp").focus(); }
function closeThread() { S.thread = null; render(); }

/* ---------- drafts ---------- */
async function useAsDraft(id) {
  const m = S.msgs.find((x) => x.id === id);
  if (!m) return;
  const d = draftOf(m) || m.text;
  await saveMeta({ draft: { text: d, fromId: id, edited: false } });
  paintDraftBar();
  toast("بقت مسودة. عدّلها وابعت، والتعديلات هتوصل مع رسالتك.");
}
function copyDraft() {
  const d = S.meta.draft;
  if (d && d.text) { navigator.clipboard.writeText(d.text).then(() => toast("اتنسخت")).catch(() => toast("مش قادر أنسخ")); }
}
async function editDraft() {
  const d = S.meta.draft;
  if (!d) return;
  $("inp").value = d.text;
  autoGrow();
  await saveMeta({ draft: { ...d, edited: true } });
  paintDraftBar();
  $("inp").focus();
}
/* ---------- sheets ---------- */
function sheet(title, body) {
  const ov = $("ov");
  $("sheet").innerHTML = '<h3><span>' + esc(title) + '</span><button class="x" data-close aria-label="إغلاق">✕</button></h3>' + body;
  ov.classList.add("on");
  for (const b of $("sheet").querySelectorAll("[data-close]")) b.onclick = closeSheet;
}
function closeSheet() { $("ov").classList.remove("on"); }
$("ov").addEventListener("click", (e) => { if (e.target.id === "ov") closeSheet(); });

function sw(on) { return '<span class="switch' + (on ? " on" : "") + '"><i></i></span>'; }

/* ---------- settings ---------- */
function openSettings() {
  const st = settings();
  const rows = [
    ["contact", "📞", "طرق التواصل", st.phone || st.email || "رقمك وإيميلك"],
    ["account", "👤", "حسابك", st.name || (S.user && S.user.displayName) || "من غير اسم"],
    ["privacy", "🔒", "الخصوصية", ""],
    ["connectors", "🔗", "الموصلات", isWrapper ? "جهات الاتصال والتقويم والموقع" : "في التطبيق بس"],
    ["vault", "🗄️", "الخزنة", isWrapper ? "" : "من تيليجرام"],
    ["notify", "🔔", "الإشعارات", Notification && Notification.permission === "granted" ? "شغالة" : "مقفولة"],
    ["serverpages", "🌐", "التصفح على السيرفر", serverPagesOn() ? "شغال — السيرفر بيفتح ويدوس" : "مقفول — الموبايل بيعملها"],
    ["theme", "🎨", "المظهر", { system: "System", light: "Light", dark: "Dark" }[st.theme || "system"]],
    ["files", "📁", "الملفات", ""],
    ["signout", "🚪", "تسجيل الخروج", ""]
  ];
  const body = rows.map(([k, ic, name, sub]) =>
    '<button class="srow' + (k === "signout" ? " danger" : "") + '" data-s="' + k + '"><span class="ic">' + ic + '</span><span><span>' + name + "</span>" + (sub ? '<span class="sub">' + esc(sub) + "</span>" : "") + '</span><span class="chev">›</span></button>'
  ).join("");
  sheet("الإعدادات", body);
  for (const b of $("sheet").querySelectorAll("[data-s]")) b.onclick = () => settingsGo(b.dataset.s);
}

/* The switch, in his hands: server-side browsing is the default because clicking is more
   reliable there, and the on-device loop stays one tap away. */
function sheetServerPages() {
  const on = serverPagesOn();
  sheet("التصفح على السيرفر",
    '<div class="empty">السيرفر بيفتح الصفحة ويدوس على الزرار ويشوف الصفحة اتغيرت ولا لأ، وبيبعتلك النتيجة والصورة. لو قفلته، الموبايل هو اللي بيعملها.</div>' +
    '<button class="srow" id="spSw"><span class="ic">🌐</span><span>التصفح على السيرفر</span>' + sw(on) + '</button>');
  $("spSw").onclick = async () => {
    await saveMeta({ settings: { ...settings(), serverPages: !on } });
    sheetServerPages();
  };
}

/* When the app comes up, say it once if the service is off. */
try {
  if (typeof onAuthStateChanged === "function") {
    let accDone = false;
    const accOnce = () => { if (accDone) return; accDone = true; setTimeout(() => { try { accPrompt(); } catch (e) {} }, 4000); };
    try { setTimeout(accOnce, 6000); } catch (e) {}
  }
} catch (e) {}

function settingsGo(k) {
  if (k === "account") return sheetAccount();
  if (k === "contact") return sheetContact();
  if (k === "privacy") return sheetPrivacy();
  if (k === "connectors") return sheetConnectors();
  if (k === "vault") return sheetVault();
  if (k === "notify") return sheetNotify();
  if (k === "serverpages") return sheetServerPages();
  if (k === "theme") return sheetTheme();
  if (k === "files") return sheetFiles();
  if (k === "signout") return sheetSignOut();
}

function sheetAccount() {
  const st = settings();
  const body =
    '<label class="field"><span>الاسم</span><input id="acName" value="' + esc(st.name || (S.user && S.user.displayName) || "") + '" placeholder="اسمك"></label>' +
    '<label class="field"><span>الرقم</span><input id="acPhone" inputmode="tel" value="' + esc(st.phone || "") + '" placeholder="+20..."></label>' +
    '<label class="field"><span>الإيميل</span><input id="acEmail" type="email" value="' + esc(st.email || (S.user && S.user.email) || "") + '" placeholder="you@mail.com"></label>' +
    '<div class="srow"><span class="ic">🔐</span><span>Secure sign-in<span class="sub">' + (S.user && !S.user.isAnonymous ? "داخل بحساب جوجل" : isWrapper ? "من غير حساب في نسخة الأندرويد" : "من غير حساب") + '</span></span></div>' +
    '<button class="srow" id="acSave"><span class="ic">✅</span><span>حفظ</span></button>';
  sheet("حسابك", body);
  $("acSave").onclick = async () => {
    const name = $("acName").value.trim();
    await saveMeta({ settings: { ...settings(), name, phone: $("acPhone").value.trim(), email: $("acEmail").value.trim() } });
    if (S.user && name && !isWrapper) { try { await updateProfile(S.user, { displayName: name }); } catch (e) {} }
    paintHeader(); closeSheet(); toast("اتحفظ");
  };
}

function sheetContact() {
  const st = settings();
  const body =
    '<div class="srow"><span class="ic">📱</span><span>الرقم<span class="sub">' + esc(st.phone || "مش متسجل") + "</span></span></div>" +
    '<div class="srow"><span class="ic">✉️</span><span>الإيميل<span class="sub">' + esc(st.email || (S.user && S.user.email) || "مش متسجل") + "</span></span></div>" +
    '<div class="empty">طرق التواصل بتتعدل من حسابك.</div>';
  sheet("طرق التواصل", body);
}

function sheetTheme() {
  const t = settings().theme || "system";
  const body = '<div class="seg" id="thSeg">' +
    ["system", "light", "dark"].map((k) => '<button data-th="' + k + '" class="' + (t === k ? "on" : "") + '">' + { system: "حسب النظام", light: "فاتح", dark: "غامق" }[k] + "</button>").join("") +
    '</div><div class="empty">الاختيار على الموبايل ده بس.</div>';
  sheet("المظهر", body);
  for (const b of $("thSeg").children) b.onclick = async () => {
    await saveMeta({ settings: { ...settings(), theme: b.dataset.th } });
    applyTheme();
    for (const x of $("thSeg").children) x.classList.toggle("on", x === b);
  };
}

function sheetPrivacy() {
  const st = settings();
  const body =
    '<button class="srow" id="pvTrain"><span class="ic">🧪</span><span>مفتاح تدريب الموديل<span class="sub">لو مقفول، محادثاتك مش بتستخدم في التدريب</span></span>' + sw(st.training !== false) + "</button>" +
    '<button class="srow" id="pvFind"><span class="ic">🔎</span><span>مين يقدر يلاقيك برقمك<span class="sub">' + (st.findable === false ? "مقفول" : "أي حد عنده رقمك") + "</span></span>" + sw(st.findable !== false) + "</button>" +
    '<button class="srow danger" id="pvExt"><span class="ic">🧹</span><span>حذف البيانات الخارجية<span class="sub">بيانات الموصلات المحفوظة على الجهاز</span></span></button>' +
    '<button class="srow danger" id="pvSite"><span class="ic">🧽</span><span>حذف بيانات الموقع<span class="sub">الكاش والمسودات والإعدادات على الجهاز ده</span></span></button>' +
    '<button class="srow danger" id="pvAcc"><span class="ic">🗑️</span><span>حذف الحساب<span class="sub">بيمسح الشات والثريدات نهائيًا</span></span></button>';
  sheet("الخصوصية", body);
  $("pvTrain").onclick = async () => { const v = !(settings().training !== false); await saveMeta({ settings: { ...settings(), training: v } }); sheetPrivacy(); };
  $("pvFind").onclick = async () => { const v = settings().findable === false; await saveMeta({ settings: { ...settings(), findable: v } }); sheetPrivacy(); };
  $("pvExt").onclick = async () => { await clearLocal(); toast("اتمسحت البيانات الخارجية"); };
  $("pvSite").onclick = async () => { await clearLocal(); toast("اتمسحت بيانات الموقع"); };
  $("pvAcc").onclick = () => {
    sheet("حذف الحساب", '<div class="empty">ده بيمسح كل رسايلك وثريداتك من الحساب نهائيًا.</div><button class="srow danger" id="delYes"><span class="ic">🗑️</span><span>امسح كل حاجة</span></button>');
    $("delYes").onclick = async () => {
      try {
        const docs = await getDocs(msgsCol());
        const b = writeBatch(S.db);
        docs.forEach((d) => b.delete(d.ref));
        b.delete(doc(S.db, ...msgPath()));
        await b.commit();
        S.msgs = []; S.meta = { threads: {}, settings: {}, draft: null };
        localStorage.clear();
        render(); closeSheet(); toast("اتمسح");
      } catch (e) { toast(errAr(e)); }
    };
  };
}

async function clearLocal() {
  try { localStorage.removeItem("ay_states"); localStorage.removeItem("ay_pending"); } catch (e) {}
  try { const db = await idb.db(); const tx = db.transaction("media", "readwrite"); tx.objectStore("media").clear(); } catch (e) {}
  try { if ("caches" in window) { const ks = await caches.keys(); await Promise.all(ks.map((k) => caches.delete(k))); } } catch (e) {}
}

function sheetConnectors() { openConnectors(); }

function sheetVault() { openVault(); }

function sheetFiles() {
  const items = S.msgs.filter((m) => m.media).slice().reverse();
  const body = items.length
    ? '<input class="search" id="fq" placeholder="ابحث في الملفات"><div class="tlist" id="flist">' + items.map((m) =>
        '<button class="trow" data-f="' + m.id + '"><span class="tico">' + (m.media.kind === "image" ? "🖼️" : m.media.kind === "audio" ? "🎤" : m.media.kind === "video" ? "🎬" : "📎") + '</span><span class="tt"><span class="tn">' + esc(m.media.name || (m.media.kind === "image" ? "صورة" : "ملف")) + '</span><span class="td">' + fmtD(m.ts) + " · " + bytes(m.media.size || 0) + "</span></span></button>").join("") + "</div>"
    : '<div class="empty">مفيش ملفات لسه.</div>';
  sheet("الملفات", body);
  const q = $("fq");
  if (q) q.oninput = () => { const v = q.value.trim(); for (const r of $("flist").children) r.style.display = !v || r.textContent.includes(v) ? "" : "none"; };
  for (const b of document.querySelectorAll("[data-f]")) b.onclick = async () => {
    const blob = await idb.get(b.dataset.f);
    if (!blob) return toast("الملف على الجهاز اللي اتبعت منه بس");
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = (S.msgs.find((m) => m.id === b.dataset.f)?.media?.name) || "file";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
}

function sheetSignOut() {
  const body = '<div class="empty">تسجيل الخروج بيقفل الشات على الجهاز ده. حسابك وشاتنا بيفضلوا زي ما هما، وترجع تدخل تاني.</div>' +
    '<button class="srow danger" id="soYes"><span class="ic">🚪</span><span>تسجيل الخروج</span></button>';
  sheet("تسجيل الخروج", body);
  $("soYes").onclick = async () => {
    try { await signOut(S.auth); } catch (e) {}
    closeSheet();
    $("gate").hidden = false;
    toast("خرجت. تقدر تدخل تاني");
  };
}

/* ---------- message actions ---------- */
const QUICK = ["❤️", "😂", "👍", "😮", "😢", "🔥", "🙏"];

function actionSheet(id) {
  const m = S.msgs.find((x) => x.id === id);
  if (!m) return;
  const mine = m.reactions || {};
  const body =
    '<div class="reactrow">' + QUICK.map((e) => '<button data-r="' + e + '">' + (mine[e] ? "✅" : e) + "</button>").join("") + "</div>" +
    '<div class="acts">' +
    '<button data-a="emoji">🙂 أي إيموجي</button>' +
    '<button data-a="copy">📋 Copy</button>' +
    '<button data-a="share">↗️ Share</button>' +
    '<button data-a="reply">💬 Reply</button>' +
    (m.role === "ai" ? '<button data-a="draft">📝 استخدمها كمسودة</button>' : "") +
    (m.role === "user" ? '<button data-a="retry2">🔁 ابعت تاني</button>' : "") +
    "</div>";
  sheet("الرسالة", body);
  const sh = $("sheet");
  for (const b of sh.querySelectorAll("[data-r]")) b.onclick = () => { toggleReaction(id, b.dataset.r); closeSheet(); };
  for (const b of sh.querySelectorAll("[data-a]")) b.onclick = () => {
    const a = b.dataset.a;
    closeSheet();
    if (a === "emoji") pickEmoji(id);
    if (a === "copy") navigator.clipboard.writeText(m.text || "").then(() => toast("اتنسخت")).catch(() => toast("مش قادر أنسخ"));
    if (a === "share") shareMsg(m);
    if (a === "reply") startThread(id);
    if (a === "draft") useAsDraft(id);
    if (a === "retry2") retryMsg(id);
  };
}

function showPill(row) {
  const pill = $("pill");
  const id = row.dataset.i;
  pill.innerHTML = QUICK.map((e) => '<button data-pr="' + e + '">' + e + "</button>").join("") + '<button class="more" data-pr="more">⋯</button>';
  const r = row.getBoundingClientRect();
  pill.hidden = false;
  const w = pill.offsetWidth || 300;
  const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
  pill.style.left = left + "px";
  pill.style.top = Math.max(60, r.top - 46) + "px";
  const close = (ev) => { if (!pill.contains(ev.target)) { pill.hidden = true; document.removeEventListener("pointerdown", close); } };
  setTimeout(() => document.addEventListener("pointerdown", close), 10);
  for (const b of pill.querySelectorAll("[data-pr]")) b.onclick = () => {
    pill.hidden = true;
    if (b.dataset.pr === "more") actionSheet(id); else toggleReaction(id, b.dataset.pr);
  };
}

function pickEmoji(id) {
  const list = ["😀", "😁", "🥰", "😎", "🤔", "😴", "😭", "😡", "🤯", "🥳", "👏", "💪", "🙌", "✨", "💯", "🎉", "☕", "🌙", "⭐", "🍀"];
  sheet("أي إيموجي", '<div class="reactrow" style="flex-wrap:wrap">' + list.map((e) => '<button data-e="' + e + '">' + e + "</button>").join("") + "</div>");
  for (const b of $("sheet").querySelectorAll("[data-e]")) b.onclick = () => { toggleReaction(id, b.dataset.e); closeSheet(); };
}

async function toggleReaction(id, emoji) {
  const m = S.msgs.find((x) => x.id === id);
  if (!m) return;
  const reactions = { ...(m.reactions || {}) };
  if (reactions[emoji]) delete reactions[emoji]; else reactions[emoji] = "me";
  m.reactions = reactions;
  render();
  try { await updateDoc(doc(S.db, ...msgPath(), "messages", id), { reactions }); } catch (e) { console.warn("react", e.message); }
}

async function shareMsg(m) {
  const text = m.text || "";
  try {
    if (navigator.share) await navigator.share({ text });
    else { await navigator.clipboard.writeText(text); toast("اتنسخ بدل المشاركة"); }
  } catch (e) {}
}

function startThread(id) {
  const anchor = S.msgs.find((x) => x.id === id);
  if (!anchor) return;
  const tid = anchor.threadId || anchor.id;
  if (!threadMeta(tid)) saveMeta({ threads: { ...(S.meta.threads || {}), [tid]: { anchorId: tid, count: 0, createdTs: now(), lastTs: now() } } });
  openThread(tid);
  toast("انت في ثريد الرسالة. اقفل الـ✕ ترجع للشات.");
}
/* ---------- notifications ---------- */
function notifAllowed() { return typeof Notification !== "undefined" && Notification.permission === "granted"; }

function paintNotifBanner() {
  const b = $("bannerNotif");
  let hide = false;
  try { hide = (+localStorage.getItem("ay_notif_x") || 0) + 7 * 864e5 > now(); } catch (e) {}
  b.hidden = notifAllowed() || hide;
}

async function notifyIfHidden(text) {
  if (!document.hidden || !settings().notify || !notifAllowed()) return;
  const body = (text || "").slice(0, 180);
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg) await reg.showNotification("Aybo", { body, tag: "reply", icon: "icon-192.png", badge: "icon-192.png" });
    else new Notification("Aybo", { body, icon: "icon-192.png" });
  } catch (e) { console.warn("notif", e.message); }
  if (window.Native && window.Native.notify) { try { window.Native.notify("Aybo", body, "reply"); } catch (e) {} }
}

function sheetNotify() {
  const st = settings();
  const perm = typeof Notification !== "undefined" ? Notification.permission : "unsupported";
  const body =
    '<button class="srow" id="ntSw"><span class="ic">🔔</span><span>الإشعارات<span class="sub">' + (perm === "granted" ? "مسموح" : perm === "denied" ? "مقفول من إعدادات الموبايل" : "مش مسموح لسه") + "</span></span>" + sw(st.notify !== false && perm === "granted") + "</button>" +
    '<div class="empty">بيوصل: رد مني في الشات، وطلب محتاج موافقتك. الرد مبينبّهش لو التطبيق مفتوح قدامك.' +
    (isWrapper ? "<br><br>في تطبيق الأندرويد تقدر ترد على الرسالة من الإشعار نفسه." : "<br><br>في المتصفح مفيش رد من الإشعار: تدوس عليه يفتح الشات.") +
    (perm === "denied" ? '<br><br><button class="srow" id="ntOpen"><span class="ic">⚙️</span><span>Open Settings</span></button>' : "") +
    "</div>";
  sheet("الإشعارات", body);
  $("ntSw").onclick = async () => {
    if (perm === "granted") { await saveMeta({ settings: { ...settings(), notify: !(settings().notify !== false) } }); sheetNotify(); return; }
    const r = await Notification.requestPermission().catch(() => "denied");
    if (r === "granted") await saveMeta({ settings: { ...settings(), notify: true } });
    paintNotifBanner();
    sheetNotify();
  };
  if ($("ntOpen")) $("ntOpen").onclick = () => { if (window.Native && window.Native.settings) window.Native.settings(); else toast("من إعدادات الموبايل: التطبيقات ← Aybo ← الإشعارات"); };
}

/* ---------- native bridge (APK only) ---------- */
const NAT = () => (window.Native && window.Native.available ? window.Native : null);

function nativeTry(kind) {
  const n = NAT();
  if (!n) { toast("دي في نسخة الأندرويد بس"); return; }
  if (kind === "contacts") { toast("بقرا جهات الاتصال…"); n.contacts(); }
  if (kind === "calendar") { toast("بقرا التقويم…"); n.calendar(14); }
  if (kind === "location") { toast("بجيب مكانك…"); n.location(); }
}

function parseJ(raw) { try { return JSON.parse(raw || "[]"); } catch (e) { return []; } }

// replaced in part23: the list is remembered quietly and the app never sends words as him
window.onNativeContacts = (raw) => { const l = parseJ(raw); if (l && l.length) window.__contacts = l; };

window.onNativeCalendar = (raw) => {
  const list = parseJ(raw);
  if (list.error) return nativeErr(list.error);
  const body = list.length
    ? '<div class="tlist">' + list.slice(0, 40).map((e) => '<div class="trow"><span class="tico">📅</span><span class="tt"><span class="tn">' + esc(e.title || "حدث") + '</span><span class="td">' + esc(e.when || "") + "</span></span></div>").join("") + "</div>"
    : '<div class="empty">مفيش أحداث في الـ14 يوم الجايين.</div>';
  sheet("التقويم", body + '<button class="srow" id="calSend"><span class="ic">📤</span><span>ابعت الأحداث للمساعد</span></button>');
  $("calSend").onclick = () => {
    closeSheet();
    send("دي أحداث التقويم عندي: " + list.slice(0, 30).map((e) => (e.when || "") + " — " + (e.title || "")).join(" / "));
  };
};

window.onNativeLocation = (raw) => {
  const o = parseJ(raw);
  const obj = Array.isArray(o) ? {} : o;
  if (obj.error) return nativeErr(obj.error);
  const where = obj.address || (obj.lat + ", " + obj.lon);
  sheet("الموقع", '<div class="empty">مكانك الحالي: ' + esc(where) + "</div>" +
    '<button class="srow" id="locSend"><span class="ic">📤</span><span>ابعت مكاني للمساعد</span></button>');
  $("locSend").onclick = () => { closeSheet(); send("مكاني دلوقتي: " + where); };
};

function nativeErr(msg) {
  sheet("مش شغال", '<div class="empty">' + esc(msg) + '</div><div class="empty">لو ده إذن، دوّر على «الموصلات» تاني وبوافق على الإذن.</div>');
}

/* ---------- gestures ---------- */
let g = null, pressTimer = 0, lastTap = { t: 0, id: null };

function bindGestures() {
  const list = $("list");
  list.addEventListener("pointerdown", (e) => {
    const row = e.target.closest(".row");
    g = { x: e.clientX, y: e.clientY, row, moved: false, fired: false };
    if (row) {
      pressTimer = setTimeout(() => { if (g && !g.moved) { g.fired = true; showPill(row); } }, 500);
    }
  });
  list.addEventListener("pointermove", (e) => {
    if (!g) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) { g.moved = true; clearTimeout(pressTimer); }
  });
  list.addEventListener("pointerup", (e) => {
    clearTimeout(pressTimer);
    if (!g) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    const row = g.row;
    if (!g.fired && row && Math.abs(dy) < 40) {
      if (dx > 60) { startThread(row.dataset.i); }
      else if (Math.abs(dx) < 8) {
        const id = row.dataset.i;
        if (lastTap.id === id && now() - lastTap.t < 320) { toggleReaction(id, "❤️"); lastTap = { t: 0, id: null }; }
        else lastTap = { t: now(), id };
      }
    }
    if (!row && Math.abs(dx) > 60 && Math.abs(dy) < 50) { S.showTimes = !S.showTimes; render(); }
    g = null;
  });
  list.addEventListener("pointercancel", () => { clearTimeout(pressTimer); g = null; });

  // edge swipe from the left opens Topics
  let edge = null;
  document.addEventListener("pointerdown", (e) => { if (e.clientX < 22) edge = e.clientX; });
  document.addEventListener("pointerup", (e) => { if (edge !== null && e.clientX - edge > 70) openTopics(); edge = null; });

  // actions inside bubbles
  $("list").addEventListener("click", (e) => {
    const t = e.target.closest("[data-act]");
    if (!t) return;
    const a = t.dataset.act, i = t.dataset.i;
    if (a === "retry") retryMsg(i);
    if (a === "openthread") openThread(i);
    if (a === "copydraft") { const m = S.msgs.find((x) => x.id === i); if (m) navigator.clipboard.writeText(draftOf(m) || m.text || "").then(() => toast("اتنسخت")); }
    if (a === "editdraft") useAsDraft(i).then(editDraft);
  });
}

/* ---------- composer ---------- */
function autoGrow() {
  const t = $("inp");
  t.style.height = "auto";
  t.style.height = Math.min(120, t.scrollHeight) + "px";
}

function openPlus() {
  const body = '<div class="grab"></div><div class="tiles">' +
    '<button data-p="cam"><svg viewBox="0 0 24 24"><path d="M4 8.5h3l1.4-2h7.2L17 8.5h3a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.4"/></svg>كاميرا</button>' +
    '<button data-p="pho"><svg viewBox="0 0 24 24"><rect x="3" y="4.5" width="18" height="15" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M4 17l4.5-4.5 3.5 3.5 3-3 4 4"/></svg>صور</button>' +
    '<button data-p="fil"><svg viewBox="0 0 24 24"><path d="M3.5 7.5a2 2 0 0 1 2-2h3.6l2 2.4h7.4a2 2 0 0 1 2 2v7.6a2 2 0 0 1-2 2H5.5a2 2 0 0 1-2-2z"/></svg>ملفات</button>' +
    '<button data-p="voice"><svg viewBox="0 0 24 24"><rect x="9" y="3.5" width="6" height="10.5" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0"/><path d="M12 18v3"/></svg>تسجيل صوتي</button>' +
    (LIVE_VOICE ? '<button data-p="talk"><svg viewBox="0 0 24 24"><path d="M4.5 9.5a7.5 7.5 0 0 1 15 0v5a3 3 0 0 1-3 3h-1.5"/><path d="M9 20.5h4"/><path d="M12 7.5v6"/></svg>وضع الكلام</button>' : "") +
    "</div>" +
    '<div class="empty">' + (typeof lang === "function" && lang() === "en"
      ? 'Up to ' + LIM.files + ' items per message · a file up to ' + LIM.fileMB + ' MB · a message up to ' + LIM.msgMB + ' MB · a voice note up to 5 minutes.'
      : 'لحد ' + LIM.files + ' عناصر في الرسالة · الملف لحد ' + LIM.fileMB + ' ميجا · الرسالة لحد ' + LIM.msgMB + ' ميجا · الفويس لحد 5 دقايق.') + '</div>';
  sheet("إرفاق", body);
  for (const b of $("sheet").querySelectorAll("[data-p]")) b.onclick = () => {
    const k = b.dataset.p;
    closeSheet();
    if (k === "cam") $("camIn").click();
    if (k === "pho") $("phoIn").click();
    if (k === "fil") $("filIn").click();
    if (k === "voice") recordVoice();
    if (k === "talk") openVoice();
  };
}

let rec = null, recChunks = [], recTimer = 0, recStart = 0;
async function recordVoice() {
  // Inside the Android app the phone records (the WebView recorder is not dependable on
  // Android Go); the finished WAV comes back through onNativeVoice.
  if (window.Native && window.Native.startMic) {
    micTarget = "note";
    recStart = now();
    sheet("تسجيل صوتي", '<div class="empty" id="recT">بيتسجل… 0:00</div><button class="srow danger" id="recStop"><span class="ic">⏹️</span><span>وقّف وارفق</span></button><button class="srow" id="recCancel"><span class="ic">✕</span><span>إلغاء</span></button>');
    try { window.Native.startMic(); } catch (e) { micTarget = ""; closeSheet(); toast("مش قادر أفتح المايك"); return; }
    recTimer = setInterval(() => {
      const sec = Math.floor((now() - recStart) / 1000);
      const el = $("recT");
      if (el) el.textContent = "بيتسجل… " + Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
      if (sec >= LIM.voiceSec) { toast("وصلت 5 دقايق"); stopRec(true); }
    }, 500);
    $("recStop").onclick = () => stopRec(true);
    $("recCancel").onclick = () => stopRec(false);
    return;
  }
  if (!navigator.mediaDevices || !window.MediaRecorder) { toast("التسجيل مش متاح هنا"); return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    recChunks = [];
    rec = new MediaRecorder(stream);
    rec.ondataavailable = (e) => { if (e.data.size) recChunks.push(e.data); };
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(recChunks, { type: rec.mimeType || "audio/webm" });
      const f = new File([blob], "voice-" + fmtT(now()) + ".webm", { type: blob.type });
      addAttachment(f, "audio");
      toast("الفويس جاهز — دوس إرسال");
    };
    recStart = now();
    rec.start();
    sheet("تسجيل صوتي", '<div class="empty" id="recT">بيتسجل… 0:00</div><button class="srow danger" id="recStop"><span class="ic">⏹️</span><span>وقّف وارفق</span></button><button class="srow" id="recCancel"><span class="ic">✕</span><span>إلغاء</span></button>');
    recTimer = setInterval(() => {
      const s = Math.floor((now() - recStart) / 1000);
      const el = $("recT");
      if (el) el.textContent = "بيتسجل… " + Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
      if (s >= LIM.voiceSec) { toast("وصلت 5 دقايق"); stopRec(true); }
    }, 500);
    $("recStop").onclick = () => stopRec(true);
    $("recCancel").onclick = () => stopRec(false);
  } catch (e) { toast(errAr(e)); }
}
function stopRec(keep) {
  clearInterval(recTimer);
  if (micTarget === "note") {
    if (!keep) micTarget = "";
    closeSheet();
    try { if (window.Native && window.Native.stopMic) window.Native.stopMic(); } catch (e) { micTarget = ""; }
    return;
  }
  try { if (rec && rec.state !== "inactive") { if (!keep) rec.onstop = null; rec.stop(); } } catch (e) {}
  closeSheet();
}

/* ---------- share target ---------- */
async function intakeShare(data) {
  if (!data) return;
  if (data.text) { $("inp").value = (data.text + " " + (data.title || "")).trim(); autoGrow(); }
  const files = data.files || [];
  for (const f of files.slice(0, LIM.files)) addAttachment(f, /^image\//.test(f.type) ? "image" : /^video\//.test(f.type) ? "video" : "file");
  if (files.length) toast("اتضاف " + Math.min(files.length, LIM.files) + " عنصر — دوس إرسال");
}

/* ---------- boot ---------- */
function boot() {
  paintHeader();
  paintNotifBanner();
  bindGestures();
  applyTheme();
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);

  $("av").onclick = openSettings;
  $("topicsBtn").onclick = openTopics;
  $("send").onclick = () => send($("inp").value);
  $("plus").onclick = openPlus;
  $("threadX").onclick = closeThread;
  $("draftCopy").onclick = copyDraft;
  $("draftEdit").onclick = editDraft;
  $("draftX").onclick = async () => { await saveMeta({ draft: null }); paintDraftBar(); };
  $("notifOn").onclick = async () => {
    const r = await Notification.requestPermission().catch(() => "denied");
    if (r === "granted") { await saveMeta({ settings: { ...settings(), notify: true } }); }
    paintNotifBanner();
    if (r !== "granted") toast("من إعدادات الموبايل: التطبيقات ← Aybo ← الإشعارات");
  };
  $("notifX").onclick = () => { try { localStorage.setItem("ay_notif_x", String(now())); } catch (e) {} paintNotifBanner(); };

  $("inp").addEventListener("input", () => {
    autoGrow();
    const has = $("inp").value.trim().length > 0 || S.attached.length > 0;
    $("send").hidden = !has;
    $("mic").hidden = has;
  });
  $("mic").onclick = recordVoice;
  $("searchBtn").onclick = () => toast("البحث في الرسايل لسه مش موجود — قلّي وأنا أدور لك");
  $("inp").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !/Android|iPhone/i.test(navigator.userAgent)) { e.preventDefault(); send($("inp").value); }
  });

  $("camIn").onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) addAttachment(f, "image"); };
  $("phoIn").onchange = (e) => { for (const f of e.target.files) addAttachment(f); e.target.value = ""; };
  $("filIn").onchange = (e) => { for (const f of e.target.files) addAttachment(f); e.target.value = ""; };

  const net = () => { paintHeader(); if (navigator.onLine && S.pending.length) drainPending(); };
  addEventListener("online", net);
  addEventListener("offline", net);

  if ("serviceWorker" in navigator && !isWrapper) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
    navigator.serviceWorker.addEventListener("message", async (e) => {
      const d = e.data || {};
      if (d.type === "share") {
        const files = [];
        for (const f of d.files || []) {
          try { const r = await fetch(f.url); files.push(new File([await r.blob()], f.name, { type: f.type })); } catch (err) {}
        }
        intakeShare({ text: d.text, title: d.title, files });
      }
      if (d.type === "native-reply") send(d.text);
    });
  }
  if (isWrapper) {
    window.onNativeReply = (text) => { if (text) send(text); };
    if (window.Native && window.Native.pendingReplies) {
      try { const q = JSON.parse(window.Native.pendingReplies() || "[]"); q.forEach((t) => send(t)); window.Native.clearReplies(); } catch (e) {}
    }
  }
  paintNotifBanner();
}

boot();
/* ---------- shared-in from other apps (share target) ---------- */
async function loadShared() {
  try {
    const cache = await caches.open("share");
    const metaRes = await cache.match("/share-meta");
    if (!metaRes) return;
    const meta = await metaRes.json();
    const files = [];
    for (const f of meta.files || []) {
      const r = await cache.match(f.url);
      if (!r) continue;
      const blob = await r.blob();
      files.push(new File([blob], f.name || "file", { type: f.type || blob.type }));
      await cache.delete(f.url);
    }
    await cache.delete("/share-meta");
    await intakeShare({ text: meta.text, title: meta.title, files });
  } catch (e) { console.warn("share", e.message); }
}
if (new URLSearchParams(location.search).has("share")) setTimeout(loadShared, 700);
/* ---------- sign-in: phone + Telegram code (free), Google, or anonymous ---------- */
const AUTH_API = "https://ayoub-ai-wa.vercel.app/api/appauth";

function gateErr(msg) {
  const el = $("gateErr");
  if (el) el.textContent = msg || "";
}

async function authPost(payload) {
  const r = await fetch(AUTH_API, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload)
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(j.msg || "مش قادر أكمل دلوقتي. جرّب تاني.");
  return j;
}

function bindGate() {
  const phoneEl = $("gatePhone"), codeEl = $("gateCode");
  if (!phoneEl) return;

  $("gateTg").onclick = async () => {
    gateErr("");
    const phone = phoneEl.value.trim();
    if (phone.replace(/\D/g, "").length < 8) { gateErr("اكتب رقمك كامل"); return; }
    $("gateTg").disabled = true;
    $("gateTg").textContent = "بيبعت…";
    try {
      await authPost({ action: "start", phone });
      $("gateStep1").hidden = true;
      $("gateStep2").hidden = false;
      $("gateMsg").textContent = "بعتنالك كود 6 أرقام على تيليجرام. اكتبه هنا.";
      codeEl.focus();
    } catch (e) {
      gateErr(errAr(e));
    } finally {
      $("gateTg").disabled = false;
      $("gateTg").textContent = "ابعت الكود على تيليجرام";
    }
  };

  $("gateAgain").onclick = () => { $("gateStep2").hidden = true; $("gateStep1").hidden = false; gateErr(""); };

  $("gateVerify").onclick = async () => {
    gateErr("");
    const phone = phoneEl.value.trim();
    const code = codeEl.value.trim();
    if (code.length < 4) { gateErr("اكتب الكود اللي وصلك"); return; }
    $("gateVerify").disabled = true;
    $("gateVerify").textContent = "بيدخل…";
    try {
      const j = await authPost({ action: "verify", phone, code });
      try {
        await signInWithEmailAndPassword(S.auth, j.email, j.password);
      } catch (e) {
        if (String(e.code || "").includes("user-not-found") || String(e.code || "").includes("invalid-credential")) {
          await createUserWithEmailAndPassword(S.auth, j.email, j.password);
        } else throw e;
      }
      await saveMeta({ settings: { ...settings(), phone } });
      $("gate").hidden = true;
    } catch (e) {
      gateErr(errAr(e));
    } finally {
      $("gateVerify").disabled = false;
      $("gateVerify").textContent = "دخول";
    }
  };

  $("gateGoogle").onclick = async () => {
    gateErr("");
    try { await setPersistence(S.auth, browserLocalPersistence); await signInWithPopup(S.auth, new GoogleAuthProvider()); $("gate").hidden = true; }
    catch (e) { gateErr(errAr(e)); }
  };
  if ($("gateAnon")) $("gateAnon").hidden = true;
  // Google blocks sign-in inside a WebView, so the wrapper offers the phone code only.
  if (isWrapper && $("gateGoogle")) {
    $("gateGoogle").hidden = true;
    const hint = document.createElement("div");
    hint.style.cssText = "font-size:12px;color:var(--dim);max-width:300px;line-height:1.6";
    hint.textContent = "الدخول بجوجل مش مسموح جوه تطبيق أندرويد. استخدم كود تيليجرام.";
    $("gateGoogle").parentNode.insertBefore(hint, $("gateGoogle"));
  }
  $("gateSms").onclick = () => gateErr("SMS محتاج خطة مدفوعة في فايربيس، فمش مفعّل. استخدم كود تيليجرام.");
}

bindGate();
/* ---------- vault: PIN-derived AES-GCM, ciphertext only in Firestore ---------- */
const V = {
  key: null, salt: null, iter: 310000, entries: [], timer: 0, idleMs: 120000
};

const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function deriveKey(pin, salt, iter) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: iter || V.iter, hash: "SHA-256" },
    base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
  );
}

async function encText(key, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(text));
  return { iv: b64(iv), ct: b64(ct) };
}

async function decText(key, blob) {
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(blob.iv) }, key, unb64(blob.ct));
  return new TextDecoder().decode(pt);
}

const vaultRec = () => (S.meta.vault || null);

async function saveVault(next) {
  S.meta = { ...S.meta, vault: next };
  await setDoc(doc(S.db, ...msgPath()), { vault: next }, { merge: true });
}

function lockVault(reason) {
  V.key = null;
  V.entries = [];
  clearTimeout(V.timer);
  if (reason === "idle") toast("الخزنة اتقفلت لوحدها");
}

function vaultTouch() {
  clearTimeout(V.timer);
  if (!V.key) return;
  V.timer = setTimeout(() => { lockVault("idle"); if ($("ov").classList.contains("on")) sheetVault(); }, V.idleMs);
}

document.addEventListener("visibilitychange", () => { if (document.hidden) lockVault("bg"); });

async function openVault() {
  const rec = vaultRec();
  if (!rec) return vaultSetupSheet();
  if (!V.key) return vaultUnlockSheet();
  return vaultListSheet();
}

function vaultSetupSheet() {
  sheet("الخزنة", '<div class="empty">اختار PIN للخزنة. المفتاح بيتولد من الـPIN على الجهاز، والباقي في السيرفر مشفّر. لو نسيت الـPIN مفيش استرجاع.</div>' +
    '<label class="field"><span>PIN (٤ أرقام على الأقل)</span><input id="vPin" type="password" inputmode="numeric" autocomplete="new-password"></label>' +
    '<label class="field"><span>تأكيد الـPIN</span><input id="vPin2" type="password" inputmode="numeric" autocomplete="new-password"></label>' +
    '<button class="srow" id="vCreate"><span class="ic">🔐</span><span>إنشاء الخزنة</span></button>');
  $("vCreate").onclick = async () => {
    const p1 = $("vPin").value.trim(), p2 = $("vPin2").value.trim();
    if (p1.length < 4) return toast("الـPIN قصير");
    if (p1 !== p2) return toast("الـPIN مش متطابق");
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const key = await deriveKey(p1, salt, V.iter);
    const check = await encText(key, "ayoub-ai-vault-v1");
    await saveVault({ salt: b64(salt), iter: V.iter, check, entries: [] });
    V.key = key; V.salt = salt; V.entries = [];
    vaultTouch();
    toast("الخزنة جاهزة");
    vaultListSheet();
  };
}

function vaultUnlockSheet() {
  sheet("الخزنة مقفولة", '<div class="empty">اكتب الـPIN عشان تفتح الخزنة.</div>' +
    '<label class="field"><span>PIN</span><input id="vPin" type="password" inputmode="numeric" autocomplete="current-password"></label>' +
    '<button class="srow" id="vOpen"><span class="ic">🔓</span><span>افتح</span></button>' +
    (isWrapper ? "" : '<div class="empty">البصمة محتاجة نسخة الأندرويد.</div>'));
  $("vOpen").onclick = async () => {
    const rec = vaultRec();
    const pin = $("vPin").value.trim();
    if (!pin) return;
    try {
      const key = await deriveKey(pin, unb64(rec.salt), rec.iter);
      const ok = await decText(key, rec.check);
      if (ok !== "ayoub-ai-vault-v1") throw new Error("bad");
      V.key = key;
      V.entries = await Promise.all((rec.entries || []).map(async (e) => ({
        id: e.id, site: e.site, user: await decText(key, e.user), pass: await decText(key, e.pass)
      })));
      vaultTouch();
      vaultListSheet();
    } catch (e) {
      toast("الـPIN غلط");
    }
  };
}

function vaultListSheet() {
  const rows = V.entries.length
    ? V.entries.map((e) => '<div class="trow" style="display:flex;gap:10px;align-items:center;padding:12px 4px;border-bottom:1px solid var(--line)">' +
        '<span class="tico" style="width:34px;height:34px;border-radius:10px;background:var(--card2);display:grid;place-items:center">🔑</span>' +
        '<span class="tt" style="flex:1;min-width:0"><span class="tn" style="display:block;font-size:15px">' + esc(e.site) + '</span>' +
        '<span class="td" style="font-size:11.5px;color:var(--dim)">' + esc(e.user) + "</span></span>" +
        '<button data-vopen="' + e.id + '" style="padding:6px 10px;border-radius:999px;background:var(--me);color:#fff;font-size:12.5px">افتح وسجّل</button>' +
        '<button data-vdel="' + e.id + '" style="padding:6px 8px;color:var(--bad)">✕</button></div>').join("")
    : '<div class="empty">مفيش حسابات محفوظة.</div>';
  sheet("الخزنة", rows +
    '<div class="empty">كلمة السر بتتفك في الذاكرة وقت الفتح بس. الملء التلقائي جوه صفحات المواقع مش مسموح من المتصفح، فالتطبيق بيفتح الموقع وينسخ لك الدخول ويمسحه من الكليبورد بعد ٢٥ ثانية.</div>' +
    '<button class="srow" id="vAdd"><span class="ic">➕</span><span>ضيف حساب</span></button>' +
    '<button class="srow" id="vLock"><span class="ic">🔒</span><span>اقفل الخزنة</span></button>');
  for (const b of $("sheet").querySelectorAll("[data-vopen]")) b.onclick = () => vaultUse(b.dataset.vopen);
  for (const b of $("sheet").querySelectorAll("[data-vdel]")) b.onclick = () => vaultDelete(b.dataset.vdel);
  $("vAdd").onclick = vaultAddSheet;
  $("vLock").onclick = () => { lockVault("manual"); closeSheet(); };
}

function vaultAddSheet(prefill) {
  sheet("حساب جديد", '<label class="field"><span>الموقع</span><input id="vSite" placeholder="github.com" autocapitalize="none" value="' + esc(prefill || "") + '"></label>' +
    '<label class="field"><span>اسم المستخدم</span><input id="vUser" autocapitalize="none"></label>' +
    '<label class="field"><span>كلمة السر</span><input id="vPass" type="password" autocomplete="new-password"></label>' +
    '<button class="srow" id="vSave"><span class="ic">💾</span><span>احفظ مشفّر</span></button>');
  $("vSave").onclick = async () => {
    if (!V.key) return openVault();
    const site = $("vSite").value.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    const user = $("vUser").value.trim();
    const pass = $("vPass").value;
    if (!site || !pass) return toast("لازم الموقع وكلمة السر");
    const entry = { id: nid(), site, user: await encText(V.key, user), pass: await encText(V.key, pass), ts: now() };
    const rec = vaultRec();
    const next = { ...rec, entries: [...(rec.entries || []), entry] };
    await saveVault(next);
    V.entries.push({ id: entry.id, site, user, pass });
    vaultTouch();
    toast("اتحفظ مشفّر");
    vaultListSheet();
  };
}

async function vaultDelete(id) {
  const rec = vaultRec();
  const next = { ...rec, entries: (rec.entries || []).filter((e) => e.id !== id) };
  await saveVault(next);
  V.entries = V.entries.filter((e) => e.id !== id);
  vaultListSheet();
}

/* ---------- signing in on a site, only after he says yes ----------
   The prompt names the site and the login before anything happens, because a yes he cannot see
   the subject of is not a yes. The password comes from this phone's vault, goes straight into
   the page's own form, and is never sent to our server or to the model. */

/* One normal form for a site, used on both sides of every comparison. */
function normHost(u) {
  return String(u || "").toLowerCase().trim()
    .replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0].split("?")[0].split(":")[0];
}

/* The part of a host that a site actually owns: an entry saved under me-portal.qureo.education
   still answers for login.qureo.education, because they are one site to him. */
function regDomain(h) {
  const p = String(h || "").toLowerCase().split(".").filter(Boolean);
  if (p.length <= 2) return p.join(".");
  const two = p.slice(-2).join(".");
  return /^(co|com|net|org|edu|gov|ac|or|ne)\./.test(two) ? p.slice(-3).join(".") : two;
}

/* Every saved login, whether the vault is open or not. The site name is stored in the clear, so a
   locked vault can still say "there is an account for this site, unlock it" instead of pretending
   there is none — which is exactly what it did to him this morning. */
/* The model's picture of the vault: which sites have a saved login and whether it is open, as
   names only. Never a password, never a full username. It rides with the turn as context, so it
   is never drawn, never exported, and never quoted back into the chat. */
/* What the assistant should never have to ask twice: who he is, what he is building, and the
   constraints that decide every plan. Stored per account so a reinstall keeps it, kept short so
   it rides on every turn, and grown by what he says rather than by guesswork. It is context for
   the model only -- never drawn in a bubble, never exported. */
const PROFILE_SEED = "Hussam Ayoub، طالب في أولى ثانوي في سوهاج. بيبني تطبيق AYOUB Ai بنفسه، وعنده قناة «بذرة»، ومشروع Liftronix، وحسابات Qureo، وموقع Elite Center. مفيش فلوس يصرفها: خطط مجانية بس ومفيش كارت. عايز الشغل يتعمل مش شرح وتعليم، وبيتحب يعرف كل مرة حاجة اتنشرت ووصلت.";
function profileContext() {
  try {
    const mine = String((S.meta && S.meta.profile) || "").trim();
    const line = (PROFILE_SEED + (mine ? " " + mine : "")).slice(0, 900);
    return "[عن صاحبه — سياق للفهم بس، ماتقتبسوش: " + line + "]";
  } catch (e) { return ""; }
}
/* He says something that matters about himself; the reply carries it inside <remember> tags, and
   it is kept for every turn after this one instead of being lost with the scroll. */
async function rememberFact(fact) {
  try {
    const f = String(fact || "").replace(/\s+/g, " ").trim().slice(0, 200);
    if (f.length < 4) return;
    const mine = String((S.meta && S.meta.profile) || "");
    if (mine.indexOf(f) >= 0) return;
    const next = (mine + " " + f).trim().slice(-700);
    await saveMeta({ profile: next });
  } catch (e) {}
}

/* The real clock, every turn, from the device: a model with no clock invents dates and gets
   «بكرة» wrong. Cairo time with the weekday and the offset, read at send time. */
function nowContext() {
  try {
    const d = new Date();
    const t = new Intl.DateTimeFormat("ar-EG", {
      timeZone: "Africa/Cairo", weekday: "long", day: "numeric", month: "long",
      year: "numeric", hour: "numeric", minute: "2-digit", hour12: true
    }).format(d);
    let off = "GMT+2";
    try {
      const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", timeZoneName: "shortOffset" }).formatToParts(d);
      const z = parts.find((x) => x.type === "timeZoneName");
      if (z && z.value) off = z.value;
    } catch (e) {}
    return "[الوقت دلوقتي: " + t + " (" + off + ") — وقت القاهرة، مأخوذ من الموبايل دلوقتي]";
  } catch (e) { return ""; }
}

function vaultContext() {
  try {
    const rec = vaultRec();
    const list = vaultAllLogins();
    const open = V.key ? "الخزنة مفتوحة على الموبايل" : (rec ? "الخزنة موجودة ومقفولة" : "مفيش خزنة متظبطة");
    if (!list.length) return "[خزنة التطبيق — " + open + ": مفيش أي حساب محفوظ]";
    const items = list.slice(0, 20).map((e) => {
      // The username is his, and the model needs it to say which account it is about to use.
      // The password never leaves the vault, and is not even part of this list.
      const u = e.user ? " " + String(e.user) : "";
      return normHost(e.site) + u + (e.locked ? " — مقفول" : "");
    });
    return "[خزنة التطبيق — " + open + ". الحسابات المحفوظة: " + items.join("، ") + "]";
  } catch (e) { return ""; }
}

function vaultAllLogins() {
  if (V.entries && V.entries.length) return V.entries;
  const rec = vaultRec();
  return ((rec && rec.entries) || []).map((e) => ({ id: e.id, site: e.site, user: "", pass: "", locked: true }));
}

function savedLoginFor(text, hostOverride) {
  const t = String(text || "").toLowerCase();
  const list = vaultAllLogins();
  if (!list.length) return null;
  // The page he is looking at is the strongest hint there is: «سجل دخول» names no site, but the
  // open page does.
  const asked = normHost(hostOverride || siteFromText(text) || "");
  let best = null, bestScore = 0, bestHow = "";
  for (const e of list) {
    const h = normHost(e.site);
    if (!h) continue;
    let score = 0, how = "";
    if (asked && h === asked) { score = 100; how = "exact"; }
    else if (asked && regDomain(h) === regDomain(asked)) { score = 95; how = "domain"; }
    else if (asked && (h.endsWith("." + asked) || asked.endsWith("." + h))) { score = 80; how = "near"; }
    else if (t.includes(h)) { score = 70; how = "text"; }
    else if (asked && h.split(".")[0] === asked.split(".")[0]) { score = 60; how = "name"; }
    else if (asked && (asked.includes(h) || h.includes(asked))) { score = 50; how = "near"; }
    else if (t.includes(h.split(".")[0])) { score = 40; how = "name"; }
    if (score > bestScore) { bestScore = score; best = e; bestHow = how; }
  }
  // A near match is offered, not denied: anything that shares the site's first name counts.
  if (bestScore < 40) return null;
  try { best._how = bestHow; } catch (e) {}
  return best;
}

function signInIntent(text) {
  return /(ادخل|دخول|سجّل|سجل\s*دخول|sign\s*in|log\s*in|login)/i.test(String(text || ""));
}

function siteFromText(text) {
  const t = String(text || "");
  const u = /(https?:\/\/)?((?:[a-z0-9-]+\.)+[a-z]{2,})(\/[^\s]*)?/i.exec(t);
  if (u && !/gmail\.com|google\.com\/search/i.test(u[2])) return (u[2] + (u[3] || "")).toLowerCase().replace(/[.,;:!?]+$/, "");
  return "";
}

function maybeSiteSignIn(askedText) {
  try {
    if (!signInIntent(askedText)) return;
    // Every sign-in request lands here first, so the entry itself says it was reached: a silent
    // fall-through was why four builds produced no line at all.
    diagAdd("signin-entry", normHost(hostOfText(askedText)), "text=" + String(askedText).slice(0, 80), "");
    // The accessibility route owns the sign-in when the service is on, before any other path.
    (async () => {
      try {
        const accOn = await aReady();
        diagAdd("acc", normHost(hostOfText(askedText)), "ready=" + (accOn ? "1" : "0"), "");
        if (!accOn) { try { sysSay("خدمة الوصول مقفولة — شغّلها من الإعدادات ← إمكانية الوصول ← Ayoub Ai."); } catch (e) {} return; }
        const e0 = savedLoginFor(askedText, normHost((PG && PG.url) || ""));
        if (!e0) { try { sysSay("مفيش بيانات محفوظة للموقع ده، اكتبها مرة في الخزنة وأنا أسجّل."); } catch (err) {} return; }
        const host0 = normHost(e0.site);
        if (!PG.url) { await pgDo("open", "https://" + host0 + "/login"); }
        await accSignIn(e0, host0);
      } catch (e) { diagAdd("acc-fail", "", String((e && e.message) || e).slice(0, 120), ""); }
    })();
    const pageHost = normHost((typeof PG !== "undefined" && PG && PG.url) || "");
    const e = savedLoginFor(askedText, pageHost);
    if (!V.key) {
      // A login is saved on this phone but the vault is locked. Offer to open it; the password
      // itself is never shown and never leaves the device.
      const rec = vaultRec();
      if (e && rec && (rec.entries || []).length) {
        sheet("الخزنة مقفولة",
          '<div class="empty">حساب <b>' + esc(e.site) + '</b> محفوظ على الموبايل، بس الخزنة مقفولة. افتحها بالـPIN وأنا أكمّل الدخول.</div>' +
          grp("", row2({ icon: "🔒", label: "افتح الخزنة", id: "siUnlock" })));
        document.getElementById("siUnlock").onclick = () => { closeSheet(); openVault(); };
      }
      return;
    }
    if (e) {
      // A match that is not the exact host is said out loud, so a wrong entry is easy to correct.
      if (e._how && e._how !== "exact") { try { sysSay("هستخدم الحساب المحفوظ لـ " + normHost(e.site) + "."); } catch (err) {} }
      // The page is already open in front of him: sign in now, in the hidden browser, and let the
      // verdict line be the answer. No sheet, no "press this".
      if (pageHost) { runSiteSignIn(e); return; }
      askSiteSignIn(e); return;
    }
    // Nothing saved for that site: say so and offer to save it now, instead of refusing.
    const site = siteFromText(askedText) || pageHost;
    if (!site) return;
    // Needed and missing: say it and open the entry window in the same beat. He types it once
    // here, and every sign-in on that site happens invisibly from then on.
    if (typeof sysSay === "function") sysSay("مفيش بيانات دخول محفوظة لـ " + site + ". اكتبها في الشاشة اللي فتحتها لك مرة واحدة، وأنا أسجّل الدخول لوحدي بعدها.");
    vaultAddSheet(site);
  } catch (err) {}
}

/* A sign-in can land on a chooser: qureo's /login asks «Where would you like to go?» and has no
   password field at all, so filling there can only fail. When the page in front of us has no
   password field, the element that leads to sign-in is followed first, and the fill happens on
   the page that actually has the fields. */
async function signInFormReady() {
  try {
    if (!PG.on && !PG.dead && PG.url) return /password:/i.test(String(PG.els || ""));
    return false;
  } catch (e) { return false; }
}

async function followSignInLink(words) {
  const N = window.Native;
  if (!N || !N.pageCmd) return false;
  for (const w of words) {
    try {
      PG.on = true; PG.dead = null; PG.els = "";
      N.pageCmd("click", w);
    } catch (e) { continue; }
    // The click reports itself through onPageResult; give the page time to move, then look.
    for (let i = 0; i < 12; i++) {
      await new Promise((r) => setTimeout(r, 400));
      if (!PG.on) break;
    }
    if (PG.dead) { PG.on = false; continue; }
    if (await signInFormReady()) return true;
  }
  return false;
}

/* One primitive, awaited: send it, then wait for the page's own answer. */
async function pgDo(cmd, arg) {
  const N = window.Native;
  if (!N || !N.pageCmd) return false;
  try { PG.on = true; PG.dead = null; N.pageCmd(cmd, String(arg == null ? "" : arg)); } catch (e) { return false; }
  for (let i = 0; i < 15; i++) {
    await new Promise((r) => setTimeout(r, 400));
    if (!PG.on) break;
  }
  const failed = !!PG.dead;
  PG.on = false;
  return !failed;
}

/* The accessibility route: read the active window's controls, then tap one for real. A real tap
   is what a person does, and it is what a page inside a real browser answers to. */
/* The switch he has to turn once. Said in the chat the moment the app opens, with a button that
   goes to this app's own accessibility screen rather than the top of Settings. */
async function accPrompt() {
  try {
    const N = window.Native;
    if (!N || !N.pageCmd) return;
    const on = await aReady();
    // The notification follows the same truth: raised while it is off, cleared the moment it is on.
    try { if (window.Native && window.Native.pageCmd) window.Native.pageCmd("anotify", ""); } catch (e) {}
    if (on) { try { S.meta = { ...S.meta, accTold: 0 }; } catch (e) {} return; }
    // Once a day, not on every open: a reminder that repeats becomes noise.
    const last = Number((S.meta && S.meta.accTold) || 0);
    if (now() - last < 86400000) return;
    try { await saveMeta({ accTold: now() }); } catch (e) {}
    await sysSay("خدمة إمكانية الوصول مقفولة، ومن غيرها مش هقدر أقرا الشاشة وأدوس. شغّلها من الزرار ده. ولو ظهرلك Restricted setting، روح للإعدادات ← التطبيقات ← Aybo ← الثلاث نقط ← السماح بالإعدادات المقيّدة، وبعدها شغّل الخدمة.");
    sheet("شغّل إمكانية الوصول",
      '<div class="empty">من غير الخدمة دي التطبيق مش بيقدر يقرا الشاشة ولا يدوس زرار. لو ظهرلك <b>Restricted setting</b>، دوّر على السماح من صفحة التطبيق الأول.</div>' +
      '<button class="srow" id="accInfo"><span class="ic">⚙️</span><span>افتح صفحة التطبيق (السماح بالإعدادات المقيّدة)</span></button>' +
      '<button class="srow" id="accGo"><span class="ic">🔓</span><span>افتح إعدادات إمكانية الوصول</span></button>');
    const bi = document.getElementById("accInfo");
    if (bi) bi.onclick = () => { try { window.Native.pageCmd("ainfo", ""); } catch (e) {} closeSheet(); };
    const b = document.getElementById("accGo");
    if (b) b.onclick = () => { try { window.Native.pageCmd("aset", ""); } catch (e) {} closeSheet(); };
  } catch (e) {}
}

async function aReady() {
  try { const N = window.Native; if (!N || !N.pageCmd) return false; PG.on = true; PG.dead = null; N.pageCmd("aready", ""); for (let i = 0; i < 8; i++) { await new Promise((r) => setTimeout(r, 250)); if (!PG.on) break; } PG.on = false; return !PG.dead; } catch (e) { return false; }
}
async function aTree() {
  try { const N = window.Native; if (!N || !N.pageCmd) return ""; PG.on = true; PG.dead = null; PG.text = ""; N.pageCmd("atree", ""); for (let i = 0; i < 12; i++) { await new Promise((r) => setTimeout(r, 250)); if (!PG.on) break; } PG.on = false; return String(PG.text || ""); } catch (e) { return ""; }
}
async function aType(index, value) {
  try { const N = window.Native; if (!N || !N.pageCmd) return false; PG.on = true; PG.dead = null; N.pageCmd("atype", JSON.stringify({ i: index, t: String(value == null ? "" : value) })); for (let i = 0; i < 10; i++) { await new Promise((r) => setTimeout(r, 250)); if (!PG.on) break; } PG.on = false; return !PG.dead; } catch (e) { return false; }
}
async function aTap(index) {
  try { const N = window.Native; if (!N || !N.pageCmd) return false; PG.on = true; PG.dead = null; N.pageCmd("atap", String(index)); for (let i = 0; i < 10; i++) { await new Promise((r) => setTimeout(r, 250)); if (!PG.on) break; } PG.on = false; return !PG.dead; } catch (e) { return false; }
}
/* Pick the control whose words best match, from what the screen actually shows. */
function aPick(tree, words) {
  const rows = String(tree || "").split("\n").filter((l) => l.indexOf("|") > 0);
  const want = words.map((w) => String(w).toLowerCase()).filter(Boolean);
  let best = -1, bestScore = 0;
  for (const row of rows) {
    const p = row.split("|");
    const i = parseInt(p[0], 10);
    const label = String(p[2] || "").toLowerCase();
    if (!label || isNaN(i)) continue;
    let score = 0;
    for (const w of want) if (label.indexOf(w) >= 0) score += w.length;
    if (score > bestScore) { bestScore = score; best = i; }
  }
  return bestScore >= 4 ? best : -1;
}

/* The whole sign-in on the accessibility route: read the screen, tap the control that leads to
   the form, then fill the nodes themselves and press the button. One line per stage, always. */
/* The words to look for come from what he asked, not from one site's vocabulary: every word of his
   instruction is a candidate, minus the ones that carry no meaning on a screen. */
function wordsFrom(text) {
  const stop = { "افتح": 1, "على": 1, "علي": 1, "في": 1, "من": 1, "ثم": 1, "بعد": 1, "دوس": 1, "اضغط": 1, "اكتب": 1, "http": 1, "https": 1, "www": 1, "com": 1 };
  return String(text || "").toLowerCase().split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w && w.length > 2 && !stop[w]).slice(0, 12);
}

async function accSignIn(e, host) {
  const tree = await aTree();
  diagAdd("atree", host, tree.replace(/\n/g, " || ").slice(0, 500), "");
  const hasPw = /\|Password/i.test(tree) || /field\|[^|]*password/i.test(tree);
  if (!hasPw) {
    const idx = aPick(tree, wordsFrom((PG && PG.src) || ""));
    diagAdd("apick", host, "idx=" + idx, "");
    if (idx < 0) { sysSay("مفيش زرار دخول واضح على الشاشة."); return false; }
    const ok = await aTap(idx);
    await new Promise((r) => setTimeout(r, 2500));
    diagAdd("atap", host, "idx=" + idx + " ok=" + (ok ? "1" : "0"), "");
    return await accSignIn(e, host);
  }
  const rows = tree.split("\n").filter((l) => l.indexOf("|") > 0);
  let userIdx = -1, passIdx = -1, goIdx = -1;
  for (const row of rows) {
    const p = row.split("|");
    const i = parseInt(p[0], 10);
    if (isNaN(i)) continue;
    const kind = String(p[1] || "").toLowerCase();
    const label = String(p[2] || "").toLowerCase();
    if (kind.indexOf("field") >= 0 && passIdx < 0 && label.indexOf("pass") >= 0) passIdx = i;
    else if (kind.indexOf("field") >= 0 && userIdx < 0 && (label.indexOf("id") >= 0 || label.indexOf("login") >= 0 || label.indexOf("user") >= 0 || label === "")) userIdx = i;
    if (goIdx < 0 && /^\s*login\s*$/i.test(String(p[2] || ""))) goIdx = i;
  }
  diagAdd("afill-pick", host, "user=" + userIdx + " pass=" + passIdx + " go=" + goIdx, "");
  if (userIdx >= 0) diagAdd("afill-user", host, "ok=" + ((await aType(userIdx, e.user || "")) ? "1" : "0"), "");
  if (passIdx >= 0) diagAdd("afill-pass", host, "ok=" + ((await aType(passIdx, e.pass || "")) ? "1" : "0"), "");
  if (goIdx >= 0) {
    diagAdd("afill-go", host, "ok=" + ((await aTap(goIdx)) ? "1" : "0"), "");
    await new Promise((r) => setTimeout(r, 4000));
    const t3 = await aTree();
    diagAdd("afill-after", host, t3.replace(/\n/g, " || ").slice(0, 400), "");
    const stillPw = /\|Password/i.test(t3);
    // Signed in needs evidence: no password field, a screen with real content, and none of the
    // chooser's own words. Anything less is «مش متأكد», never a success.
    const chooser = /Go to Learning Login|Where would you like to go|تسجيل الدخول للتعلم/i.test(t3);
    const signedIn = !stillPw && !chooser && t3.replace(/\s+/g, "").length > 150;
    sayVerdict(host, stillPw ? "needslogin" : (signedIn ? "signedin" : "unknown"), "acc pw=" + (stillPw ? "1" : "0") + " chooser=" + (chooser ? "1" : "0"));
  }
  return true;
}

async function runSiteSignIn(e) {
  if (!e) return false;
  let url = /^https?:\/\//.test(e.site) ? e.site : "https://" + e.site;
  const host = String(e.site).replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  const N = window.Native;
  if (!N || !N.openSite) return false;
  try {
    // The sign-in used to jump straight to the separate sign-in window, so the page was never
    // read on this path and no els line ever reached the log. The page is opened and read first,
    // always, so the log can say what the site actually shows before anything is decided.
    diagAdd("signin-start", normHost(host), "url=" + url + " pgurl=" + String(PG.url || "") + " els=" + String(PG.els || "").length, "");
    if (!PG.url) { const opened = await pgDo("open", url); diagAdd("signin-open", normHost(host), "ok=" + (opened ? "1" : "0") + " url=" + String(PG.url || ""), ""); }
    await pgDo("elements", "");
    diagAdd("els-signin", normHost(host), "url=" + String(PG.url || "") + " pw=" + (/password:/i.test(String(PG.els || "")) ? "1" : "0") + " els=" + String(PG.els || "").length, "");
    // Accessibility first when it is on: it sees the real window and taps for real.
    const accOn = await aReady();
    diagAdd("acc", normHost(host), "ready=" + (accOn ? "1" : "0"), "");
    if (accOn) { await accSignIn(e, host); return true; }
    if (false) {
      const tree = await aTree();
      diagAdd("atree", normHost(host), tree.replace(/\n/g, " || ").slice(0, 500), "");
      const hasPw = /\|Password/i.test(tree) || /field\|[^|]*password/i.test(tree);
      if (hasPw) {
        // The form is there: fill it on the nodes themselves, then press the button.
        const rows = tree.split("\n").filter((l) => l.indexOf("|") > 0);
        let userIdx = -1, passIdx = -1, goIdx = -1;
        for (const row of rows) {
          const p = row.split("|");
          const i = parseInt(p[0], 10);
          const kind = String(p[1] || "").toLowerCase();
          const label = String(p[2] || "").toLowerCase();
          if (isNaN(i)) continue;
          if (kind.indexOf("field") >= 0 && passIdx < 0 && (label.indexOf("password") >= 0 || label.indexOf("pass") >= 0)) passIdx = i;
          else if (kind.indexOf("field") >= 0 && userIdx < 0 && (label.indexOf("id") >= 0 || label.indexOf("login") >= 0 || label.indexOf("user") >= 0 || label === "")) userIdx = i;
          if (goIdx < 0 && /^\s*login\s*$/i.test(String(p[2] || ""))) goIdx = i;
        }
        diagAdd("afill-pick", normHost(host), "user=" + userIdx + " pass=" + passIdx + " go=" + goIdx, "");
        if (userIdx >= 0) { const ok = await aType(userIdx, e.user || ""); diagAdd("afill-user", normHost(host), "ok=" + (ok ? "1" : "0"), ""); }
        if (passIdx >= 0) { const ok = await aType(passIdx, e.pass || ""); diagAdd("afill-pass", normHost(host), "ok=" + (ok ? "1" : "0"), ""); }
        if (goIdx >= 0) {
          const ok = await aTap(goIdx);
          diagAdd("afill-go", normHost(host), "ok=" + (ok ? "1" : "0"), "");
          await new Promise((r) => setTimeout(r, 4000));
          const t3 = await aTree();
          diagAdd("afill-after", normHost(host), t3.replace(/\n/g, " || ").slice(0, 400), "");
          const stillPw = /\|Password/i.test(t3);
          sayVerdict(host, stillPw ? "needslogin" : (t3.length > 400 ? "signedin" : "unknown"),
            "acc pw=" + (stillPw ? "1" : "0") + " nodes=" + (t3.match(/\n/g) || []).length);
        }
        return true;
      }
      if (!/field\|[^|]*password/i.test(tree) && !/\|Password/i.test(tree)) {
        const idx = aPick(tree, wordsFrom((PG && PG.src) || ""));
        diagAdd("apick", normHost(host), "idx=" + idx, "");
        if (idx >= 0) {
          const ok = await aTap(idx);
          await new Promise((r) => setTimeout(r, 2500));
          const tree2 = await aTree();
          diagAdd("atree2", normHost(host), tree2.replace(/\n/g, " || ").slice(0, 500), "");
          diagAdd("atap", normHost(host), "idx=" + idx + " ok=" + (ok ? "1" : "0") + " pw=" + (/\|Password/i.test(tree2) ? "1" : "0"), "");
        }
      }
      return true;
    }
    if (PG.url && !/password:/i.test(String(PG.els || ""))) {
      // qureo's /login is a stage chooser plus a button: the stage is picked first, then the
      // button that leads to the page with the fields. Both are tried in order, and the fill
      // only happens once a password field actually exists.
      const stage = String((settings() && settings().stage) || "الصف الأول الثانوي التعليم العام");
      const hadForm = /password:/i.test(String(PG.els || ""));
      const moved = hadForm ? true : await (async () => {
        diagAdd("signin-clicktry", normHost(host), "els=" + String(PG.els || "").length + " words=" + stage.slice(0, 40), "");
        return await followSignInLink([
        stage, "الصف الأول الثانوي", "الصف الأول",
        "الانتقال إلى تسجيل الدخول للتعلم", "تسجيل الدخول للتعلم", "تسجيل الدخول", "تسجيل دخول",
        "Sign in", "Log in", "Login"
      ]); })();
      diagAdd("signin-after", normHost(host), "moved=" + (moved ? "1" : "0") + " url=" + String(PG.url || "") + " pw=" + (/password:/i.test(String(PG.els || "")) ? "1" : "0"), "");
      if (moved) {
        // The form appeared in place, on the same address: fill it here and submit, then let the
        // page itself say whether it worked. No second window, no URL change to wait for.
        sysSay("لاقيت خانة الباسورد بعد ما دوست «" + String((PG.log || []).slice(-1)[0] || "تسجيل الدخول") + "»، بملأ وأسلّم.");
        const okUser = await pgDo("type", JSON.stringify({ field: "Login ID", value: e.user || "" }));
        diagAdd("signin-fill", normHost(host), "user=" + (okUser ? "1" : "0") + " url=" + String(PG.url || ""), "");
        const okPass = await pgDo("type", JSON.stringify({ field: "Password", value: (e.pass ? "set" : "empty") }));
        diagAdd("signin-fill2", normHost(host), "pass=" + (okPass ? "1" : "0"), "");
        const okGo = await pgDo("click", "Login");
        diagAdd("signin-submit", normHost(host), "ok=" + (okGo ? "1" : "0") + " url=" + String(PG.url || "") + " title=" + String(PG.title || ""), "");
        try { await pgDo("elements", ""); } catch (x) {}
        const stillPw = /password:/i.test(String(PG.els || ""));
        const len = String(PG.text || "").length;
        const kind = (!okUser || !okPass || !okGo) ? "unknown" : (stillPw ? "needslogin" : (len >= 200 ? "signedin" : "unknown"));
        sayVerdict(host, kind, "url=" + String(PG.url || "") + " pw=" + (stillPw ? "1" : "0") + " len=" + len);
        return true;
      }
      sysSay("الصفحة دي مفيهاش خانة باسورد ومفيش لينك دخول واضح، هجرّب أدخل من نفس الصفحة.");
    }
  } catch (x) {}
  N.openSite(url, e.user || "", e.pass || "", host);
  return true;
}

function askSiteSignIn(e) {
  if (!e) return;
  const url = /^https?:\/\//.test(e.site) ? e.site : "https://" + e.site;
  const host = String(e.site).replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  sheet("الدخول على " + host,
    '<div class="empty">هفتح <b>' + esc(host) + '</b> وأسجّل بالحساب <b>' + esc(e.user || "المحفوظ") + '</b> اللي محفوظ على الموبايل ده. كلمة السر مش بتطلع من الجهاز ومش بتوصل للسيرفر.</div>' +
    '<button class="srow" id="siGo"><span class="ic">🔓</span><span>افتح وسجّل</span></button>' +
    '<button class="srow" id="siBrowser"><span class="ic">🌐</span><span>افتح في متصفح الموبايل</span></button>' +
    '<button class="srow" id="siNo"><span class="ic">✕</span><span>لأ، مفيش دخول</span></button>');
  $("siGo").onclick = () => {
    closeSheet();
    if (runSiteSignIn(e)) return;
    toast("الدخول من جوه التطبيق في نسخة الأندرويد بس — هفتحه في تاب");
    window.open(url, "_blank", "noopener");
  };
  $("siBrowser").onclick = () => {
    closeSheet();
    const N = window.Native;
    if (N && N.openInBrowser) { N.openInBrowser(url); return; }
    window.open(url, "_blank", "noopener");
  };
  $("siNo").onclick = () => { closeSheet(); aiSay("تمام، مش هدخل على " + host + "."); };
}

window.onSiteFail = (why) => { try { toast("مش قادر أفتح الموقع: " + String(why || "")); } catch (e) {} };

async function vaultUse(id) {
  const e = V.entries.find((x) => x.id === id);
  if (!e) return;
  vaultTouch();
  askSiteSignIn(e);
  return;
  const url = /^https?:\/\//.test(e.site) ? e.site : "https://" + e.site;
  try {
    await navigator.clipboard.writeText(e.pass);
    setTimeout(() => { navigator.clipboard.writeText("").catch(() => {}); }, 25000);
  } catch (err) {}
  window.open(url, "_blank", "noopener");
  sheet("الدخول", '<div class="empty">فتحت ' + esc(e.site) + ' في تاب جديد، وكلمة السر اتنسخت وبتتمسح من الكليبورد بعد ٢٥ ثانية.</div>' +
    '<button class="srow" id="vCopyU"><span class="ic">👤</span><span>انسخ اسم المستخدم</span></button>' +
    '<button class="srow" id="vCopyP"><span class="ic">🔑</span><span>انسخ كلمة السر</span></button>');
  $("vCopyU").onclick = () => { navigator.clipboard.writeText(e.user).then(() => toast("اتنسخ")); };
  $("vCopyP").onclick = () => {
    navigator.clipboard.writeText(e.pass).then(() => toast("اتنسخت، هتتمسح بعد ٢٥ ثانية"));
    setTimeout(() => { navigator.clipboard.writeText("").catch(() => {}); }, 25000);
  };
}

/* ---------- connectors: a config list, with real connect/disconnect ---------- */
const CONNECTORS = [
  {
    id: "google", name: "Google", icon: "🔵", what: "جوجل كالندر ودرايف وGmail",
    connected: () => !!(S.user && (S.user.providerData || []).some((p) => p.providerId === "google.com")),
    connect: async () => { await linkWithPopup(S.user, new GoogleAuthProvider()); },
    disconnect: async () => { await unlink(S.user, "google.com"); }
  },
  {
    id: "telegram", name: "تيليجرام", icon: "✈️", what: "كود الدخول ورسايل البوت",
    connected: () => !!(settings().phone),
    connect: async () => { closeSheet(); $("gate").hidden = false; toast("ادخل برقمك ووصلك الكود على تيليجرام"); },
    disconnect: async () => { await saveMeta({ settings: { ...settings(), phone: "" } }); }
  },
  {
    id: "contacts", name: "جهات الاتصال", icon: "📇", what: "في نسخة الأندرويد",
    connected: () => false, nativeOnly: true
  },
  {
    id: "calendar", name: "تقويم الموبايل", icon: "📅", what: "في نسخة الأندرويد",
    connected: () => false, nativeOnly: true
  }
];

function openConnectors() {
  const body = CONNECTORS.map((c) => {
    const on = c.connected();
    const right = c.nativeOnly
      ? '<span class="chev" style="font-size:12px;color:var(--dim)">' + (isWrapper ? "من الموصلات" : "APK") + "</span>"
      : '<button data-conn="' + c.id + '" data-on="' + (on ? "1" : "0") + '" style="padding:7px 14px;border-radius:999px;font-size:12.5px;' +
        (on ? "background:var(--card);border:1px solid var(--line);color:var(--txt)" : "background:var(--me);color:#fff") + '">' + (on ? "افصل" : "اربط") + "</button>";
    return '<div class="srow"><span class="ic">' + c.icon + '</span><span>' + c.name +
      '<span class="sub">' + c.what + (on ? " · متصل" : "") + "</span></span>" + right + "</div>";
  }).join("");
  sheet("الموصلات", body + '<div class="empty">القائمة من ملف إعداد واحد، فأي خدمة جديدة تتضاف بسطر. الفصل بيمسح الوصول من التطبيق على طول.</div>');
  for (const b of $("sheet").querySelectorAll("[data-conn]")) b.onclick = async () => {
    const c = CONNECTORS.find((x) => x.id === b.dataset.conn);
    if (!c || c.nativeOnly) return;
    b.disabled = true;
    try {
      if (b.dataset.on === "1") await c.disconnect(); else await c.connect();
      toast("تم");
    } catch (e) {
      toast(errAr(e));
    }
    openConnectors();
  };
}
/* ---------- settings design language, matched to the screens he sent ----------
   One full-screen sheet per screen: circular close on the leading edge, centered title,
   grouped white cards on the off-white canvas, thin line icons, values and chevrons on the
   trailing edge, pill switches. Our own rows stay, presented the same way. */

function sheetPage(title, body, right) {
  $("sheet").innerHTML =
    '<div class="top"><button class="xbtn" data-close aria-label="إغلاق">✕</button><h3>' + esc(title) + "</h3>" +
    (right || '<span class="xsp"></span>') + "</div>" + body;
  $("ov").classList.add("on");
  for (const b of $("sheet").querySelectorAll("[data-close]")) b.onclick = closeSheet;
}

const grp = (title, rows) => '<div class="grp">' + (title ? "<h4>" + esc(title) + "</h4>" : "") + '<div class="card">' + rows + "</div></div>";

function row2(o) {
  const attrs = (o.id ? ' id="' + o.id + '"' : "") + (o.data || "") + (o.disabled ? " disabled" : "");
  return '<button class="srow2' + (o.red ? " red" : "") + '"' + attrs + ">" +
    '<span class="ic2">' + (o.icon || "") + "</span>" +
    '<span class="lb">' + esc(o.label) + (o.sub ? '<span class="sub">' + esc(o.sub) + "</span>" : "") + "</span>" +
    (o.value ? '<span class="val">' + esc(o.value) + "</span>" : "") +
    (o.right || "") +
    (o.chev ? '<span class="chev">›</span>' : "") +
    "</button>";
}

const sw2 = (on, id) => '<span class="sw2' + (on ? " on" : "") + '" id="' + id + '"><i></i></span>';


/* line icons for the settings rows, same weight as the connector marks */
const SET_ICONS = {
  telegram: '<svg viewBox="0 0 24 24"><path d="M20.5 4.6 3.8 10.8c-.6.2-.6 1 .1 1.2l4.2 1.3 1.5 4.4c.2.6 1 .8 1.4.3l2.2-2.4 3.9 2.8c.5.4 1.2.1 1.4-.5l2.4-12.2c.2-.8-.5-1.4-1.2-1.1z"/><path d="M8.1 13.3 17 7.6"/></svg>',
  account: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.4" r="3.4"/><path d="M5.5 20c.9-3.4 3.4-5.2 6.5-5.2s5.6 1.8 6.5 5.2"/></svg>',
  privacy: '<svg viewBox="0 0 24 24"><path d="M12 3.5 5 6.2v5.5c0 4.2 2.8 7.4 7 8.8 4.2-1.4 7-4.6 7-8.8V6.2z"/><path d="M9.3 12.1 11.4 14l3.4-3.6"/></svg>',
  connectors: '<svg viewBox="0 0 24 24"><path d="M10.4 13.6a3.6 3.6 0 0 0 5.1 0l2.2-2.2a3.6 3.6 0 0 0-5.1-5.1l-1.2 1.2"/><path d="M13.6 10.4a3.6 3.6 0 0 0-5.1 0l-2.2 2.2a3.6 3.6 0 0 0 5.1 5.1l1.2-1.2"/></svg>',
  vault: '<svg viewBox="0 0 24 24"><circle cx="9.2" cy="9.2" r="4"/><path d="M12.1 12.1 19 19"/><path d="M15.7 15.7 14.2 17.2"/><path d="M18.1 18.1 16.6 19.6"/></svg>',
  bell: '<svg viewBox="0 0 24 24"><path d="M7.4 10.3a4.6 4.6 0 0 1 9.2 0c0 3.1 1.2 4.4 1.2 4.4H6.2s1.2-1.3 1.2-4.4z"/><path d="M10.4 17.6a1.8 1.8 0 0 0 3.2 0"/></svg>',
  theme: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.4"/><path d="M12 3.6v16.8"/><path d="M12 3.6a8.4 8.4 0 0 1 0 16.8z" fill="currentColor" stroke="none" opacity=".18"/></svg>',
  files: '<svg viewBox="0 0 24 24"><path d="M4 8.2A2.2 2.2 0 0 1 6.2 6h3.3l1.8 2.1h6.5A2.2 2.2 0 0 1 20 10.3v7.5A2.2 2.2 0 0 1 17.8 20H6.2A2.2 2.2 0 0 1 4 17.8z"/></svg>',
  network: '<svg viewBox="0 0 24 24"><circle cx="8.6" cy="9" r="2.9"/><path d="M3.6 19c.7-2.9 2.6-4.4 5-4.4s4.3 1.5 5 4.4"/><circle cx="16.6" cy="8.2" r="2.3"/><path d="M15 13.4c2.5-.5 4.6 1 5.4 3.6"/></svg>',
  info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.4"/><path d="M12 11v5.4"/><circle cx="12" cy="8.1" r="1" fill="currentColor" stroke="none"/></svg>',
  refresh: '<svg viewBox="0 0 24 24"><path d="M19.4 12a7.4 7.4 0 1 1-2.2-5.2"/><path d="M19.6 4.6v4.2h-4.2"/></svg>',
  signout: '<svg viewBox="0 0 24 24"><path d="M14.5 4.5H7.2A1.7 1.7 0 0 0 5.5 6.2v11.6a1.7 1.7 0 0 0 1.7 1.7h7.3"/><path d="M13 12h7"/><path d="M17.2 8.6 20.6 12l-3.4 3.4"/></svg>'
};
const setIcon = (k) => SET_ICONS[k] || SET_ICONS.account;
const THEME_AR = { system: "حسب النظام", light: "فاتح", dark: "غامق" };

/* ---------- root ---------- */
openSettings = function () {
  const st = settings();
  const name = st.name || (S.user && S.user.displayName) || "Aybo";
  const connCount = CONNECTORS.filter((c) => { try { return c.connected(); } catch (e) { return false; } }).length;
  const body =
    '<div class="avatar"><img src="logo-mark-512.png" alt=""></div>' +
    '<div class="headname">Aybo</div>' +
    grp("", row2({ icon: setIcon("telegram"), label: "تيليجرام", value: st.phone || "مش مربوط", chev: true, data: ' data-s="contact"' })) +
    grp("", row2({ icon: setIcon("account"), label: "حسابك", chev: true, data: ' data-s="account"' }) +
      row2({ icon: setIcon("privacy"), label: "الخصوصية", chev: true, data: ' data-s="privacy"' }) +
      row2({ icon: setIcon("connectors"), label: "الموصلات", value: connCount ? connCount + (connCount === 1 ? " موصل" : " موصلين") : "", chev: true, data: ' data-s="connectors"' }) +
      row2({ icon: setIcon("vault"), label: "الخزنة", chev: true, data: ' data-s="vault"' })) +
    grp("", row2({ icon: setIcon("bell"), label: "الإشعارات", right: sw2(settings().notify !== false && notifAllowed(), "swNotif"), id: "notifRow" }) +
      row2({ icon: setIcon("theme"), label: "المظهر", value: THEME_AR[st.theme || "system"], right: '<span class="chev">⌄</span>', data: ' data-s="theme"' })) +
    grp("التطبيق",
      row2({ icon: setIcon("info"), label: "النسخة", value: versionLabel() }) +
      row2({ icon: setIcon("info"), label: "الحصة النهاردة", value: quotaText(), sub: quotaSub(), id: "quotaRow" }) +
      row2({ icon: setIcon("refresh"), label: updInfo ? "فيه نسخة جديدة (" + (updInfo.name || updInfo.code) + ")" : "اتأكد من التحديث",
             sub: updDiag.why === "تمام" ? "آخر فحص: نسخة الموقع " + (updDiag.seen || "?") + "، اللي عندك " + (updDiag.have || "?") : updDiag.why,
             chev: true, id: "updCheck", red: !!updInfo }) +
      (updDiag.err ? '<div class="note">' + esc(updDiag.err) + "</div>" : "") +
      (lastCrash() ? row2({ icon: setIcon("info"), label: "آخر مرة وقف", sub: String(lastCrash()).slice(0, 400), red: true, id: "crashRow" }) : "")) +
    grp("", row2({ icon: "🔖", label: "المحفوظات", value: savedMsgs().length ? String(savedMsgs().length) : "", chev: true, id: "savedRow" }) +
      row2({ icon: setIcon("files"), label: "الملفات", chev: true, data: ' data-s="files"' })) +
    grp("", row2({ icon: setIcon("signout"), label: "تسجيل الخروج", red: true, chev: true, data: ' data-s="signout"' }));
  sheetPage("Aybo", body);
  for (const b of $("sheet").querySelectorAll("[data-s]")) b.onclick = () => settingsGo(b.dataset.s);
  const sr = $("savedRow");
  if (sr) sr.onclick = () => sheetSaved();
  const cr = $("crashRow");
  if (cr) cr.onclick = () => { try { localStorage.removeItem("ay_crash"); } catch (e) {} openSettings(); };
  const uc = $("updCheck");
  if (uc) uc.onclick = async () => {
    if (updInfo) { startUpdate(); return; }
    await checkUpdate(false);
    openSettings();
  };
  // The whole row is the control, not only the small switch: tapping the words did nothing.
  const nrow = $("notifRow");
  if (nrow) nrow.onclick = (e) => { const sw0 = $("swNotif"); if (sw0 && e.target !== sw0) sw0.click(); };
  const sw = $("swNotif");
  if (sw) sw.onclick = async (e) => {
    e.stopPropagation();
    if (!notifAllowed()) {
      const r = await Notification.requestPermission().catch(() => "denied");
      if (r !== "granted") { toast("من إعدادات الموبايل: التطبيقات ← Aybo ← الإشعارات"); return; }
    }
    await saveMeta({ settings: { ...settings(), notify: !(settings().notify !== false) } });
    openSettings();
  };
};

/* ---------- account ---------- */
sheetAccount = function () {
  const st = settings();
  const body = grp("معلومات الحساب",
    row2({ icon: "👤", label: "الاسم", value: st.name || (S.user && S.user.displayName) || "—", chev: true, data: ' data-f="name"' }) +
    row2({ icon: "📱", label: "الرقم", value: st.phone || "—", chev: true, data: ' data-f="phone"' }) +
    row2({ icon: "✉️", label: "الإيميل", value: st.email || (S.user && S.user.email) || "—", chev: true, data: ' data-f="email"' }) +
    row2({ icon: "🔐", label: "Secure sign-in", value: S.user && !S.user.isAnonymous ? "مفعّل" : "مش مفعّل", chev: true, data: ' data-f="secure"' })
  );
  sheetPage("حسابك", body);
  for (const b of $("sheet").querySelectorAll("[data-f]")) b.onclick = () => {
    const k = b.dataset.f;
    if (k === "secure") { toast(S.user && !S.user.isAnonymous ? "داخل بحساب موثّق" : "ادخل بكود تيليجرام أو جوجل"); return; }
    editField(k, { name: "الاسم", phone: "الرقم", email: "الإيميل" }[k], settings()[k] || (k === "email" ? (S.user && S.user.email) : "") || "");
  };
};

function editField(key, label, value) {
  sheetPage(label, '<label class="field"><span>' + esc(label) + '</span><input id="efVal" value="' + esc(value || "") + '"></label>' +
    '<button class="srow2" id="efSave"><span class="ic2">✓</span><span class="lb">حفظ</span></button>');
  $("efSave").onclick = async () => {
    const v = $("efVal").value.trim();
    await saveMeta({ settings: { ...settings(), [key]: v } });
    if (key === "name" && S.user && v && !isWrapper) { try { await updateProfile(S.user, { displayName: v }); } catch (e) {} }
    toast("اتحفظ");
    sheetAccount();
  };
}

/* ---------- privacy ---------- */
sheetPrivacy = function () {
  const st = settings();
  const body =
    grp("البيانات والخصوصية",
      row2({ icon: "🧪", label: "تحسين Aybo للجميع", sub: "لو مقفول، بياناتك مش بتتستخدم في التدريب.", right: sw2(st.training !== false, "pvTrain") }) +
      row2({ icon: "🔎", label: "مين يقدر يلاقيك برقمك", sub: "اللي عنده رقمك في جهات اتصاله.", value: st.findable === false ? "مقفول" : "الكل", right: '<span class="chev">⌄</span>', id: "pvFind" })
    ) +
    grp("", row2({ icon: "🧹", label: "حذف البيانات الخارجية", chev: true, id: "pvExt" }) +
      row2({ icon: "🧽", label: "حذف بيانات الموقع", chev: true, id: "pvSite" })) +
    grp("", row2({ icon: "🗑️", label: "حذف الحساب", red: true, chev: true, id: "pvAcc" }));
  sheetPage("الخصوصية", body);
  $("pvTrain").onclick = async () => { await saveMeta({ settings: { ...settings(), training: !(settings().training !== false) } }); sheetPrivacy(); };
  $("pvFind").onclick = async () => { await saveMeta({ settings: { ...settings(), findable: settings().findable === false } }); sheetPrivacy(); };
  $("pvExt").onclick = async () => { await clearLocal(); toast("اتمسحت البيانات الخارجية"); };
  $("pvSite").onclick = async () => { await clearLocal(); toast("اتمسحت بيانات الموقع"); };
  $("pvAcc").onclick = () => {
    sheetPage("حذف الحساب", grp("", row2({ icon: "🗑️", label: "امسح كل حاجة", sub: "الرسايل والثريدات والإعدادات نهائيًا", red: true, id: "delYes" })));
    $("delYes").onclick = async () => {
      try {
        const docs = await getDocs(msgsCol());
        const b = writeBatch(S.db);
        docs.forEach((d) => b.delete(d.ref));
        b.delete(doc(S.db, ...msgPath()));
        await b.commit();
        S.msgs = []; S.meta = { threads: {}, settings: {}, draft: null };
        localStorage.clear(); render(); closeSheet(); toast("اتمسح");
      } catch (e) { toast(errAr(e)); }
    };
  };
};

/* ---------- connectors ---------- */
openConnectors = function () {
  const mine = CONNECTORS.filter((c) => !c.nativeOnly);
  const native = CONNECTORS.filter((c) => c.nativeOnly);
  const recommended = mine.filter((c) => { try { return !c.connected(); } catch (e) { return true; } });
  const connected = mine.filter((c) => { try { return c.connected(); } catch (e) { return false; } });

  const recRows = recommended.map((c) => row2({ icon: c.icon, label: c.name, sub: c.what, value: "اربط", chev: true, data: ' data-conn="' + c.id + '" data-on="0"' })).join("") || row2({ icon: "✓", label: "كله مربوط", disabled: true });
  const conRows = connected.map((c) => row2({ icon: c.icon, label: c.name, sub: c.what, right: '<span class="dots">•••</span>', data: ' data-conn="' + c.id + '" data-on="1"' })).join("");
  const natRows = native.map((c) => row2({ icon: c.icon, label: c.name, sub: isWrapper ? "من موصلات الأندرويد" : "في نسخة الأندرويد بس", value: isWrapper ? "اربط" : "APK", chev: true, data: ' data-conn="' + c.id + '" data-on="0"' })).join("");

  const body = grp("مقترح", recRows) + (conRows ? grp("متصل", conRows) : "") + grp("موصلات الموبايل", natRows);
  sheetPage("الموصلات", body, '<button class="xbtn" id="cnSearch" aria-label="بحث">⌕</button>');
  $("cnSearch").onclick = () => toast("البحث في الموصلات لسه مش موجود");
  for (const b of $("sheet").querySelectorAll("[data-conn]")) b.onclick = async () => {
    const c = CONNECTORS.find((x) => x.id === b.dataset.conn);
    if (!c) return;
    if (c.nativeOnly) { closeSheet(); if (isWrapper) sheetConnectors(); else toast("دي في نسخة الأندرويد"); return; }
    b.disabled = true;
    try { if (b.dataset.on === "1") await c.disconnect(); else await c.connect(); toast("تم"); }
    catch (e) { toast(errAr(e)); }
    openConnectors();
  };
};

/* ---------- vault ---------- */
openVault = function () {
  const rec = vaultRec();
  if (!rec) return vaultSetupSheet();
  if (!V.key) return vaultUnlockSheet();
  return vaultListSheet();
};

vaultSetupSheet = function () {
  sheetPage("الخزنة",
    grp("", row2({ icon: "🔑", label: "أنشئ خزنة", sub: "PIN بين ٦ و٨ أرقام. المفتاح بيتولد على الجهاز.", chev: true, id: "vNew" })) +
    '<div class="note">لو نسيت الـPIN مفيش استرجاع، والباسوردات مش بتخرج من الجهاز غير مشفّرة.</div>');
  $("vNew").onclick = () => {
    sheetPage("PIN جديد",
      '<label class="field"><span>PIN</span><input id="vPin" type="password" inputmode="numeric" autocomplete="new-password"></label>' +
      '<label class="field"><span>تأكيد الـPIN</span><input id="vPin2" type="password" inputmode="numeric" autocomplete="new-password"></label>' +
      grp("", row2({ icon: "✓", label: "إنشاء", id: "vCreate" })));
    $("vCreate").onclick = async () => {
      const p1 = $("vPin").value.trim(), p2 = $("vPin2").value.trim();
      if (p1.length < 6) return toast("خليها ٦ أرقام على الأقل");
      if (p1 !== p2) return toast("الـPIN مش متطابق");
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const key = await deriveKey(p1, salt, V.iter);
      const check = await encText(key, "ayoub-ai-vault-v1");
      await saveVault({ salt: b64(salt), iter: V.iter, check, entries: [] });
      V.key = key; V.salt = salt; V.entries = [];
      vaultTouch(); toast("الخزنة جاهزة"); vaultListSheet();
    };
  };
};

vaultUnlockSheet = function () {
  sheetPage("الخزنة مقفولة",
    '<label class="field"><span>PIN</span><input id="vPin" type="password" inputmode="numeric" autocomplete="current-password"></label>' +
    grp("", row2({ icon: "🔓", label: "افتح", id: "vOpen" })) +
    (isWrapper ? "" : '<div class="note">البصمة محتاجة نسخة الأندرويد.</div>'));
  $("vOpen").onclick = async () => {
    const rec = vaultRec();
    const pin = $("vPin").value.trim();
    if (!pin) return;
    try {
      const key = await deriveKey(pin, unb64(rec.salt), rec.iter);
      if (await decText(key, rec.check) !== "ayoub-ai-vault-v1") throw new Error("bad");
      V.key = key;
      V.entries = await Promise.all((rec.entries || []).map(async (e) => ({ id: e.id, site: e.site, user: await decText(key, e.user), pass: await decText(key, e.pass) })));
      vaultTouch(); vaultListSheet();
    } catch (e) { toast("الـPIN غلط"); }
  };
};

vaultListSheet = function () {
  const rows = V.entries.map((e) => {
    const seen = siteFactLabel(e.site);
    return row2({ icon: "🌐", label: e.site, sub: e.user + (seen ? " · " + seen : ""), value: "دخول", chev: true, data: ' data-vopen="' + e.id + '"' });
  }).join("") || row2({ icon: "🌐", label: "مفيش حسابات محفوظة", disabled: true });
  sheetPage("الخزنة",
    grp("", row2({ icon: "🌐", label: "دخول المواقع", value: String(V.entries.length), chev: true, id: "vTab1" })) +
    grp("", row2({ icon: "💳", label: "الكروت", value: "0", chev: true, disabled: true }) +
      row2({ icon: "🪪", label: "معلومات شخصية", value: "0", chev: true, disabled: true })) +
    grp("محفوظ", rows) +
    grp("", row2({ icon: "➕", label: "ضيف حساب", id: "vAdd" }) + row2({ icon: "🔒", label: "اقفل الخزنة", id: "vLock" })) +
    '<div class="note">كلمة السر بتتفك في الذاكرة وقت الفتح بس، والملء التلقائي جوه صفحات المواقع مش مسموح من المتصفح.</div>',
    '<button class="xbtn" id="vAddTop" aria-label="إضافة">+</button>');
  for (const b of $("sheet").querySelectorAll("[data-vopen]")) b.onclick = () => vaultUse(b.dataset.vopen);
  $("vAdd").onclick = vaultAddSheet;
  $("vAddTop").onclick = vaultAddSheet;
  $("vLock").onclick = () => { lockVault("manual"); closeSheet(); };
};

vaultAddSheet = function () {
  sheetPage("حساب جديد",
    '<label class="field"><span>الموقع</span><input id="vSite" placeholder="github.com" autocapitalize="none"></label>' +
    '<label class="field"><span>اسم المستخدم</span><input id="vUser" autocapitalize="none"></label>' +
    '<label class="field"><span>كلمة السر</span><input id="vPass" type="password" autocomplete="new-password"></label>' +
    grp("", row2({ icon: "💾", label: "احفظ مشفّر", id: "vSave" })));
  $("vSave").onclick = async () => {
    if (!V.key) return openVault();
    const site = $("vSite").value.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    const user = $("vUser").value.trim();
    const pass = $("vPass").value;
    if (!site || !pass) return toast("لازم الموقع وكلمة السر");
    const entry = { id: nid(), site, user: await encText(V.key, user), pass: await encText(V.key, pass), ts: now() };
    await saveVault({ ...vaultRec(), entries: [...(vaultRec().entries || []), entry] });
    V.entries.push({ id: entry.id, site, user, pass });
    vaultTouch(); toast("اتحفظ مشفّر"); vaultListSheet();
  };
};

vaultUse = async function (id) {
  const e = V.entries.find((x) => x.id === id);
  if (!e) return;
  vaultTouch();
  const url = /^https?:\/\//.test(e.site) ? e.site : "https://" + e.site;
  // In the app, tapping a saved site signs in inside the hidden browser and reports what it saw.
  // A new tab and a copied password is the browser fallback, never what the app does.
  const NB = window.Native;
  if (isWrapper && NB && NB.signIn) {
    const r = startSignIn(NB, url, e.user, e.pass, e.site);
    try { closeSheet(); } catch (err) {}
    if (r.indexOf("started") === 0) sysSay("بسجّل الدخول على " + e.site + " في الخلفية من غير ما أفتح حاجة قدامك. النتيجة هتوصلك هنا من التطبيق نفسه.");
    else sysSay("حاولت أبدأ الدخول على " + e.site + " ومعرفتش: " + String(r).replace(/^err:/, "").slice(0, 140));
    return;
  }
  try { await navigator.clipboard.writeText(e.pass); setTimeout(() => { navigator.clipboard.writeText("").catch(() => {}); }, 25000); } catch (err) {}
  window.open(url, "_blank", "noopener");
  sheetPage("الدخول",
    grp("", row2({ icon: "👤", label: "انسخ اسم المستخدم", value: e.user.slice(0, 18), id: "vCopyU" }) +
      row2({ icon: "🔑", label: "انسخ كلمة السر", value: "••••••", id: "vCopyP" })) +
    '<div class="note">فتحت ' + esc(e.site) + ' في تاب جديد، وكلمة السر بتتمسح من الكليبورد بعد ٢٥ ثانية.</div>');
  $("vCopyU").onclick = () => navigator.clipboard.writeText(e.user).then(() => toast("اتنسخ"));
  $("vCopyP").onclick = () => { navigator.clipboard.writeText(e.pass).then(() => toast("اتنسخت")); setTimeout(() => { navigator.clipboard.writeText("").catch(() => {}); }, 25000); };
};

/* ---------- notifications / appearance / files / sign out ---------- */
sheetNotify = function () {
  const perm = typeof Notification !== "undefined" ? Notification.permission : "unsupported";
  sheetPage("الإشعارات",
    grp("", row2({ icon: "🔔", label: "الإشعارات", sub: perm === "denied" ? "مقفولة من إعدادات الموبايل" : "ردود المساعد وطلبات الموافقة", right: sw2(settings().notify !== false && perm === "granted", "ntSw") })) +
    grp("", row2({ icon: "⚙️", label: "Open Settings", chev: true, id: "ntOpen" })) +
    '<div class="note">' + (isWrapper ? "في تطبيق الأندرويد تقدر ترد على الرسالة من الإشعار." : "في المتصفح مفيش رد من الإشعار: تدوس عليه يفتح الشات.") + "</div>");
  $("ntSw").onclick = async () => {
    if (perm === "granted") { await saveMeta({ settings: { ...settings(), notify: !(settings().notify !== false) } }); sheetNotify(); return; }
    const r = await Notification.requestPermission().catch(() => "denied");
    if (r === "granted") await saveMeta({ settings: { ...settings(), notify: true } });
    sheetNotify();
  };
  $("ntOpen").onclick = () => { if (window.Native && window.Native.settings) window.Native.settings(); else toast("من إعدادات الموبايل: التطبيقات ← Aybo ← الإشعارات"); };
};

sheetTheme = function () {
  const t = settings().theme || "system";
  const pick = (k, label) => row2({ icon: t === k ? "✓" : " ", label, value: t === k ? "" : "", right: "", data: ' data-th="' + k + '"' });
  sheetPage("المظهر", grp("", pick("system", "System") + pick("light", "Light") + pick("dark", "Dark")) + '<div class="note">الاختيار على الموبايل ده بس.</div>');
  for (const b of $("sheet").querySelectorAll("[data-th]")) b.onclick = async () => {
    await saveMeta({ settings: { ...settings(), theme: b.dataset.th } });
    applyTheme(); sheetTheme();
  };
};

sheetFiles = function () {
  const items = S.msgs.filter((m) => m.media).slice().reverse();
  const rows = items.slice(0, 30).map((m) =>
    row2({ icon: m.media.kind === "image" ? "🖼️" : m.media.kind === "audio" ? "🎤" : m.media.kind === "video" ? "🎬" : "📎", label: m.media.name || (m.media.kind === "image" ? "صورة" : "ملف"), sub: fmtD(m.ts) + " · " + bytes(m.media.size || 0), chev: true, data: ' data-file="' + m.id + '"' })
  ).join("") || row2({ icon: "📁", label: "مفيش ملفات لسه", disabled: true });
  sheetPage("الملفات", grp("الأحدث", rows), '<button class="xbtn" id="fSearch" aria-label="بحث">⌕</button>');
  $("fSearch").onclick = () => toast("البحث في الملفات لسه مش موجود");
  for (const b of $("sheet").querySelectorAll("[data-file]")) b.onclick = async () => {
    const blob = await idb.get(b.dataset.file);
    if (!blob) return toast("الملف على الجهاز اللي اتبعت منه بس");
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = (S.msgs.find((m) => m.id === b.dataset.file)?.media?.name) || "file";
    a.click(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
};

sheetSignOut = function () {
  sheetPage("تسجيل الخروج",
    grp("", row2({ icon: "🚪", label: "تسجيل الخروج", sub: "بيقفل الشات على الجهاز ده، وحسابك بيفضل", red: true, id: "soYes" })));
  $("soYes").onclick = async () => {
    try { await signOut(S.auth); } catch (e) {}
    closeSheet(); $("gate").hidden = false; toast("خرجت. تقدر تدخل تاني");
  };
};

/* boot() ran before these overrides existed, so re-point the entry points at the new screens. */
(function rebind() {
  const av = document.getElementById("av");
  if (av) av.onclick = openSettings;
})();

/* ---------- one conversation across surfaces ----------
   The bot keeps its own memory on the server; the app imports what was said on Telegram and
   writes its own turns back (in /api/appchat), so the thread continues instead of forking. */
let importedOnce = false;
async function importBotHistory() {
  if (importedOnce || !S.user || !S.uid) return;
  importedOnce = true;
  try {
    const tok = await S.user.getIdToken();
    const r = await fetch("https://ayoub-ai-wa.vercel.app/api/apphistory", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: tok })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !Array.isArray(j.turns) || !j.turns.length) return;
    const key = (role, text) => (role === "user" ? "user:" : "ai:") + String(text || "").trim().slice(0, 120);
    const have = new Set(S.msgs.map((m) => key(m.role, m.text)));
    let added = 0;
    for (const t of j.turns) {
      if (!t.text || have.has(key(t.role, t.text))) continue;
      const rec = { id: nid(), role: t.role === "user" ? "user" : "ai", ts: t.ts || now(), text: t.text, threadId: null, imported: true };
      S.msgs.push(rec); have.add(key(t.role, t.text)); added++;
      try { await setDoc(doc(S.db, ...msgPath(), "messages", rec.id), rec); } catch (e) {}
    }
    if (added) { S.msgs.sort((a, b) => (a.ts || 0) - (b.ts || 0)); render(); toast("جبت " + added + " رسالة من تيليجرام"); }
  } catch (e) { console.warn("history", e.message); }
}
setTimeout(importBotHistory, 2500);
/* ---------- Trusted Network: consent between two Aybo accounts ----------
   Nothing here connects two accounts by itself. A request has to be accepted on the
   other side, and the server refuses to relay anything without an accepted record.
   The identifier shown is random; the phone number never leaves the server. */

const PEER_API = "https://ayoub-ai-wa.vercel.app/api/peer";
let openNetwork = null, openNetChat = null;
let netTimer = 0;
const netStop = () => { if (netTimer) { clearInterval(netTimer); netTimer = 0; } };

async function peerCall(action, extra) {
  const tok = await S.user.getIdToken();
  const r = await fetch(PEER_API, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(Object.assign({ action, token: tok }, extra || {})),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j && j.msg) || "مش قادر أوصل للسيرفر");
  if (j && j.ok === false) throw new Error(j.msg || "مش قادر");
  return j || {};
}

const copyText = (t) => {
  try { navigator.clipboard.writeText(t); toast("اتنسخ"); }
  catch (e) {
    const a = document.createElement("textarea"); a.value = t; document.body.appendChild(a);
    a.select(); try { document.execCommand("copy"); toast("اتنسخ"); } catch (x) { toast(t); } a.remove();
  }
};

openNetwork = async function () {
  netStop();
  sheetPage("الشبكة الموثوقة", '<div class="grp"><div class="card"><div class="srow2"><span class="lb">بجيب بياناتك…</span></div></div></div>');
  let me, reqs, conns, invs;
  try {
    const out = await Promise.all([peerCall("me"), peerCall("requests"), peerCall("connections"), peerCall("invites")]);
    me = out[0]; reqs = out[1]; conns = out[2]; invs = out[3];
  } catch (e) {
    sheetPage("الشبكة الموثوقة", grp("", row2({ icon: "⚠️", label: "مش قادر أوصل", sub: e.message || "جرّب تاني" })));
    return;
  }
  const reqRows = reqs.list.length
    ? reqs.list.map((r) => row2({ icon: "👤", label: r.name, sub: "طلب اتصال", chev: true, id: "nreq_" + r.id.replace("-", "") })).join("")
    : row2({ icon: "📭", label: "مفيش طلبات", sub: "لما حد يبعتلك دعوة وتقبلها تظهر هنا", disabled: true });
  const connRows = conns.list.length
    ? conns.list.map((c) => row2({ icon: "🤝", label: c.name, sub: "متصل", chev: true, id: "ncon_" + c.id.replace("-", "") })).join("")
    : row2({ icon: "🔗", label: "مفيش اتصالات", sub: "مفيش حد متصل بحسابك دلوقتي", disabled: true });
  const invRows = invs.invites.length
    ? invs.invites.map((i) => row2({
        icon: i.revoked ? "🚫" : i.exp > Date.now() ? "🎟️" : "⌛",
        label: i.code,
        sub: i.revoked ? "ملغية" : i.exp > Date.now() ? "شغالة · استخدمت " + i.uses + "/" + i.max : "انتهت",
        value: i.revoked ? "" : "إلغاء", id: "ninv_" + i.code.replace(/-/g, ""),
      })).join("")
    : row2({ icon: "🎟️", label: "مفيش دعوات", sub: "اعمل دعوة وابعت الكود لحد تثق فيه", disabled: true });
  const body =
    grp("معرّفك",
      row2({ icon: "🆔", label: "المعرّف", value: me.id, id: "netId" }) +
      row2({ icon: "✏️", label: "اسمك للشبكة", value: me.name, chev: true, id: "netName" })) +
    grp("طلبات اتصال", reqRows) +
    grp("اتصالاتك", connRows) +
    grp("دعواتك", row2({ icon: "➕", label: "اعمل دعوة جديدة", sub: "كود لمرة واحدة، 7 أيام", id: "netNew" }) + invRows) +
    grp("", row2({ icon: "🔐", label: "إزاي بيتخزن", sub: "رقمك مش بيطلع للسيرفر ولا للطرف التاني", chev: true, id: "netHow" }));
  sheetPage("الشبكة الموثوقة", body);
  $("netId").onclick = () => copyText(me.id);
  $("netName").onclick = () => {
    sheetPage("اسمك للشبكة", '<label class="field"><span>الاسم اللي هيشوفوه</span><input id="nnVal" value="' + esc(me.name) + '"></label>' +
      '<button class="srow2" id="nnSave"><span class="ic2">✓</span><span class="lb">حفظ</span></button>');
    $("nnSave").onclick = async () => {
      try { await peerCall("rename", { name: $("nnVal").value.trim() }); toast("اتحفظ"); openNetwork(); }
      catch (e) { toast(errAr(e)); }
    };
  };
  $("netNew").onclick = async () => {
    try {
      const r = await peerCall("invite");
      sheetPage("دعوة جديدة", grp("ابعت الكود ده", row2({ icon: "🎟️", label: r.code, sub: "لمرة واحدة · 7 أيام", id: "nnewCode" })) +
        grp("", row2({ icon: "📋", label: "انسخ الكود", id: "nnewCopy" }) + row2({ icon: "↩️", label: "رجوع", id: "nnewBack" })));
      $("nnewCopy").onclick = () => copyText(r.code);
      $("nnewCode").onclick = () => copyText(r.code);
      $("nnewBack").onclick = () => openNetwork();
    } catch (e) { toast(errAr(e)); }
  };
  $("netHow").onclick = () => sheetPage("إزاي بيتخزن", grp("الخصوصية",
    row2({ icon: "🆔", label: "معرّف عشوائي", sub: "مش مبني على رقمك ولا إيميلك" }) +
    row2({ icon: "🔒", label: "رقمك على السيرفر بس", sub: "مش بيتبعت لأي حساب تاني ولا بيظهر في الدعوة" }) +
    row2({ icon: "✅", label: "مفيش اتصال من غير قبول", sub: "الدعوة بتعمل طلب، والطرف التاني لازم يقبل" }) +
    row2({ icon: "🚫", label: "الكود الملغي أو المنتهي مش بيوصل", sub: "وبيتلغي في أي وقت من الشاشة دي" }) +
    row2({ icon: "📤", label: "لو الكود اتسرّب", sub: "أقصى حاجة: طلب اتصال ترفضه. مش بيقرا حاجة ومش بيعرف رقمك" })));
  for (const r of reqs.list) {
    const el = $("nreq_" + r.id.replace("-", "")); if (!el) continue;
    el.onclick = () => {
      sheetPage("طلب اتصال", grp(r.name, row2({ icon: "👤", label: "عايز يتصل بحسابك", sub: "مش هيوصل حاجة قبل ما تقبل" })) +
        grp("", row2({ icon: "✅", label: "أقبل", id: "nAcc" }) + row2({ icon: "✖️", label: "أرفض", red: true, id: "nDec" })));
      $("nAcc").onclick = async () => { try { await peerCall("accept", { id: r.id }); toast("اتقبل"); openNetwork(); } catch (e) { toast(errAr(e)); } };
      $("nDec").onclick = async () => { try { await peerCall("decline", { id: r.id }); toast("اترفض"); openNetwork(); } catch (e) { toast(errAr(e)); } };
    };
  }
  for (const c of conns.list) {
    const el = $("ncon_" + c.id.replace("-", "")); if (!el) continue;
    el.onclick = () => openNetChat(c.id, c.name);
  }
  for (const i of invs.invites) {
    const el = $("ninv_" + i.code.replace(/-/g, "")); if (!el || i.revoked) continue;
    el.onclick = async (ev) => {
      ev.stopPropagation();
      try { await peerCall("revoke", { code: i.code }); toast("اتلغت"); openNetwork(); }
      catch (e) { toast(errAr(e)); }
    };
  }
};

openNetChat = async function (id, name) {
  netStop();
  let msgs = [];
  const mine = [];
  const paint = () => {
    const all = msgs.concat(mine).sort((a, b) => (a.at || 0) - (b.at || 0));
    msgs = all;
    const rows = msgs.length
      ? all.map((m) => '<div class="row ' + (m.from === id ? "ai" : "me") + '"><div class="bub">' + esc(m.text) +
          '<div class="ps">' + new Date(m.at).toLocaleTimeString(LOC(), { hour: "2-digit", minute: "2-digit" }) + "</div></div></div>").join("")
      : '<div class="row ai"><div class="bub">مفيش رسايل لسه. اكتب أول واحدة.</div></div>';
    $("sheet").innerHTML =
      '<div class="top"><button class="xbtn" data-close aria-label="إغلاق">✕</button><h3>' + esc(name) + '</h3><span class="xsp"></span></div>' +
      '<div class="peerwrap"><div class="peerbox" id="peerBox">' + rows + '</div>' +
      '<div class="peerfoot"><div class="cap"><textarea id="peerIn" rows="1" placeholder="رسالة" aria-label="رسالة"></textarea>' +
      '<button class="sndbtn" id="peerSend" aria-label="إرسال">➤</button></div></div></div>';
    for (const b of $("sheet").querySelectorAll("[data-close]")) b.onclick = closeSheet;
    $("peerSend").onclick = send;
    $("peerIn").onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } };
    const wrap = $("sheet").querySelector(".peerwrap");
    if (wrap) wrap.style.height = Math.max(240, $("sheet").clientHeight - 62) + "px";
    const box = $("peerBox"); if (box) box.scrollTop = box.scrollHeight;
  };
  const load = async () => {
    try {
      const r = await peerCall("inbox", { since: 0 });
      const incoming = (r.msgs || []).filter((m) => m.from === id);
      msgs = incoming;
      paint();
    } catch (e) {
      sheetPage(name, grp("", row2({ icon: "⚠️", label: "مش قادر أجيب الرسايل", sub: e.message })));
    }
  };
  const send = async () => {
    const v = ($("peerIn") && $("peerIn").value || "").trim();
    if (!v) return;
    try {
      const sent = await peerCall("send", { to: id, text: v });
      mine.push({ from: "me", text: v, at: (sent && sent.at) || Date.now() });
      const box = document.getElementById("peerIn");
      if (box) box.value = "";
      paint();
    }
    catch (e) { toast(errAr(e)); }
  };
  await load();
  netTimer = setInterval(load, 8000);
};

const _closeSheetNet = closeSheet;
closeSheet = function () { netStop(); _closeSheetNet(); };

const _openSettingsNet = openSettings;
openSettings = function () {
  _openSettingsNet();
  try {
    if ($("netRow")) return;
    const groups = $("sheet").querySelectorAll(".grp");
    const last = groups[groups.length - 1];
    if (!last) return;
    const g = document.createElement("div");
    g.className = "grp";
    g.innerHTML = '<div class="card">' + row2({ icon: setIcon("network"), label: "الشبكة الموثوقة", sub: "اتصال بين حسابك وحساب تاني بموافقة الطرفين", chev: true, id: "netRow" }) + "</div>";
    last.parentNode.insertBefore(g, last);
    $("netRow").onclick = () => openNetwork();
  } catch (e) {}
};

/* part9 re-pointed the header button at its own openSettings before this file ran, so the
   settings entry has to be re-pointed once more, after the network row is part of it. */
try {
  const avBtn = document.getElementById("av");
  if (avBtn) avBtn.onclick = openSettings;
} catch (e) {}

/* ---------- message search: on the device, over his own messages ----------
   Nothing leaves the phone and there is no server index. It searches the messages already
   loaded here, says how many it looked at, and marks old matches instead of hiding them. */

let openSearch = null;

const arNorm = (s) => String(s || "")
  .replace(/[\u0610-\u061A\u064B-\u065F\u0670]/g, "")   // diacritics
  .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ـ/g, "")
  .replace(/[^\p{L}\p{N} ]/gu, " ")
  .replace(/\s+/g, " ")
  .trim()
  .toLowerCase();

function searchMsgs(q) {
  const all = (S.msgs || []).filter((m) => (m.text || "").trim());
  const needle = arNorm(q);
  if (!needle) return { hits: [], scanned: all.length };
  const words = needle.split(" ").filter(Boolean);
  const hits = [];
  for (const m of all) {
    const hay = arNorm(m.text);
    if (!words.every((w) => hay.indexOf(w) >= 0)) continue;
    const at = hay.indexOf(words[0]);
    const src = String(m.text);
    const start = Math.max(0, Math.min(src.length - 1, at - 40));
    hits.push({ m, snip: (start > 0 ? "…" : "") + src.slice(start, start + 120) + (start + 120 < src.length ? "…" : "") });
  }
  hits.sort((a, b) => (b.m.ts || 0) - (a.m.ts || 0));
  return { hits, scanned: all.length };
}

const whenAr = (ts) => {
  if (!ts) return "";
  const d = new Date(ts);
  const days = Math.floor((Date.now() - ts) / 86400000);
  if (days <= 0) return d.toLocaleTimeString(LOC(), { hour: "2-digit", minute: "2-digit" });
  const en = typeof lang === "function" && lang() === "en";
  if (days === 1) return en ? "Yesterday" : "امبارح";
  if (days < 30) return en ? days + " days ago" : "من " + days + " يوم";
  return d.toLocaleDateString(LOC(), { day: "numeric", month: "long", year: "numeric" });
};

openSearch = function () {
  sheetPage("بحث في الرسايل",
    '<label class="field"><span>الكلمة أو الجملة</span><input id="sq" placeholder="اكتب اللي بتدور عليه" autocomplete="off"></label>' +
    '<div id="sres"></div>');
  const q = $("sq");
  const paint = () => {
    const v = q.value.trim();
    const { hits, scanned } = searchMsgs(v);
    const box = $("sres");
    const en = typeof lang === "function" && lang() === "en";
    if (!v) {
      box.innerHTML = '<div class="note">' + (en
        ? 'Searching ' + scanned + ' messages saved on this phone. Nothing is sent to the server.'
        : 'بدور في ' + scanned + ' رسالة محفوظة على الجهاز. مفيش أي حاجة بتتبعت للسيرفر.') + '</div>';
      return;
    }
    if (!hits.length) {
      box.innerHTML = '<div class="note">' + (en
        ? 'No message contains "' + esc(v) + '" among the ' + scanned + ' saved on this phone. If it is very old it may have been deleted from the device.'
        : 'مفيش رسالة فيها «' + esc(v) + '» بين الـ' + scanned + ' رسالة المحفوظة على الجهاز. لو فاكر إنها قديمة قوي، يمكن تكون اتمسحت من الجهاز.') + '</div>';
      return;
    }
    const rows = hits.slice(0, 40).map((h) =>
      '<button class="trow" data-jump="' + h.m.id + '"><span class="tico">' + (h.m.role === "ai" ? "🤖" : "👤") + '</span>' +
      '<span class="tt"><span class="tn">' + esc(h.snip) + '</span><span class="td">' + whenAr(h.m.ts) + (Date.now() - (h.m.ts || 0) > 30 * 86400000 ? " · قديمة" : "") + '</span></span></button>').join("");
    box.innerHTML = rows +
      '<div class="note">' + (en
        ? hits.length + ' of ' + scanned + ' messages on this phone' + (hits.length > 40 ? ', first 40 shown' : '') + '.'
        : hits.length + ' نتيجة من ' + scanned + ' رسالة على الجهاز' + (hits.length > 40 ? '، بأول 40' : '') + '.') + '</div>';
    for (const b of box.querySelectorAll("[data-jump]")) b.onclick = () => {
      const id = b.dataset.jump;
      closeSheet();
      const row = document.querySelector('#list .row[data-i="' + id + '"]');
      if (row) { row.scrollIntoView({ block: "center", behavior: "smooth" }); row.classList.add("hit"); setTimeout(() => row.classList.remove("hit"), 1600); }
      else toast("الرسالة دي مش ظاهرة في الشات دلوقتي، يمكن تكون في ثريد.");
    };
  };
  q.oninput = paint;
  paint();
  q.focus();
};

try {
  const sb = document.getElementById("searchBtn");
  if (sb) sb.onclick = () => openSearch();
} catch (e) {}
/* ---------- sign-in by deep link: the code goes to the chat that opened the link ----------
   Anyone can sign in with a number they control in Telegram. The app asks the server for a
   one-time token, opens the bot with it, and the bot binds that chat. Only that chat can
   receive the code for that sign-in, and the token dies in ten minutes or after one use. */

let linkTimer = 0;

function gateLinkStop() { if (linkTimer) { clearInterval(linkTimer); linkTimer = 0; } }

function ensureLinkButton() {
  const step1 = document.getElementById("gateStep1");
  const tg = document.getElementById("gateTg");
  if (!step1 || !tg) return;
  if (!document.getElementById("gateLink")) {
    const b = document.createElement("button");
    b.id = "gateLink";
    b.className = tg.className;
    b.textContent = "الدخول من تيليجرام";
    b.style.marginTop = "8px";
    tg.parentNode.insertBefore(b, tg);
    tg.textContent = "صاحب الحساب: ابعت الكود على طول";
    tg.style.opacity = ".75";
    tg.style.fontSize = "13px";
  }
  const b = document.getElementById("gateLink");
  b.onclick = startLink;
}

async function startLink() {
  gateErr("");
  gateLinkStop();
  const phoneEl = document.getElementById("gatePhone");
  const phone = (phoneEl.value || "").trim();
  if (phone.replace(/\D/g, "").length < 8) { gateErr("اكتب رقمك كامل الأول"); phoneEl.focus(); return; }
  const b = document.getElementById("gateLink");
  const label = b.textContent;
  b.disabled = true;
  b.textContent = "بجهز اللينك…";
  try {
    const j = await authPost({ action: "linkstart", phone });
    b.textContent = "افتح تيليجرام واضغط Start…";
    try { window.open(j.url, "_blank"); } catch (e) {}
    gateErr("لو تيليجرام مفتحش لوحده، افتح اللينك ده: " + j.url);
    let tries = 0;
    linkTimer = setInterval(async () => {
      tries += 1;
      if (tries > 240) { gateLinkStop(); b.disabled = false; b.textContent = label; gateErr("اللينك انتهى. جرّب تاني."); return; }
      try {
        const r = await authPost({ action: "linkpoll", token: j.token });
        if (r && r.bound) {
          gateLinkStop();
          document.getElementById("gateStep1").hidden = true;
          document.getElementById("gateStep2").hidden = false;
          const msg = document.getElementById("gateMsg");
          if (msg) msg.textContent = "بعتنا كود 6 أرقام في تيليجرام. اكتبه هنا.";
          const code = document.getElementById("gateCode");
          if (code) code.focus();
          gateErr("");
        }
      } catch (e) {
        gateLinkStop();
        b.disabled = false;
        b.textContent = label;
        gateErr(errAr(e));
      }
    }, 2500);
  } catch (e) {
    gateErr(errAr(e));
    b.disabled = false;
    b.textContent = label;
  }
}

try { ensureLinkButton(); } catch (e) {}
/* ---------- sign-in by email first, Telegram second, and the Telegram binding ----------
   Email is the default route: free, no SMS provider, and it works inside the APK where a
   Google popup does not. The phone + Telegram code stays as the owner's second option.
   The binding below is not a sign-in: the account already exists, this only says which
   chat belongs to it, and it can be undone from the app. */

let openTelegramBind = null;

const EMAIL_KEY = "ayoubai-pending-email";
const APP_URL = "https://hussam213.github.io/ayoub-ai/app/";

function gateEmailErr(m) { const el = document.getElementById("gateErr"); if (el) el.textContent = m || ""; }

function ensureEmailGate() {
  const step1 = document.getElementById("gateStep1");
  if (!step1 || document.getElementById("gateEmail")) return;
  const box = document.createElement("div");
  box.id = "gateEmailBox";
  box.innerHTML =
    '<label class="field"><span>إيميلك</span><input id="gateEmail" type="email" inputmode="email" autocomplete="email" placeholder="name@example.com" dir="ltr"></label>' +
    '<button id="gateEmailGo">ابعتلي لينك دخول</button>' +
    '<div class="note" id="gateEmailNote">اللينك بيفتح حسابك على طول لو أول مرة. مفيش باسورد ومفيش رسايل SMS.</div>' +
    '<div class="orsep">أو</div>';
  step1.insertBefore(box, step1.firstChild);
  document.getElementById("gateEmailGo").onclick = sendEmailLink;
  const em = document.getElementById("gateEmail");
  em.onkeydown = (e) => { if (e.key === "Enter") sendEmailLink(); };
}

async function sendEmailLink() {
  gateEmailErr("");
  const el = document.getElementById("gateEmail");
  const btn = document.getElementById("gateEmailGo");
  const email = (el.value || "").trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { gateEmailErr("اكتب إيميل صح"); el.focus(); return; }
  btn.disabled = true;
  const label = btn.textContent;
  btn.textContent = "بيبعت…";
  try {
    await setPersistence(S.auth, browserLocalPersistence);
    await sendSignInLinkToEmail(S.auth, email, { url: APP_URL, handleCodeInApp: true });
    try { localStorage.setItem(EMAIL_KEY, email); } catch (e) {}
    document.getElementById("gateEmailNote").textContent =
      "بعتنا لينك على " + email + ". افتحه من نفس الجهاز وهتدخل على طول. لو مش لاقيه، بص في الـ Spam.";
    gateEmailErr("");
  } catch (e) {
    const code = String((e && e.code) || "");
    if (code.includes("operation-not-allowed")) {
      gateEmailErr("الدخول بالإيميل مش مفعّل في المشروع لسه. صاحب التطبيق لازم يفعّله من Firebase: Authentication ← Sign-in method ← Email/Password ← Email link.");
    } else if (code.includes("unauthorized-continue-uri") || code.includes("invalid-continue-uri")) {
      gateEmailErr("لينك الرجوع مش مسموح في المشروع. لازم يتضاف في Authorized domains.");
    } else {
      gateEmailErr(errAr(e));
    }
  } finally {
    btn.disabled = false;
    btn.textContent = label;
  }
}

/* Completing an email link: Firebase puts the one-time code in the URL. */
async function finishEmailLink() {
  try {
    if (!isSignInWithEmailLink(S.auth, location.href)) return;
    let email = "";
    try { email = localStorage.getItem(EMAIL_KEY) || ""; } catch (e) {}
    if (!email) {
      email = window.prompt("اكتب الإيميل اللي بعتنا عليه اللينك") || "";
      if (!email) return;
    }
    await setPersistence(S.auth, browserLocalPersistence);
    await signInWithEmailLink(S.auth, email, location.href);
    try { localStorage.removeItem(EMAIL_KEY); } catch (e) {}
    await saveMeta({ settings: { ...settings(), email } });
    const g = document.getElementById("gate");
    if (g) g.hidden = true;
    toast("دخلت. أهلاً بيك.");
    try { history.replaceState(null, "", location.pathname); } catch (e) {}
  } catch (e) {
    gateEmailErr(errAr(e));
  }
}

/* ---------- Telegram binding (settings → تيليجرام) ---------- */
let bindTimer = 0;
const BIND_API = "https://ayoub-ai-wa.vercel.app/api/appbind";

async function bindCall(action, extra) {
  const tok = await S.user.getIdToken();
  const r = await fetch(BIND_API, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(Object.assign({ action, token: tok }, extra || {})),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j && j.msg) || "مش قادر أوصل للسيرفر");
  if (j && j.ok === false) throw new Error(j.msg || "مش قادر");
  return j || {};
}

openTelegramBind = async function () {
  if (bindTimer) { clearInterval(bindTimer); bindTimer = 0; }
  let st = {};
  try { st = await bindCall("status"); } catch (e) { sheetPage("تيليجرام", grp("", row2({ icon: "⚠️", label: "مش قادر أجيب الحالة", sub: e.message }))); return; }
  const body = st.bound
    ? grp("مربوط", row2({ icon: "✈️", label: "الشات مربوط بالحساب", sub: "اللي تكتبه للبوت هيبان هنا، وردودك هنا تروح هناك", id: "tbInfo" })) +
      grp("", row2({ icon: "🔌", label: "افصل الربط", red: true, id: "tbOff" }))
    : grp("مش مربوط", row2({ icon: "✈️", label: "اربط تيليجرام بالحساب", sub: "بيفتح البوت مرة واحدة وترجع", id: "tbOn" })) +
      grp("", row2({ icon: "ℹ️", label: "ده مش تسجيل دخول", sub: "حسابك موجود بالفعل، ده بس بيربط الشات بيه" }));
  sheetPage("تيليجرام", body);
  const on = document.getElementById("tbOn");
  if (on) on.onclick = async () => {
    try {
      const j = await bindCall("start");
      try { window.open(j.url, "_blank"); } catch (e) {}
      gateErr("");
      sheetPage("تيليجرام", grp("افتح البوت", row2({ icon: "✈️", label: "دوس Start في تيليجرام", sub: "مستني الربط…" })) +
        grp("", row2({ icon: "↩️", label: "رجوع", id: "tbBack" })));
      document.getElementById("tbBack").onclick = () => openTelegramBind();
      let tries = 0;
      bindTimer = setInterval(async () => {
        tries += 1;
        if (tries > 120) { clearInterval(bindTimer); bindTimer = 0; return; }
        try {
          const r = await bindCall("poll", { bind: j.token });
          if (r.bound) {
            clearInterval(bindTimer); bindTimer = 0;
            toast("اتربط");
            openTelegramBind();
          }
        } catch (e) { clearInterval(bindTimer); bindTimer = 0; }
      }, 2500);
    } catch (e) { toast(errAr(e)); }
  };
  const off = document.getElementById("tbOff");
  if (off) off.onclick = async () => {
    try { await bindCall("unbind"); toast("اتفصل"); openTelegramBind(); } catch (e) { toast(errAr(e)); }
  };
};

/* the settings row for Telegram opens the binding screen */
try {
  const _sg = settingsGo;
  settingsGo = function (k) {
    if (k === "contact") return openTelegramBind();
    return _sg(k);
  };
} catch (e) {}

try { ensureEmailGate(); finishEmailLink(); } catch (e) {}
/* ---------- sign-in screen, final shape ----------
   Two routes only: email, and Google in a browser (Google refuses to run inside the APK).
   Telegram sign-in and the SMS row are gone. Because a Firebase email link opens in whatever
   browser owns the click, the screen also takes the link pasted back into the app, so the
   same link works inside the APK without any new service. */

function gateStep1Html() {
  return (
    '<label class="field"><span>إيميلك</span><input id="gateEmail" type="email" inputmode="email" autocomplete="email" placeholder="name@example.com" dir="ltr"></label>' +
    '<button id="gateEmailGo">ابعتلي لينك دخول</button>' +
    '<div class="note" id="gateEmailNote">اللينك بيفتح حسابك على طول لو أول مرة. مفيش باسورد ومفيش SMS.</div>' +
    '<div class="orsep">بعد ما يوصلك اللينك</div>' +
    '<label class="field"><span>انسخ اللينك من الإيميل والصقه هنا</span><input id="gateLinkPaste" type="text" placeholder="https://ayoub-ai-chat.firebaseapp.com/…" dir="ltr" autocomplete="off"></label>' +
    '<button id="gateLinkGo">دخول باللينك</button>' +
    '<div class="note">افتح الإيميل، دوس مطولة على اللينك وانسخه، وبعدين الصقه هنا. كده الدخول بيتم جوه التطبيق نفسه.</div>' +
    '<div id="gateGoogleWrap"><div class="orsep">أو</div><button id="gateGoogle">الدخول بجوجل</button></div>'
  );
}

function wireGate() {
  const step1 = document.getElementById("gateStep1");
  if (!step1) return;
  if (!document.getElementById("gateLinkPaste")) step1.innerHTML = gateStep1Html();

  const go = document.getElementById("gateEmailGo");
  if (go) go.onclick = sendEmailLink;
  const em = document.getElementById("gateEmail");
  if (em) em.onkeydown = (e) => { if (e.key === "Enter") sendEmailLink(); };

  const pasteBtn = document.getElementById("gateLinkGo");
  if (pasteBtn) pasteBtn.onclick = pasteLinkSignIn;
  const pasteEl = document.getElementById("gateLinkPaste");
  if (pasteEl) pasteEl.onkeydown = (e) => { if (e.key === "Enter") pasteLinkSignIn(); };

  const g = document.getElementById("gateGoogle");
  const gw = document.getElementById("gateGoogleWrap");
  if (gw && isWrapper) gw.style.display = "none";
  if (g) g.onclick = async () => {
    gateEmailErr("");
    try {
      await setPersistence(S.auth, browserLocalPersistence);
      await signInWithPopup(S.auth, new GoogleAuthProvider());
      document.getElementById("gate").hidden = true;
    } catch (e) { gateEmailErr(errAr(e)); }
  };

  // the old code-entry step is no longer part of sign-in
  const step2 = document.getElementById("gateStep2");
  if (step2) step2.hidden = true;
}

async function pasteLinkSignIn() {
  gateEmailErr("");
  const el = document.getElementById("gateLinkPaste");
  const btn = document.getElementById("gateLinkGo");
  const link = (el.value || "").trim();
  if (!link) { gateEmailErr("الصق اللينك اللي وصلك في الإيميل"); el.focus(); return; }
  let email = "";
  try { email = localStorage.getItem(EMAIL_KEY) || ""; } catch (e) {}
  if (!email) {
    const typed = (document.getElementById("gateEmail") || {}).value || "";
    email = String(typed).trim();
  }
  if (!email) { gateEmailErr("اكتب إيميلك فوق الأول، عشان أعرف اللينك بتاع مين."); return; }
  btn.disabled = true;
  const label = btn.textContent;
  btn.textContent = "بيدخل…";
  try {
    if (!isSignInWithEmailLink(S.auth, link)) throw new Error("اللينك ده مش لينك دخول صالح. اتأكد إنك نسخته كامل.");
    await setPersistence(S.auth, browserLocalPersistence);
    await signInWithEmailLink(S.auth, email, link);
    try { localStorage.removeItem(EMAIL_KEY); } catch (e) {}
    await saveMeta({ settings: { ...settings(), email } });
    document.getElementById("gate").hidden = true;
    toast("دخلت. أهلاً بيك.");
  } catch (e) {
    const code = String((e && e.code) || "");
    if (code.includes("invalid-action-code") || code.includes("expired-action-code")) {
      gateEmailErr("اللينك ده انتهى أو اتستخدم. اطلب لينك جديد.");
    } else {
      gateEmailErr(errAr(e));
    }
  } finally {
    btn.disabled = false;
    btn.textContent = label;
  }
}

try { wireGate(); } catch (e) {}
/* ---------- sign-in: a 6-digit code sent to the person's own email ----------
   The server makes the code, mails it from his own Gmail, keeps only a hash, and hands back
   a server-minted account on success. Ten minutes, single use, five wrong tries and it locks.
   Google stays for the browser only, because Google refuses to run inside the APK. */

const CODE_API = "https://ayoub-ai-wa.vercel.app/api/emailcode";
let codeEmail = "";

async function codePost(payload) {
  const r = await fetch(CODE_API, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(j.msg || "مش قادر أكمل دلوقتي. جرّب تاني.");
  return j;
}

function gateMsgEl() { return document.getElementById("gateErr"); }
function gateSay(m) { const el = gateMsgEl(); if (el) el.textContent = m || ""; }

function buildCodeGate() {
  const step1 = document.getElementById("gateStep1");
  const step2 = document.getElementById("gateStep2");
  if (!step1 || !step2) return;

  step1.hidden = false;
  step2.hidden = true;
  step1.innerHTML =
    '<label class="field"><span>إيميلك</span><input id="gateEmail" type="email" inputmode="email" autocomplete="email" placeholder="name@example.com" dir="ltr"></label>' +
    '<button id="gateEmailGo">ابعتلي كود</button>' +
    '<div class="note" id="gateEmailNote">هيبعتلك 6 أرقام على إيميلك. مفيش باسورد ومفيش SMS.</div>' +
    '<div id="gateGoogleWrap"><div class="orsep">أو</div><button id="gateGoogle">الدخول بجوجل</button></div>';

  step2.innerHTML =
    '<div class="note" id="gateCodeTo"></div>' +
    '<label class="field"><span>الكود</span><input id="gateCode" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000" dir="ltr" style="text-align:center;letter-spacing:6px;font-size:20px"></label>' +
    '<button id="gateVerify">دخول</button>' +
    '<div style="height:8px"></div>' +
    '<button id="gateAgain" style="background:none;border:0;color:var(--me);font:inherit;font-size:13px">مش وصلك؟ ابعت كود تاني</button>';

  const em = document.getElementById("gateEmail");
  const go = document.getElementById("gateEmailGo");
  go.onclick = () => askCode(em.value);
  em.onkeydown = (e) => { if (e.key === "Enter") askCode(em.value); };

  const codeEl = document.getElementById("gateCode");
  document.getElementById("gateVerify").onclick = () => useCode(codeEl.value);
  codeEl.onkeydown = (e) => { if (e.key === "Enter") useCode(codeEl.value); };
  document.getElementById("gateAgain").onclick = () => askCode(codeEmail);

  const g = document.getElementById("gateGoogle");
  const gw = document.getElementById("gateGoogleWrap");
  if (gw && isWrapper) gw.style.display = "none";
  if (g) g.onclick = async () => {
    gateSay("");
    try {
      await setPersistence(S.auth, browserLocalPersistence);
      await signInWithPopup(S.auth, new GoogleAuthProvider());
      document.getElementById("gate").hidden = true;
    } catch (e) { gateSay(errAr(e)); }
  };
}

async function askCode(rawEmail) {
  gateSay("");
  const email = String(rawEmail || "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { gateSay("اكتب إيميل صح"); return; }
  const btn = document.getElementById("gateEmailGo");
  const label = btn ? btn.textContent : "";
  if (btn) { btn.disabled = true; btn.textContent = "بيبعت…"; }
  try {
    const j = await codePost({ action: "start", email });
    codeEmail = email;
    document.getElementById("gateStep1").hidden = true;
    document.getElementById("gateStep2").hidden = false;
    document.getElementById("gateCodeTo").textContent = "بعتنالك كود على " + email + ". اكتب الـ6 أرقام هنا. لو مش لاقيه، بص في الـ Spam — أول رسالة من مرسل جديد بتروح هناك.";
    const c = document.getElementById("gateCode");
    if (c) { c.value = ""; c.focus(); }
    gateSay("");
  } catch (e) {
    gateSay(e.message);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = label; }
  }
}

async function useCode(rawCode) {
  gateSay("");
  const code = String(rawCode || "").replace(/\D/g, "");
  if (code.length !== 6) { gateSay("الكود 6 أرقام"); return; }
  const btn = document.getElementById("gateVerify");
  const label = btn ? btn.textContent : "";
  if (btn) { btn.disabled = true; btn.textContent = "بيدخل…"; }
  try {
    const j = await codePost({ action: "verify", email: codeEmail, code });
    try {
      await signInWithEmailAndPassword(S.auth, j.email, j.password);
    } catch (e) {
      const c = String((e && e.code) || "");
      if (c.includes("user-not-found") || c.includes("invalid-credential") || c.includes("invalid-login")) {
        await createUserWithEmailAndPassword(S.auth, j.email, j.password);
      } else throw e;
    }
    await saveMeta({ settings: { ...settings(), email: codeEmail } });
    document.getElementById("gate").hidden = true;
    toast("دخلت. أهلاً بيك.");
  } catch (e) {
    gateSay(errAr(e));
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = label; }
  }
}

try { buildCodeGate(); } catch (e) {}
/* ---------- the connectors sheet, row by row, telling the truth ----------
   Google opens a real Google sign-in page in a browser, and cannot inside the APK: Google
   refuses OAuth in a WebView, which is what produced the bare firebaseapp.com handler page
   that says the action is invalid. Telegram is a binding now, not a sign-in. The two phone
   connectors exist only in the Android build and should say so instead of doing nothing. */

function connAr(e) {
  const c = String((e && (e.code || e.message)) || "");
  if (/popup-blocked/i.test(c)) return "المتصفح منع النافذة. اسمح بالنوافذ المنبثقة وجرّب تاني.";
  if (/popup-closed|cancelled-popup/i.test(c)) return "اتقفلت النافذة قبل ما تخلص. جرّب تاني.";
  if (/unauthorized-domain/i.test(c)) return "الدومين ده مش مسموح في المشروع، لازم يتضاف في Authorized domains.";
  if (/operation-not-allowed/i.test(c)) return "تسجيل جوجل مش مفعّل في المشروع لسه.";
  if (/account-exists-with-different-credential/i.test(c)) return "الإيميل ده متسجل بطريقة تانية.";
  if (/credential-already-in-use/i.test(c)) return "حساب جوجل ده مربوط بحساب تاني بالفعل.";
  return errAr(e);
}

async function googleConnect() {
  if (isWrapper) {
    toast("جوجل مش بيشتغل جوه التطبيق — جوجل بيمنع تسجيل الدخول في WebView. افتح الموقع في المتصفح، أو استخدم كود الإيميل.");
    return;
  }
  try {
    await linkWithPopup(S.user, new GoogleAuthProvider());
    toast("اتربط بجوجل");
  } catch (e) {
    toast(connAr(e));
  }
}

const _openConnectors = openConnectors;
openConnectors = function () {
  _openConnectors();
  const sh = document.getElementById("sheet");
  if (!sh) return;
  for (const b of sh.querySelectorAll("[data-conn]")) {
    const id = b.dataset.conn;
    if (id === "google") {
      b.onclick = async () => { b.disabled = true; await googleConnect(); openConnectors(); };
      if (isWrapper) { b.textContent = "المتصفح بس"; b.style.opacity = ".7"; }
    } else if (id === "telegram") {
      b.textContent = "اربط";
      b.onclick = () => { closeSheet(); openTelegramBind(); };
    } else if (id === "contacts" || id === "calendar") {
      b.onclick = () => toast("دي في نسخة الأندرويد بس. نزّل الـ APK وهتلاقيها في الموصلات.");
    }
  }
  // the phone connectors render as text, so make the whole row answer a tap
  for (const row of sh.querySelectorAll(".srow")) {
    const t = (row.textContent || "");
    if (/جهات الاتصال|تقويم الموبايل/.test(t) && !row.dataset.bound) {
      row.dataset.bound = "1";
      row.onclick = () => toast("دي في نسخة الأندرويد بس. نزّل الـ APK وهتلاقيها في الموصلات.");
    }
  }

  const sb = document.getElementById("cnSearch");
  if (sb) sb.onclick = () => {
    if (document.getElementById("cnq")) { document.getElementById("cnq").focus(); return; }
    const box = document.createElement("div");
    box.className = "grp";
    box.innerHTML = '<label class="field"><span>ابحث في الموصلات</span><input id="cnq" placeholder="جوجل، تيليجرام…" autocomplete="off"></label><div class="note" id="cnqNote"></div>';
    sh.insertBefore(box, sh.querySelector(".grp"));
    const q = document.getElementById("cnq");
    const rows = Array.from(sh.querySelectorAll(".srow2"));
    q.oninput = () => {
      const v = (q.value || "").trim();
      let shown = 0;
      for (const r of rows) {
        const hit = !v || (r.textContent || "").indexOf(v) >= 0;
        r.style.display = hit ? "" : "none";
        if (hit && v) shown++;
      }
      const note = document.getElementById("cnqNote");
      if (note) note.textContent = !v ? "" : (shown ? shown + " نتيجة" : "مفيش موصل بالاسم ده");
    };
    q.focus();
  };
};

try {
  const avb = document.getElementById("av");
  if (avb) avb.onclick = openSettings;
} catch (e) {}
/* ---------- Connectors, rebuilt to the layout he sent ----------
   White sheet, light grey rounded cards, thin inset dividers, section headers above each card.
   Every row answers a tap, search filters the rows by name in Arabic or English, and a row
   that cannot do anything real says so instead of doing nothing. */

const CN_ALIAS = {
  google: 'جوجل قوقل google', telegram: 'تيليجرام تلجرام تليجرام telegram',
  contacts: 'جهات الاتصال contacts', calendar: 'تقويم كالندر calendar',
  github: 'جيت هاب github', outlook: 'اوتلوك أوتلوك outlook', linear: 'لينير linear',
  notion: 'نوشن نوتيون notion', slack: 'سلاك سلاك slack', granola: 'جرانولا granola',
  bank: 'بنك بنوك حسابات bank', shoppay: 'شوب باي shoppay shop pay',
  link: 'لينك link', onepassword: 'ون باسورد 1password',
};

function cnExplain(title, body) {
  sheetPage(title, '<div class="cnnote">' + esc(body) + '</div>' +
    grp("", row2({ icon: "↩️", label: "رجوع", id: "cnBack" })));
  const b = document.getElementById("cnBack");
  if (b) b.onclick = () => openConnectors();
}

function cnRows() {
  const email = (settings().email || (S.user && S.user.email) || "").trim();
  const googleOn = !!(S.user && (S.user.providerData || []).some((p) => p.providerId === "google.com"));
  const tgOn = !!settings().phone;
  return [
    { title: "مقترح", items: [
      { id: "shoppay", name: "Shop Pay", icon: "🛍️" },
      { id: "link", name: "Link", icon: "🔗" },
      { id: "onepassword", name: "1Password", icon: "🔑" },
      { id: "calendar", name: "Calendar", icon: "🗓️" },
    ] },
    { title: "متصل", items: [
      { id: "google", name: "Google Workspace", icon: "🔵", on: googleOn, sub: googleOn ? email : "" },
      { id: "telegram", name: "Telegram", icon: "✈️", on: tgOn, sub: tgOn ? settings().phone : "" },
      { id: "contacts", name: "Contacts", icon: "📇", on: false, sub: "" },
    ] },
    { title: "موصلات تانية", items: [
      { id: "outlook", name: "Outlook", icon: "📧" },
      { id: "linear", name: "Linear", icon: "📐" },
      { id: "notion", name: "Notion", icon: "📓" },
      { id: "slack", name: "Slack", icon: "💬" },
      { id: "granola", name: "Granola", icon: "🎙️" },
      { id: "bank", name: "Bank accounts", icon: "🏦" },
    ] },
  ];
}

function cnRowHtml(it) {
  const right = it.on
    ? '<span class="cndots">•••</span>'
    : '<span class="cnact">اربط</span><span class="cnchev">›</span>';
  return '<button class="cnrow" data-cn="' + it.id + '">' +
    '<span class="cnico">' + it.icon + "</span>" +
    '<span class="cnmain"><span class="cnname">' + esc(it.name) + "</span>" +
    (it.sub ? '<span class="cnsub">' + esc(it.sub) + "</span>" : "") + "</span>" +
    '<span class="cnright">' + right + "</span></button>";
}

openConnectors = function () {
  const secs = cnRows();
  const body = '<div class="cnwrap" id="cnWrap">' + secs.map((s, i) =>
    '<div class="cnsec" data-sec="' + i + '">' + esc(s.title) + "</div>" +
    '<div class="cncard" data-card="' + i + '">' + s.items.map(cnRowHtml).join("") + "</div>").join("") +
    '<div class="cnnote" id="cnEmpty" hidden>مفيش موصل بالاسم ده.</div></div>';
  sheetPage("الموصلات", body, '<button class="xbtn" id="cnSearch" aria-label="بحث">⌕</button>');
  const sh = document.getElementById("sheet");
  if (sh) sh.classList.add("cn-sheet");

  const search = document.getElementById("cnSearch");
  if (search) search.onclick = () => {
    let q = document.getElementById("cnq");
    if (q) { q.focus(); return; }
    const box = document.createElement("div");
    box.className = "cnsearchbox";
    box.innerHTML = '<input id="cnq" placeholder="ابحث: جوجل، Google، تيليجرام…" autocomplete="off">';
    const wrap = document.getElementById("cnWrap");
    wrap.parentNode.insertBefore(box, wrap);
    q = document.getElementById("cnq");
    const norm = (s) => String(s || "").toLowerCase().replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ").trim();
    q.oninput = () => {
      const v = norm(q.value);
      let shown = 0;
      for (const row of document.querySelectorAll("#cnWrap .cnrow")) {
        const id = row.dataset.cn;
        const text = norm((row.textContent || "") + " " + (CN_ALIAS[id] || ""));
        const hit = !v || text.indexOf(v) >= 0;
        row.style.display = hit ? "" : "none";
        if (hit && v) shown++;
      }
      for (const card of document.querySelectorAll("#cnWrap .cncard")) {
        const any = Array.from(card.querySelectorAll(".cnrow")).some((r) => r.style.display !== "none");
        card.style.display = any ? "" : "none";
        const head = document.querySelector('#cnWrap .cnsec[data-sec="' + card.dataset.card + '"]');
        if (head) head.style.display = any ? "" : "none";
      }
      const empty = document.getElementById("cnEmpty");
      if (empty) empty.hidden = !(v && !shown);
    };
    q.focus();
  };

  for (const row of document.querySelectorAll("#cnWrap .cnrow")) {
    row.onclick = async () => {
      const id = row.dataset.cn;
      if (id === "google") {
        if (isWrapper) return cnExplain("Google", "جوجل بيمنع تسجيل الدخول جوه التطبيقات من نوع WebView، فمش هينفع نربط من هنا. افتح الموقع في المتصفح واربط من هناك.");
        try {
          await linkWithPopup(S.user, new GoogleAuthProvider());
          toast("اتربط بجوجل");
          openConnectors();
        } catch (e) { cnExplain("Google", connAr(e)); }
        return;
      }
      if (id === "telegram") {
        closeSheet();
        return openTelegramBind();
      }
      if (id === "contacts") return cnExplain("Contacts", "جهات الاتصال بتشتغل في نسخة الأندرويد بس، ومن جوه التطبيق على الموبايل.");
      if (id === "calendar") return cnExplain("Calendar", "تقويم الموبايل بيشتغل في نسخة الأندرويد بس. جوجل كالندر هيتضاف لما الربط بجوجل يشتغل من المتصفح.");
      const names = { shoppay: "Shop Pay", link: "Link", onepassword: "1Password", outlook: "Outlook", linear: "Linear", notion: "Notion", slack: "Slack", granola: "Granola", bank: "Bank accounts" };
      return cnExplain(names[id] || id, "الموصل ده لسه مش متاح في التطبيق. لما يبقى فيه ربط حقيقي هيظهر هنا، ومش هدّعي إنه شغال قبل كده.");
    };
  }
};

try {
  const avb = document.getElementById("av");
  if (avb) avb.onclick = openSettings;
} catch (e) {}
/* ---------- Connectors, final pass ----------
   Line and brand marks instead of emoji, and a connected row never offers to connect again:
   it shows the account it is connected with and a three-dot menu that lists what that
   connection can really do. Everything still answers a tap. */

const CN_ICONS = {
  shoppay: '<svg viewBox="0 0 24 24"><path d="M6 8.5h12l-1 11.5H7z"/><path d="M9.2 8.5a2.8 2.8 0 0 1 5.6 0"/></svg>',
  link: '<svg viewBox="0 0 24 24"><path d="M10 13.8a3.6 3.6 0 0 0 5.1 0l2.3-2.3a3.6 3.6 0 0 0-5.1-5.1L11 7.7"/><path d="M14 10.2a3.6 3.6 0 0 0-5.1 0l-2.3 2.3a3.6 3.6 0 0 0 5.1 5.1l1.3-1.3"/></svg>',
  onepassword: '<svg viewBox="0 0 24 24"><circle cx="9" cy="9" r="4.2"/><path d="M12.2 12.2 19 19"/><path d="M15.6 15.6 14 17.2"/><path d="M18 18 16.4 19.6"/></svg>',
  calendar: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5.5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3.5v4M16 3.5v4"/></svg>',
  google: '<svg class="brand" viewBox="0 0 24 24"><path fill="#8a5a34" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.4a4.7 4.7 0 0 1-2 3.1v2.6h3.2c1.9-1.7 3-4.3 3-7.6z"/><path fill="#6b4a35" d="M12 22c2.6 0 4.8-.9 6.4-2.3l-3.2-2.5c-.9.6-2 .9-3.2.9-2.5 0-4.6-1.7-5.4-3.9H3.3v2.6A10 10 0 0 0 12 22z"/><path fill="#a06a3e" d="M6.6 14.2a6 6 0 0 1 0-3.8V7.8H3.3a10 10 0 0 0 0 8.9l3.3-2.5z"/><path fill="#7a3b22" d="M12 6.1c1.4 0 2.7.5 3.7 1.4l2.8-2.8A10 10 0 0 0 3.3 7.8l3.3 2.6C7.4 7.8 9.5 6.1 12 6.1z"/></svg>',
  telegram: '<svg viewBox="0 0 24 24"><path d="M20.4 4.6 3.9 10.9c-.8.3-.8 1.3.1 1.6l4 1.2 1.5 4.5c.2.7 1.1.9 1.6.3l2.2-2.3 3.9 2.8c.6.4 1.4.1 1.6-.6l2.5-12.5c.2-.9-.6-1.6-1.4-1.3z"/><path d="M8 13.7 16.7 8"/></svg>',
  contacts: '<svg viewBox="0 0 24 24"><rect x="4" y="3.5" width="16" height="17" rx="2.5"/><circle cx="12" cy="10" r="2.5"/><path d="M8.3 17.2c.7-1.7 2.1-2.6 3.7-2.6s3 .9 3.7 2.6"/></svg>',
  outlook: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="M4.5 7.5 12 13l7.5-5.5"/></svg>',
  linear: '<svg viewBox="0 0 24 24"><path d="M4.2 14.6 9.4 19.8M4.2 10.2 13.8 19.8M5.8 6.4 17.6 18.2M9.2 4.6 19.4 14.8"/></svg>',
  notion: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M8.6 16.6v-9.2l6.8 9.2v-9.2"/></svg>',
  slack: '<svg viewBox="0 0 24 24"><path d="M9.4 3.6v7.2M14.6 13.2v7.2M3.6 14.6h7.2M13.2 9.4h7.2"/><path d="M7.2 9.4H6a1.8 1.8 0 0 1 0-3.6"/></svg>',
  granola: '<svg viewBox="0 0 24 24"><rect x="9" y="3.5" width="6" height="10.5" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg>',
  bank: '<svg viewBox="0 0 24 24"><path d="M3.5 10 12 4.5 20.5 10"/><path d="M5.8 10v8M9.7 10v8M14.3 10v8M18.2 10v8M3.5 20.5h17"/></svg>',
};

function cnIcon(id) { return CN_ICONS[id] || CN_ICONS.link; }

function cnState() {
  const providers = (S.user && S.user.providerData) || [];
  return {
    email: (settings().email || (S.user && S.user.email) || "").trim(),
    googleOn: providers.some((p) => p.providerId === "google.com"),
    phone: settings().phone || "",
    nativeOn: !!isWrapper,
    providers,
  };
}

function cnRows2() {
  const st = cnState();
  const connected = [];
  connected.push({ id: "google", name: "Google Workspace", on: st.googleOn, sub: st.googleOn ? st.email : "" });
  connected.push({ id: "telegram", name: "Telegram", on: !!st.phone, sub: st.phone || "" });
  if (st.nativeOn) {
    connected.push({ id: "contacts", name: "Contacts", on: true, sub: "جهات اتصال الموبايل" });
    connected.push({ id: "calendar", name: "Calendar", on: true, sub: "تقويم الموبايل" });
  }
  const on = connected.filter((r) => r.on);
  const suggested = [
    { id: "shoppay", name: "Shop Pay" },
    { id: "link", name: "Link" },
    { id: "onepassword", name: "1Password" },
  ];
  if (!st.nativeOn) suggested.push({ id: "calendar", name: "Calendar" });
  return [
    { title: "مقترح", items: suggested },
    { title: "متصل", items: on },
    { title: "موصلات تانية", items: [
      { id: "outlook", name: "Outlook" },
      { id: "linear", name: "Linear" },
      { id: "notion", name: "Notion" },
      { id: "slack", name: "Slack" },
      { id: "granola", name: "Granola" },
      { id: "bank", name: "Bank accounts" },
    ] },
  ];
}

function cnRowHtml2(it) {
  const right = it.on
    ? '<span class="cnsubR">' + esc(it.sub || "متصل") + '</span><span class="cndots">•••</span>'
    : '<span class="cnact">اربط</span><span class="cnchev">›</span>';
  return '<button class="cnrow" data-cn="' + it.id + '">' +
    '<span class="cnico">' + cnIcon(it.id) + "</span>" +
    '<span class="cnmain"><span class="cnname">' + esc(it.name) + "</span>" +
    (it.on && it.sub ? '<span class="cnsub">' + esc(it.sub) + "</span>" : "") + "</span>" +
    '<span class="cnright">' + right + "</span></button>";
}

function cnExplain2(title, body) {
  sheetPage(title, '<div class="cnnote">' + esc(body) + "</div>" +
    grp("", row2({ icon: "↩️", label: "رجوع", id: "cnBack" })));
  const b = document.getElementById("cnBack");
  if (b) b.onclick = () => openConnectors();
}

function cnMenu(title, lines, actions) {
  const body = lines.map((l) => '<div class="cnnote">' + esc(l) + "</div>").join("") +
    grp("", actions.map((a) => row2({ icon: a.icon, label: a.label, id: a.id })).join("")) +
    grp("", row2({ icon: "↩️", label: "رجوع", id: "cnBack" }));
  sheetPage(title, body);
  for (const a of actions) {
    const el = document.getElementById(a.id);
    if (el) el.onclick = a.run;
  }
  const b = document.getElementById("cnBack");
  if (b) b.onclick = () => openConnectors();
}

openConnectors = function () {
  const secs = cnRows2().filter((s) => s.items.length);
  const body = '<div class="cnwrap" id="cnWrap">' + secs.map((s, i) =>
    '<div class="cnsec" data-sec="' + i + '">' + esc(s.title) + "</div>" +
    '<div class="cncard" data-card="' + i + '">' + s.items.map(cnRowHtml2).join("") + "</div>").join("") +
    '<div class="cnnote" id="cnEmpty" hidden>مفيش موصل بالاسم ده.</div></div>';
  sheetPage("الموصلات", body, '<button class="xbtn" id="cnSearch" aria-label="بحث">⌕</button>');
  const sh = document.getElementById("sheet");
  if (sh) sh.classList.add("cn-sheet");

  const search = document.getElementById("cnSearch");
  if (search) search.onclick = () => {
    let q = document.getElementById("cnq");
    if (q) { q.focus(); return; }
    const box = document.createElement("div");
    box.className = "cnsearchbox";
    box.innerHTML = '<input id="cnq" placeholder="ابحث: جوجل، Google، تيليجرام…" autocomplete="off">';
    const wrap = document.getElementById("cnWrap");
    wrap.parentNode.insertBefore(box, wrap);
    q = document.getElementById("cnq");
    const norm = (s) => String(s || "").toLowerCase().replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ").trim();
    q.oninput = () => {
      const v = norm(q.value);
      let shown = 0;
      for (const row of document.querySelectorAll("#cnWrap .cnrow")) {
        const id = row.dataset.cn;
        const text = norm((row.textContent || "") + " " + (CN_ALIAS[id] || ""));
        const hit = !v || text.indexOf(v) >= 0;
        row.style.display = hit ? "" : "none";
        if (hit && v) shown++;
      }
      for (const card of document.querySelectorAll("#cnWrap .cncard")) {
        const any = Array.from(card.querySelectorAll(".cnrow")).some((r) => r.style.display !== "none");
        card.style.display = any ? "" : "none";
        const head = document.querySelector('#cnWrap .cnsec[data-sec="' + card.dataset.card + '"]');
        if (head) head.style.display = any ? "" : "none";
      }
      const empty = document.getElementById("cnEmpty");
      if (empty) empty.hidden = !(v && !shown);
    };
    q.focus();
  };

  for (const row of document.querySelectorAll("#cnWrap .cnrow")) {
    row.onclick = async () => {
      const id = row.dataset.cn;
      const st = cnState();
      if (id === "google") {
        if (st.googleOn) {
          const only = st.providers.length < 2;
          return cnMenu("Google Workspace", [
            "مربط بالإيميل: " + (st.email || "—"),
            only ? "ده طريقة الدخول الوحيدة دلوقتي، فالفصل مش متاح قبل ما تضيف طريقة تانية." : "تقدر تفصل جوجل وتفضل داخل بالإيميل.",
          ], only ? [] : [{
            id: "cnUnlinkGoogle", icon: "🔓", label: "افصل جوجل",
            run: async () => {
              try { await unlink(S.user, "google.com"); toast("اتفصل جوجل"); openConnectors(); }
              catch (e) { toast(connAr(e)); }
            },
          }]);
        }
        if (isWrapper) return cnExplain2("Google Workspace", "جوجل بيمنع تسجيل الدخول جوه التطبيقات من نوع WebView، فمش هينفع نربط من هنا. افتح الموقع في المتصفح واربط من هناك، أو استخدم كود الإيميل.");
        try {
          await linkWithPopup(S.user, new GoogleAuthProvider());
          toast("اتربط بجوجل");
          openConnectors();
        } catch (e) { cnExplain("Google Workspace", connAr(e)); }
        return;
      }
      if (id === "telegram") {
        if (st.phone) {
          return cnMenu("Telegram", ["الشات مربوط بالرقم: " + st.phone], [
            { id: "cnReBind", icon: "🔁", label: "إعادة الربط", run: () => { closeSheet(); openTelegramBind(); } },
            { id: "cnUnbind", icon: "🔓", label: "افصل تيليجرام", run: async () => {
                try { await bindCall("unbind"); toast("اتفصل"); openConnectors(); }
                catch (e) { toast(errAr(e)); }
              } },
          ]);
        }
        closeSheet();
        return openTelegramBind();
      }
      if (id === "contacts") {
        if (isWrapper && window.Native && window.Native.contacts) {
          closeSheet();
          window.Native.contacts();
          return;
        }
        return cnExplain2("Contacts", "جهات الاتصال بتشتغل في نسخة الأندرويد بس، ومن جوه التطبيق على الموبايل.");
      }
      if (id === "calendar") {
        if (isWrapper && window.Native && window.Native.calendar) {
          closeSheet();
          window.Native.calendar(14);
          return;
        }
        return cnExplain2("Calendar", "تقويم الموبايل بيشتغل في نسخة الأندرويد بس. جوجل كالندر هيتضاف لما الربط بجوجل يشتغل من المتصفح.");
      }
      const names = { shoppay: "Shop Pay", link: "Link", onepassword: "1Password", outlook: "Outlook", linear: "Linear", notion: "Notion", slack: "Slack", granola: "Granola", bank: "Bank accounts" };
      return cnExplain2(names[id] || id, "الموصل ده لسه مش متاح في التطبيق. لما يبقى فيه ربط حقيقي هيظهر هنا، ومش هدّعي إنه شغال قبل كده.");
    };
  }
};

try {
  const avb = document.getElementById("av");
  if (avb) avb.onclick = openSettings;
} catch (e) {}
/* ---------- Connectors, only the rows that are actually real ----------
   He said no placeholders: a row that opens "not available yet" is still a fake row. What is
   left is what this build can really do - Google in a browser, Telegram binding, the phone's
   contacts and calendar inside the Android wrapper, and GitHub through his own token, which
   needs no developer app and no paid anything. */

function ghTok() { try { return localStorage.getItem("ay_gh") || ""; } catch (e) { return ""; } }
function ghLogin() { try { return localStorage.getItem("ay_gh_login") || ""; } catch (e) { return ""; } }
function ghSave(t, u) { try { localStorage.setItem("ay_gh", t); localStorage.setItem("ay_gh_login", u); } catch (e) {} }
function ghDrop() { try { localStorage.removeItem("ay_gh"); localStorage.removeItem("ay_gh_login"); } catch (e) {} }

async function ghApi(path, tok) {
  const r = await fetch("https://api.github.com" + path, {
    headers: { Authorization: "Bearer " + (tok || ghTok()), Accept: "application/vnd.github+json" },
  });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}

const CN3_ICONS = { github: '<svg viewBox="0 0 24 24"><path d="M9.2 20.4v-2.6c-3 .6-3.7-1.3-3.7-1.3-.5-1.2-1.2-1.6-1.2-1.6-1-.7 0-.7 0-.7 1.1.1 1.7 1.2 1.7 1.2 1 1.7 2.6 1.2 3.2.9.1-.7.4-1.2.7-1.5-2.4-.3-4.9-1.2-4.9-5.4 0-1.2.4-2.2 1.1-3-.1-.3-.5-1.4.1-2.9 0 0 .9-.3 3 1.1a10.4 10.4 0 0 1 5.5 0c2.1-1.4 3-1.1 3-1.1.6 1.5.2 2.6.1 2.9.7.8 1.1 1.8 1.1 3 0 4.2-2.5 5.1-4.9 5.4.4.4.8 1.1.8 2.2v3.3"/></svg>' };

function cn3Icon(id) { return CN3_ICONS[id] || CN_ICONS[id] || CN_ICONS.link; }

function cn3Rows() {
  const st = cnState();
  const items = [];
  // Google only exists where Google actually allows it: a real browser tab, never the WebView.
  if (!isWrapper) items.push({ id: "google", name: "Google Workspace", on: st.googleOn, sub: st.googleOn ? st.email : "" });
  // The row must show what the server says, not a local setting the bind flow never writes.
  const tgOn = typeof S.tgBound === "boolean" ? S.tgBound : !!st.phone;
  items.push({ id: "telegram", name: "Telegram", on: tgOn, sub: tgOn ? (st.phone || "مربوط بالحساب") : "" });
  if (isWrapper) {
    items.push({ id: "contacts", name: "Contacts", on: true, sub: "جهات اتصال الموبايل" });
    items.push({ id: "calendar", name: "Calendar", on: true, sub: "تقويم الموبايل" });
  }
  items.push({ id: "github", name: "GitHub", on: !!ghTok(), sub: ghLogin() });
  const on = items.filter((r) => r.on);
  const off = items.filter((r) => !r.on);
  const secs = [];
  if (on.length) secs.push({ title: "متصل", items: on });
  if (off.length) secs.push({ title: on.length ? "موصلات للربط" : "موصلات", items: off });
  return secs;
}

function cn3RowHtml(it) {
  const right = it.on
    ? '<span class="cnsubR">' + esc(it.sub || "متصل") + '</span><span class="cndots">•••</span>'
    : '<span class="cnact">اربط</span><span class="cnchev">›</span>';
  return '<button class="cnrow" data-cn="' + it.id + '">' +
    '<span class="cnico">' + cn3Icon(it.id) + "</span>" +
    '<span class="cnmain"><span class="cnname">' + esc(it.name) + "</span>" +
    (it.on && it.sub ? '<span class="cnsub">' + esc(it.sub) + "</span>" : "") + "</span>" +
    '<span class="cnright">' + right + "</span></button>";
}

function cn3Explain(title, body) {
  sheetPage(title, '<div class="cnnote">' + esc(body) + "</div>" +
    grp("", row2({ icon: "↩️", label: "رجوع", id: "cnBack" })));
  const b = document.getElementById("cnBack");
  if (b) b.onclick = () => openConnectors();
}

function cn3Menu(title, lines, actions) {
  const body = lines.map((l) => '<div class="cnnote">' + esc(l) + "</div>").join("") +
    (actions.length ? grp("", actions.map((a) => row2({ icon: a.icon, label: a.label, id: a.id })).join("")) : "") +
    grp("", row2({ icon: "↩️", label: "رجوع", id: "cnBack" }));
  sheetPage(title, body);
  for (const a of actions) {
    const el = document.getElementById(a.id);
    if (el) el.onclick = a.run;
  }
  const b = document.getElementById("cnBack");
  if (b) b.onclick = () => openConnectors();
}

function ghConnectSheet() {
  const body =
    '<div class="cnnote">جيت هاب مش محتاج تطبيق مسجل: اعمل توكن شخصي وحدده هنا، وبكده التطبيق يقدر يقرا ريبوهاتك ويساعدك فيها.</div>' +
    '<div class="cnsearchbox"><input id="ghIn" placeholder="ghp_… أو github_pat_…" dir="ltr" autocomplete="off" spellcheck="false"></div>' +
    grp("", row2({ icon: "🔗", label: "افتح صفحة التوكن في جيت هاب", id: "ghOpen" }) +
      row2({ icon: "✅", label: "تحقق واربط", id: "ghGo" }) +
      row2({ icon: "↩️", label: "رجوع", id: "cnBack" }));
  sheetPage("GitHub", body);
  const inp = document.getElementById("ghIn");
  document.getElementById("ghOpen").onclick = () => {
    const u = "https://github.com/settings/tokens/new?scopes=repo,read:user&description=AYOUB%20Ai";
    try { window.open(u, "_blank"); } catch (e) {}
    toast("لو مفتحتش، افتح جيت هاب في المتصفح: Settings ← Developer settings ← Tokens");
  };
  document.getElementById("ghGo").onclick = async () => {
    const tok = (inp.value || "").trim();
    if (!tok) { toast("حط التوكن الأول"); return; }
    const btn = document.getElementById("ghGo");
    btn.textContent = "بتحقق…";
    try {
      const me = await ghApi("/user", tok);
      ghSave(tok, me.login || "");
      toast("اتربط بجيت هاب: " + (me.login || ""));
      openConnectors();
    } catch (e) {
      btn.textContent = "تحقق واربط";
      toast(/401|403/.test(String(e.message)) ? "التوكن مرفوض. اتأكد إنه متنسخش كامل وإنه لسه شغال." : errAr(e));
    }
  };
  document.getElementById("cnBack").onclick = () => openConnectors();
}

async function ghReposSheet() {
  sheetPage("ريبوهات جيت هاب", '<div class="cnnote">بجيب الريبوهات…</div>');
  let list = [];
  try { list = await ghApi("/user/repos?per_page=30&sort=updated"); }
  catch (e) {
    return cn3Explain("GitHub", "مش قادر أجيب الريبوهات: " + String(e.message || e));
  }
  if (!Array.isArray(list) || !list.length) return cn3Explain("GitHub", "الحساب ده مفيهوش ريبوهات ظاهرة للتوكن.");
  const rows = list.slice(0, 30).map((r, i) =>
    '<button class="trow" data-repo="' + i + '"><span class="tico">' + (r.private ? "🔒" : "📦") + '</span><span class="tt">' +
    '<span class="tn">' + esc(r.name || "") + '</span>' +
    '<span class="td">' + esc((r.language || "—") + " · " + (r.private ? "خاص" : "عام") + " · " + fmtD(Date.parse(r.updated_at || "") || now())) + "</span></span></button>").join("");
  const body = '<div class="tlist">' + rows + "</div>" +
    grp("", row2({ icon: "📤", label: "ابعت القائمة للمساعد", id: "ghSend" }) + row2({ icon: "↩️", label: "رجوع", id: "cnBack" }));
  sheetPage("ريبوهات جيت هاب (" + list.length + ")", body);
  document.getElementById("ghSend").onclick = () => {
    const txt = "دي ريبوهاتي على جيت هاب: " + list.slice(0, 20).map((r) => r.name + " (" + (r.language || "—") + (r.private ? ", خاص" : "") + ")").join(" / ");
    closeSheet();
    send(txt);
  };
  for (const b of document.querySelectorAll("[data-repo]")) {
    b.onclick = () => {
      const r = list[Number(b.dataset.repo)];
      if (!r) return;
      const line = "خلّينا نتكلم عن ريبو " + r.name + " على جيت هاب (" + (r.language || "من غير لغة محددة") +
        "، " + (r.private ? "خاص" : "عام") + "، آخر تحديث " + fmtD(Date.parse(r.updated_at || "") || now()) + ")" +
        (r.description ? ": " + r.description : "") + ". ";
      closeSheet();
      send(line);
    };
  }
  document.getElementById("cnBack").onclick = () => openConnectors();
}

openConnectors = function () {
  const secs = cn3Rows();
  const body = '<div class="cnwrap" id="cnWrap">' + secs.map((s, i) =>
    '<div class="cnsec" data-sec="' + i + '">' + esc(s.title) + "</div>" +
    '<div class="cncard" data-card="' + i + '">' + s.items.map(cn3RowHtml).join("") + "</div>").join("") +
    '<div class="cnnote" id="cnEmpty" hidden>مفيش موصل بالاسم ده.</div></div>';
  sheetPage("الموصلات", body, '<button class="xbtn" id="cnSearch" aria-label="بحث">⌕</button>');
  const sh = document.getElementById("sheet");
  if (sh) sh.classList.add("cn-sheet");

  const search = document.getElementById("cnSearch");
  if (search) search.onclick = () => {
    let q = document.getElementById("cnq");
    if (q) { q.focus(); return; }
    const box = document.createElement("div");
    box.className = "cnsearchbox";
    box.innerHTML = '<input id="cnq" placeholder="ابحث: جوجل، جيت هاب، تيليجرام…" autocomplete="off">';
    const wrap = document.getElementById("cnWrap");
    wrap.parentNode.insertBefore(box, wrap);
    q = document.getElementById("cnq");
    const norm = (s) => String(s || "").toLowerCase().replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ").trim();
    q.oninput = () => {
      const v = norm(q.value);
      let shown = 0;
      for (const row of document.querySelectorAll("#cnWrap .cnrow")) {
        const id = row.dataset.cn;
        const text = norm((row.textContent || "") + " " + (CN_ALIAS[id] || ""));
        const hit = !v || text.indexOf(v) >= 0;
        row.style.display = hit ? "" : "none";
        if (hit && v) shown++;
      }
      for (const card of document.querySelectorAll("#cnWrap .cncard")) {
        const any = Array.from(card.querySelectorAll(".cnrow")).some((r) => r.style.display !== "none");
        card.style.display = any ? "" : "none";
        const head = document.querySelector('#cnWrap .cnsec[data-sec="' + card.dataset.card + '"]');
        if (head) head.style.display = any ? "" : "none";
      }
      const empty = document.getElementById("cnEmpty");
      if (empty) empty.hidden = !(v && !shown);
    };
    q.focus();
  };

  for (const row of document.querySelectorAll("#cnWrap .cnrow")) {
    row.onclick = async () => {
      const id = row.dataset.cn;
      const st = cnState();
      if (id === "google") {
        if (st.googleOn) {
          const only = st.providers.length < 2;
          return cn3Menu("Google Workspace", [
            "مربط بالإيميل: " + (st.email || "—"),
            only ? "ده طريقة الدخول الوحيدة دلوقتي، فالفصل مش متاح قبل ما تضيف طريقة تانية." : "تقدر تفصل جوجل وتفضل داخل بالإيميل.",
          ], only ? [] : [{
            id: "cnUnlinkGoogle", icon: "🔓", label: "افصل جوجل",
            run: async () => {
              try { await unlink(S.user, "google.com"); toast("اتفصل جوجل"); openConnectors(); }
              catch (e) { toast(connAr(e)); }
            },
          }]);
        }
        try {
          await linkWithPopup(S.user, new GoogleAuthProvider());
          toast("اتربط بجوجل");
          openConnectors();
        } catch (e) { cn3Explain("Google Workspace", connAr(e)); }
        return;
      }
      if (id === "telegram") {
        if (st.phone) {
          return cn3Menu("Telegram", ["الشات مربوط بالرقم: " + st.phone], [
            { id: "cnReBind", icon: "🔁", label: "إعادة الربط", run: () => { closeSheet(); openTelegramBind(); } },
            { id: "cnUnbind", icon: "🔓", label: "افصل تيليجرام", run: async () => {
                try { await bindCall("unbind"); toast("اتفصل"); openConnectors(); }
                catch (e) { toast(errAr(e)); }
              } },
          ]);
        }
        closeSheet();
        return openTelegramBind();
      }
      if (id === "contacts") {
        if (window.Native && window.Native.contacts) { closeSheet(); window.Native.contacts(); return; }
        return cn3Explain("Contacts", "جهات الاتصال بتتقرا من الموبايل جوه نسخة الأندرويد بس.");
      }
      if (id === "calendar") {
        if (window.Native && window.Native.calendar) { closeSheet(); window.Native.calendar(14); return; }
        return cn3Explain("Calendar", "تقويم الموبايل بيتقرا جوه نسخة الأندرويد بس.");
      }
      if (id === "github") {
        if (ghTok()) {
          return cn3Menu("GitHub", ["مربط بحساب: " + (ghLogin() || "—")], [
            { id: "ghRepos", icon: "📦", label: "شوف ريبوهاتك", run: () => ghReposSheet() },
            { id: "ghDrop", icon: "🔓", label: "افصل جيت هاب", run: () => { ghDrop(); toast("اتفصل"); openConnectors(); } },
          ]);
        }
        return ghConnectSheet();
      }
      return cn3Explain(id, "الموصل ده مش في التطبيق.");
    };
  }
};

try {
  const avb = document.getElementById("av");
  if (avb) avb.onclick = openSettings;
} catch (e) {}
/* ---------- one message, its own menu ----------
   Tapping the three dots on any message opens what can really be done with it: copy the text,
   or delete that one message for good. Before this the chat had no way to remove a single
   message, which is the gap he would hit the first time he sent something by mistake. */

async function deleteOneMsg(id) {
  const m = S.msgs.find((x) => x.id === id);
  if (!m) return;
  try {
    try { const mm = (S.msgs || []).find((x) => x.id === id); if (mm && mm.media && mm.media.url) dropShot(mm.media.url); } catch (e) {}
    await deleteDoc(doc(S.db, ...msgPath(), "messages", id));
  } catch (e) {
    toast(errAr(e));
    return;
  }
  try { await idb.del(id); } catch (e) {}
  S.msgs = S.msgs.filter((x) => x.id !== id);
  try { delete S.states[id]; saveStates(); } catch (e) {}
  closeSheet();
  render();
  toast("اتمسحت");
}

function openMsgMenu(id) {
  const m = S.msgs.find((x) => x.id === id);
  if (!m) return;
  const mine = m.role === "user";
  // The preview is a preview: no draft markers, no tags the model invented, no raw markup.
  const plain = stripStrayTags(String(m.text || "").replace(/<draft>[\s\S]*?<\/draft>/i, (x) => x.replace(/<\/?draft>/gi, ""))).trim();
  const lines = [
    mine ? "رسالتك" : "رد المساعد",
    plain ? plain.slice(0, 120) : (m.media ? "مرفق" : ""),
  ].filter(Boolean);
  // Reactions belong here: the older menu had them and this one lost them, which left the
  // quick row and the emoji picker reachable only through a hidden pill.
  const mineR = m.reactions || {};
  const reactRow = '<div class="reactrow">' + QUICK.map((e) => '<button data-r="' + e + '">' + (mineR[e] ? "✅" : e) + "</button>").join("") + "</div>";
  const acts = [];
  if ((m.text || "").trim()) acts.push(row2({ icon: "📋", label: "انسخ النص", id: "mmCopy" }));
  acts.push(row2({ icon: "🙂", label: "أي إيموجي", id: "mmEmoji" }));
  if ((m.text || "").trim()) acts.push(row2({ icon: "↗️", label: "شارك", id: "mmShare" }));
  acts.push(row2({ icon: "↪️", label: "رد على الرسالة", id: "mmQuote" }));
  if (m.role === "ai" && (m.text || "").trim()) acts.push(row2({ icon: "🔊", label: "اسمعها", id: "mmSpeak" }));
  acts.push(row2({ icon: "🔖", label: isSaved(m.id) ? "شيلها من المحفوظات" : "احفظ الرسالة", id: "mmSave" }));
  const firstLink = (String(m.text || "").match(/https?:\/\/[^\s<>"'«»)]+/) || [""])[0];
  if (firstLink) acts.push(row2({ icon: "🔗", label: "انسخ اللينك", id: "mmLink" }));
  acts.push(row2({ icon: "💬", label: "رد في ثريد", id: "mmThread" }));
  if (m.role === "ai") acts.push(row2({ icon: "📝", label: "استخدمها كمسودة", id: "mmDraft" }));
  if (m.role === "user" && !hasAnswer(m.id)) acts.push(row2({ icon: "🔁", label: "ابعت تاني", id: "mmRetry" }));
  acts.push(row2({ icon: "🗑️", label: "امسح الرسالة", id: "mmDel", red: true }));
  acts.push(row2({ icon: "↩️", label: "رجوع", id: "mmBack" }));
  const body = lines.map((l) => '<div class="cnnote">' + esc(l) + "</div>").join("") + reactRow + grp("", acts.join(""));
  sheet("الرسالة", body);
  const cp = document.getElementById("mmCopy");
  if (cp) cp.onclick = async () => {
    try { await navigator.clipboard.writeText(m.text || ""); toast("اتنسخ"); } catch (e) { toast("مش قادر أنسخ هنا"); }
    closeSheet();
  };
  for (const b of $("sheet").querySelectorAll("[data-r]")) b.onclick = () => { toggleReaction(id, b.dataset.r); closeSheet(); };
  const em = document.getElementById("mmEmoji");
  if (em) em.onclick = () => { closeSheet(); pickEmoji(id); };
  const sv = document.getElementById("mmSave");
  if (sv) sv.onclick = () => { closeSheet(); toggleSave(id); };
  const lk = document.getElementById("mmLink");
  if (lk) lk.onclick = () => { closeSheet(); navigator.clipboard.writeText(firstLink).then(() => toast("اتنسخ اللينك")).catch(() => toast("مش قادر أنسخ هنا")); };
  const sh = document.getElementById("mmShare");
  if (sh) sh.onclick = () => { closeSheet(); shareMsg(m); };
  const qb = document.getElementById("mmQuote");
  if (qb) qb.onclick = () => { closeSheet(); setQuote(m); };
  const spk = document.getElementById("mmSpeak");
  if (spk) spk.onclick = () => { closeSheet(); speakReply(m); };
  const dr = document.getElementById("mmDraft");
  if (dr) dr.onclick = () => { closeSheet(); useAsDraft(id); };
  const rt = document.getElementById("mmRetry");
  if (rt) rt.onclick = () => { closeSheet(); retryMsg(id); };
  document.getElementById("mmThread").onclick = () => { closeSheet(); startThread(id); };
  document.getElementById("mmDel").onclick = () => deleteOneMsg(id);
  document.getElementById("mmBack").onclick = () => closeSheet();
}

document.addEventListener("click", (e) => {
  const b = e.target && e.target.closest ? e.target.closest('[data-act="msgmenu"]') : null;
  if (!b) return;
  e.preventDefault();
  e.stopPropagation();
  openMsgMenu(b.dataset.i);
}, true);
/* ---------- saved messages ----------
   A message worth keeping should not need scrolling to find again. Saved messages live in the
   chat document like everything else, so they survive a reinstall and follow him to another phone. */
function savedMsgs() { return Array.isArray(S.meta.saved) ? S.meta.saved : []; }
function isSaved(id) { return savedMsgs().some((x) => x.id === id); }

async function toggleSave(id) {
  const m = S.msgs.find((x) => x.id === id);
  if (!m) return;
  const before = savedMsgs();
  const had = before.some((x) => x.id === id);
  const list = had ? before.filter((x) => x.id !== id)
    : [{ id, role: m.role, ts: m.ts || now(), text: String(m.text || "").slice(0, 2000) }, ...before].slice(0, 200);
  await saveMeta({ saved: list });
  toast(had ? "اتشالت من المحفوظات" : "اتحفظت في المحفوظات");
}

function sheetSaved() {
  const list = savedMsgs();
  if (!list.length) {
    sheetPage("المحفوظات", '<div class="empty">مفيش حاجة محفوظة لسه. من أي رسالة: ⋯ ← احفظ الرسالة.</div>');
    return;
  }
  const rows = list.map((x) => {
    const snip = String(x.text || "").replace(/\s+/g, " ").slice(0, 90);
    return '<button class="trow" data-open="' + x.id + '"><span class="tico">' + (x.role === "ai" ? "🤖" : "👤") + '</span>' +
      '<span class="tt"><span class="tn">' + esc(snip) + '</span><span class="td">' + whenAr(x.ts) + '</span></span></button>' +
      '<button class="trow" data-unsave="' + x.id + '"><span class="tico">🗑️</span><span class="tt"><span class="tn">شيلها من المحفوظات</span></span></button>';
  }).join("");
  sheetPage("المحفوظات", rows);
  for (const b of $("sheet").querySelectorAll("[data-unsave]")) b.onclick = async () => { await toggleSave(b.dataset.unsave); sheetSaved(); };
  for (const b of $("sheet").querySelectorAll("[data-open]")) b.onclick = () => {
    closeSheet();
    const row = document.querySelector('#list .row[data-i="' + b.dataset.open + '"]');
    if (row) { row.scrollIntoView({ block: "center", behavior: "smooth" }); row.classList.add("hit"); setTimeout(() => row.classList.remove("hit"), 1600); }
    else toast("الرسالة دي مش ظاهرة في الشات دلوقتي.");
  };
}

/* ---------- Topics, rebuilt, and a first screen that says what this is ----------
   The topics sheet was a list of plain rows with no way to do anything to a topic. Now it is
   the same card language as the connectors sheet, and every topic has a real menu: rename it,
   delete it with its messages, or open it. The empty chat stops being a blank box. */

function threadMsgs(id) { return S.msgs.filter((m) => m.id === id || m.threadId === id); }

function topicsSheet() {
  const threads = Object.keys(S.meta.threads || {}).map((id) => ({ id, ...S.meta.threads[id] }))
    .filter((t) => t.title)
    .sort((a, b) => (b.lastTs || b.createdTs || 0) - (a.lastTs || a.createdTs || 0));
  if (!threads.length) {
    return sheetPage("المواضيع", '<div class="cnnote">لسه مفيش مواضيع بأسماء. أي ثريد بيفتح من رسالة، وبعد كام رد بسميه وأحط له أيقونة.</div>');
  }
  const body = '<div class="cnsearchbox"><input id="tq" placeholder="ابحث في أسماء المواضيع" autocomplete="off"></div>' +
    '<div class="cnwrap" id="tWrap">' +
    threads.map((t) =>
      '<div class="cncard" style="margin-top:10px"><div class="cnrow" data-t="' + t.id + '">' +
      '<span class="cnico">' + esc(t.icon || "💬") + "</span>" +
      '<span class="cnmain"><span class="cnname">' + esc(t.title) + "</span>" +
      '<span class="cnsub">' + threadMsgs(t.id).length + " رسالة · آخر نشاط " + fmtD(t.lastTs || t.createdTs || now()) + "</span></span>" +
      '<span class="cnright"><button class="cndots" data-tmenu="' + t.id + '" aria-label="خيارات الموضوع">•••</button></span>' +
      "</div></div>").join("") + "</div>";
  sheetPage("المواضيع", body);
  const q = document.getElementById("tq");
  if (q) q.oninput = () => {
    const v = q.value.trim();
    for (const card of document.querySelectorAll("#tWrap .cncard")) {
      const t = (card.textContent || "");
      card.style.display = !v || t.indexOf(v) >= 0 ? "" : "none";
    }
  };
  for (const row of document.querySelectorAll("[data-t]")) {
    row.onclick = (e) => {
      if (e.target && e.target.closest("[data-tmenu]")) return;
      closeSheet();
      openThread(row.dataset.t);
    };
  }
  for (const b of document.querySelectorAll("[data-tmenu]")) {
    b.onclick = (e) => { e.stopPropagation(); topicMenu(b.dataset.tmenu); };
  }
}

function topicMenu(id) {
  const t = (S.meta.threads || {})[id] || {};
  const n = threadMsgs(id).length;
  const acts = [
    row2({ icon: "💬", label: "افتح الموضوع", id: "tpOpen" }),
    row2({ icon: "✏️", label: "غيّر الاسم", id: "tpRename" }),
    row2({ icon: "🗑️", label: "امسح الموضوع", id: "tpDel", red: true }),
    row2({ icon: "↩️", label: "رجوع", id: "tpBack" }),
  ];
  sheetPage(t.title || "الموضوع", '<div class="cnnote">' + n + " رسالة في الموضوع ده.</div>" + grp("", acts.join("")));
  document.getElementById("tpOpen").onclick = () => { closeSheet(); openThread(id); };
  document.getElementById("tpBack").onclick = () => topicsSheet();
  document.getElementById("tpRename").onclick = () => {
    sheetPage("اسم الموضوع", '<div class="cnsearchbox"><input id="tpName" value="' + esc(t.title || "") + '" autocomplete="off"></div>' +
      grp("", row2({ icon: "✅", label: "احفظ الاسم", id: "tpSave" }) + row2({ icon: "↩️", label: "رجوع", id: "tpBack2" })));
    document.getElementById("tpSave").onclick = async () => {
      const v = (document.getElementById("tpName").value || "").trim().slice(0, 40);
      if (!v) { toast("اكتب اسم"); return; }
      await saveMeta({ threads: { [id]: { ...t, title: v } } });
      render();
      toast("اتغيّر الاسم");
      topicsSheet();
    };
    document.getElementById("tpBack2").onclick = () => topicMenu(id);
  };
  document.getElementById("tpDel").onclick = async () => {
    sheetPage("امسح الموضوع", '<div class="cnnote">هيتمسح الموضوع و' + n + " رسالة معاه. مش هينفع نرجّعهم.</div>" +
      grp("", row2({ icon: "🗑️", label: "امسح", id: "tpYes", red: true }) + row2({ icon: "↩️", label: "رجوع", id: "tpNo" })));
    document.getElementById("tpNo").onclick = () => topicMenu(id);
    document.getElementById("tpYes").onclick = async () => {
      const mine = threadMsgs(id);
      let failed = 0;
      for (const m of mine) {
        try { await deleteDoc(doc(S.db, ...msgPath(), "messages", m.id)); } catch (e) { failed++; }
        try { await idb.del(m.id); } catch (e) {}
      }
      await dropThreadMeta(id);
      const gone = new Set(mine.map((m) => m.id));
      S.msgs = S.msgs.filter((m) => !gone.has(m.id));
      if (S.thread === id) S.thread = null;
      closeSheet();
      render();
      toast(failed ? "اتمسح الموضوع، و" + failed + " رسالة مش قادر أمسحها" : "اتمسح الموضوع");
    };
  };
}

openTopics = function () { topicsSheet(); };
// the header button captured the old function when it was bound, so bind it again
try { const tb = document.getElementById("topicsBtn"); if (tb) tb.onclick = openTopics; } catch (e) {}

/* ---------- the empty chat ---------- */
const STARTERS = [
  { t: "اشرحلي حاجة صعبة", p: "اشرحلي ببساطة: " },
  { t: "لخّص لي لينك", p: "لخّص لي اللينك ده: " },
  { t: "ساعدني أذاكر", p: "ساعدني أذاكر " },
  { t: "اكتبلي إيميل", p: "اكتبلي إيميل بخصوص " },
];

function emptyChatHtml() {
  return '<div class="welcome">' +
    '<div class="wtitle">أهلاً، أنا Aybo</div>' +
    '<div class="wsub">مساعد واحد لكل حاجة: اسأل، ابعت صورة أو ملف أو فويس، وكل حاجة بتتسجل هنا في شات واحد.</div>' +
    '<div class="wchips">' + STARTERS.map((s, i) =>
      '<button class="chip" data-starter="' + i + '">' + esc(s.t) + "</button>").join("") + "</div>" +
    "</div>";
}

document.addEventListener("click", (e) => {
  const b = e.target && e.target.closest ? e.target.closest("[data-starter]") : null;
  if (!b) return;
  const s = STARTERS[Number(b.dataset.starter)];
  if (!s) return;
  const inp = document.getElementById("inp");
  if (!inp) return;
  inp.value = s.p;
  inp.dispatchEvent(new Event("input"));
  inp.focus();
}, true);
/* ---------- a quieter message menu ----------
   A ⋯ on every bubble made the chat read like a settings list, and on short bubbles it sat
   right under the text. The menu now opens from the message itself: long press on a phone,
   right click on a computer, and the dots only show themselves when the pointer is over a
   message so they never fight with the text. */

document.addEventListener("contextmenu", (e) => {
  const row = e.target && e.target.closest ? e.target.closest(".row[data-i]") : null;
  if (!row) return;
  e.preventDefault();
  openMsgMenu(row.dataset.i);
}, true);

let lpTimer2 = 0, lpRow2 = null;
document.addEventListener("touchstart", (e) => {
  const row = e.target && e.target.closest ? e.target.closest(".row[data-i]") : null;
  if (!row) return;
  lpRow2 = row.dataset.i;
  clearTimeout(lpTimer2);
  lpTimer2 = setTimeout(() => {
    if (lpRow2) { try { openMsgMenu(lpRow2); } catch (err) {} }
  }, 500);
}, { passive: true });
const cancelPress = () => { clearTimeout(lpTimer2); lpRow2 = null; };
document.addEventListener("touchend", cancelPress, { passive: true });
document.addEventListener("touchmove", cancelPress, { passive: true });
document.addEventListener("touchcancel", cancelPress, { passive: true });
/* ---------- sending to a person, for real ----------
   The app used to announce "الموصل شغال: 500 جهة اتصال" as if he had said it, and then the
   assistant admitted it could not send anything. Both are fixed here: the contact list is read
   and kept quietly, nothing is put in his mouth, and "ابعت لفلان: ..." finds the contact,
   shows the exact number and words, and opens the phone's messaging app or WhatsApp with
   everything filled in. The last tap is his, which is why no SMS permission is needed. */

const CN_NORM = (s) => String(s || "").toLowerCase()
  .replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
  .replace(/^ال/, "").replace(/\s+/g, " ").trim();

function rememberContacts(raw) {
  const list = parseJ(raw);
  if (!Array.isArray(list) || !list.length) return 0;
  S.contacts = list.filter((c) => c && c.name).slice(0, 3000);
  return S.contacts.length;
}

// distance for two short strings, so a misspelt or shortened name still finds its person
function edist(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

// best matches first: exact, then a name that starts with what he typed, then one that contains
// it, then the closest spellings. Returns up to `limit` people.
function matchContacts(q, limit) {
  const list = S.contacts || [];
  const n = CN_NORM(q);
  if (!n || !list.length) return [];
  const scored = [];
  for (const c of list) {
    const cn = CN_NORM(c.name);
    if (!cn) continue;
    let score = 9;
    if (cn === n) score = 0;
    else if (cn.indexOf(n) === 0) score = 1;
    else if (cn.indexOf(n) >= 0) score = 2;
    else {
      const d = edist(n, cn);
      const tol = Math.max(2, Math.floor(n.length / 3));
      if (d <= tol) score = 3;
      else {
        const tok = cn.split(" ").some((w) => w.indexOf(n) === 0 || edist(n, w) <= tol);
        if (tok) score = 4;
      }
    }
    if (score < 9) scored.push({ c, score, d: edist(n, cn) });
  }
  scored.sort((a, b) => a.score - b.score || a.d - b.d);
  const seen = new Set();
  const out = [];
  for (const s of scored) {
    const k = (s.c.name || "") + "|" + (s.c.number || "");
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(s);
    if (out.length >= (limit || 5)) break;
  }
  return out;
}

function findContact(q) { const m = matchContacts(q, 1); return m.length ? m[0].c : null; }

function pickContactSheet(list, who, body) {
  const rows = list.map((c, i) =>
    row2({ icon: "👤", label: c.name || "", sub: c.number || "", id: "pk" + i })).join("");
  sheetPage("مين " + who + "؟", '<div class="cnnote">في أكتر من حد قريب من الاسم ده. اختار:</div>' + grp("", rows + row2({ icon: "↩️", label: "إلغاء", id: "pkNo" })));
  list.forEach((c, i) => { const el = document.getElementById("pk" + i); if (el) el.onclick = () => openSendSheet(c, body); });
  const no = document.getElementById("pkNo"); if (no) no.onclick = () => closeSheet();
}

// The intent, not a template: a sending verb, a recipient that is a name or a phone number, and
// the words to send. Egyptian Arabic varies a lot, so the three parts are found separately.
const SEND_START = /^(ابعت|ابعث|ارسل|أرسل|كلم|بلغ|قول|راسل|وصل|وصّل|رساله|رسالة|اتصل)(?=\s|$)/;
const DIRECT_VERB = /^(كلم|راسل|وصل|وصّل|اتصل)$/;
const BODY_WORDS = /^(?:وقولها|قولها|وقلها|قلها|بتقول|وقول|قوله|قول|يقول|وقال|قال|انه|إنه|فيها|فيه|على|عن|بخصوص|ان|أن)\s+/;
const TAIL_START = /^(?:السلام|سلام|انا|اني|إني|احنا|جاهز|تمام|عايز|عاوز|ممكن|هو|هي|مش|لا|ايوه|أيوه|طيب|بكرة|النهاردة|وصلت|هتأخر|هتاخر|على|عن|بخصوص|في)$/;
const REFERS_TO_CHAT = /^(?:الرساله|الرسالة|الدي|دي|ده)\s*(?:دي|ده)?\s*(?:ل|لـ|الى|إلى)/;

function cleanBody(b) {
  let out = String(b || "").trim();
  out = out.replace(/^[:،,؛;]\s*/, "");
  let guard = 0;
  while (BODY_WORDS.test(out) && guard++ < 5) out = out.replace(BODY_WORDS, "").trim();
  return out;
}

function nameFromRest(rest) {
  // "محمد أحمد: الكلام" or "محمد أحمد الكلام" or "محمد"
  const m = /^([^\n:،,]+?)\s*(?:[:،,]\s*([\s\S]*))?$/.exec(rest);
  let head = (m && m[1] ? m[1] : rest).trim();
  let tail = (m && m[2]) ? m[2].trim() : "";
  if (!tail) {
    const toks = head.split(/\s+/);
    const kept = [];
    for (const w of toks) {
      if (kept.length && (TAIL_START.test(w) || BODY_WORDS.test(w + " "))) break;
      kept.push(w);
      if (kept.length >= 3) break;
    }
    head = kept.join(" ");
    tail = toks.slice(kept.length).join(" ");
  }
  return { who: head.trim(), body: cleanBody(tail) };
}

function parseSendIntent(text) {
  const t = String(text || "").trim();
  const m = SEND_START.exec(t);
  if (!m) return null;
  let rest = t.slice(m[0].length).trim().replace(/^(?:رساله|رسالة|مسج|ماسج)\s+/, "");
  if (REFERS_TO_CHAT.test(rest)) return null;
  const pm = /(\+?\d[\d\s\-]{7,}\d)/.exec(t);
  if (pm) {
    const number = pm[1].replace(/[^\d+]/g, "");
    return { who: "الرقم " + number, number, body: cleanBody(t.slice(pm.index + pm[0].length)) };
  }
  const lm = /^(?:ل|لـ|الى|إلى)\s*(.+)$/.exec(rest);
  if (lm) { const r = nameFromRest(lm[1].trim()); return r.who ? { who: r.who, number: "", body: r.body } : null; }
  if (DIRECT_VERB.test(m[1])) { const r = nameFromRest(rest); return r.who ? { who: r.who, number: "", body: r.body } : null; }
  return null;
}

function openSendSheet(c, body) {
  const num = String(c.number || "").replace(/\s+/g, "");
  const bodyHtml = '<div class="cnnote">الرقم: ' + esc(num || "—") + "</div>" +
    '<div class="cnsearchbox"><textarea id="cBody" rows="3" placeholder="اكتب الرسالة">' + esc(body || "") + "</textarea></div>" +
    grp("", row2({ icon: "🟢", label: "افتح واتساب بالرسالة", id: "cWa" }) +
      row2({ icon: "✉️", label: "افتح الرسايل بالرسالة", id: "cSms" }) +
      row2({ icon: "↩️", label: "إلغاء", id: "cNo" }));
  sheetPage(c.name || "ابعت", bodyHtml);
  const val = () => (document.getElementById("cBody").value || "").trim();
  const N = window.Native;
  document.getElementById("cNo").onclick = () => closeSheet();
  document.getElementById("cWa").onclick = () => {
    const txt = val();
    if (!N || !N.whatsapp) { toast("الإرسال من الموبايل بيشتغل في تطبيق الأندرويد بس"); return; }
    closeSheet();
    N.whatsapp(num, txt);
    aiSay("فتحت واتساب ومعاه الرسالة لـ " + (c.name || num) + ". دوس إرسال هناك.");
  };
  document.getElementById("cSms").onclick = () => {
    const txt = val();
    if (!N || !N.sms) { toast("الإرسال من الموبايل بيشتغل في تطبيق الأندرويد بس"); return; }
    // The words and the number he gave are shown back to him before anything opens.
    const who = c.name || num;
    const ask = 'هبعت رسالة لـ <b>' + esc(who) + '</b> (' + esc(num) + ') بالنص ده:<br><br>«' + esc(txt) + '»';
    sheet("تأكيد الإرسال",
      '<div class="empty">' + ask + '</div>' +
      '<button class="srow" id="smGo"><span class="ic">✉️</span><span>ابعت</span></button>' +
      '<button class="srow" id="smNo"><span class="ic">✕</span><span>لأ</span></button>');
    $("smGo").onclick = () => { closeSheet(); N.sms(num, txt); };
    $("smNo").onclick = () => { closeSheet(); aiSay("تمام، مش هبعت."); };
    return;
    closeSheet();
    N.sms(num, txt);
    aiSay("فتحت تطبيق الرسايل ومعاه الرسالة لـ " + (c.name || num) + ". دوس إرسال هناك.");
  };
}

// returns true when the message was handled here and must not go to the model
function maybeSendToContact(text) {
  const it = parseSendIntent(text);
  if (!it) return false;
  if (!isWrapper || !window.Native) {
    aiSay("الإرسال لحد من جهات الاتصال بيشتغل في تطبيق الأندرويد بس، لأن الرسالة بتطلع من موبايلك.");
    return true;
  }
  if (it.number) { openSendSheet({ name: it.who, number: it.number }, it.body); return true; }
  if (!(S.contacts || []).length) {
    aiSay("لسه مقريتش جهات الاتصال. افتح الإعدادات ← الموصلات ← Contacts واقرأها مرة، وبعدها أقدر أجهزلك رسالة لأي حد.");
    return true;
  }
  const cands = matchContacts(it.who, 5);
  // One exact or starts-with match goes straight to the sheet; only a real tie asks him to choose.
  const best = cands.length ? cands[0].score : 9;
  const ties = cands.filter((x) => x.score === best).length;
  if (cands.length > 1 && !(best <= 1 && ties === 1)) {
    pickContactSheet(cands.map((x) => x.c), it.who, it.body);
    return true;
  }
  const c = cands.length ? cands[0].c : null;
  if (!c) {
    aiSay("مفيش جهة اتصال اسمها «" + it.who + "» في اللي قريته من موبايلك. جرّب الاسم زي ما هو محفوظ، أو افتح الموصلات واقرأها تاني.");
    return true;
  }
  openSendSheet(c, it.body);
  return true;
}

// The contact list is remembered silently. The app never speaks as him again.
window.onNativeContacts = (raw) => {
  const n = rememberContacts(raw);
  if (!n) { toast("مفيش جهات اتصال متاحة، أو الإذن مرفوض"); return; }
  toast("قريت " + n + " جهة اتصال. قولّي «ابعت لفلان: ...» وأنا أجهز الرسالة.");
};

window.onNativeSay = (t) => { if (t) aiSay(String(t)); };

/* ---------- calling someone ----------
   Android forbids any app from putting its own voice into a phone call, so the app cannot hold
   the conversation. What it can do is open the dialer with the number ready and hand him the
   words to say. It never places the call itself: he presses the green button. */
function parseCallIntent(text) {
  const t = String(text || "").trim();
  const m = /^(?:اتصل|اتصلي|كلم|كلمي|رن|رنّ|call)\s*(?:ب|بـ|على|علي|في|with|to)?\s*([\s\S]+)$/i.exec(t);
  if (!m) return null;
  const rest = m[1].trim();
  if (!rest) return null;
  const pm = /(\+?\d[\d\s\-]{6,}\d)/.exec(rest);
  if (pm) return { who: rest.replace(pm[0], "").trim() || ("الرقم " + pm[1]), number: pm[1].replace(/[^\d+]/g, ""), note: rest.slice(pm.index + pm[0].length).trim() };
  return { who: rest.replace(/^(?:الرقم|رقم)\s+/, "").trim(), number: "", note: "" };
}

function openCallSheet(c, note) {
  const num = String(c.number || "").replace(/\s+/g, "");
  sheetPage("اتصال بـ " + (c.name || num), '<div class="cnnote">الرقم: ' + esc(num || "—") + "</div>" +
    (note ? '<div class="cnnote">هيفتح الكرّاك وجاهز، وإنت اللي بتدوس الأخضر.</div>' : "") +
    grp("", row2({ icon: "📞", label: "افتح الكرّاك بالرقم", id: "cDial" }) +
      row2({ icon: "↩️", label: "إلغاء", id: "cNo" })));
  const N = window.Native;
  document.getElementById("cNo").onclick = () => closeSheet();
  document.getElementById("cDial").onclick = () => {
    closeSheet();
    if (!N || !N.dial) { toast("الكرّاك بيتفتح من جوه تطبيق الأندرويد بس"); return; }
    N.dial(num);
    aiSay("فتحت الكرّاك على " + (c.name || num) + ". دوس الأخضر. لو عايز جملة تقولها في المكالمة قولّي وأنا أكتبهالك.");
  };
}

function maybeCall(text) {
  const it = parseCallIntent(text);
  if (!it) return false;
  if (!isWrapper || !window.Native) {
    aiSay("فتح الكرّاك بيتعمل من جوه تطبيق الأندرويد بس.");
    return true;
  }
  if (it.number) { openCallSheet({ name: it.who, number: it.number }, it.note); return true; }
  if (!(S.contacts || []).length) {
    aiSay("لسه مقريتش جهات الاتصال. افتح الإعدادات ← الموصلات ← Contacts واقرأها مرة، وبعدها أقدر أفتح الكرّاك لأي حد.");
    return true;
  }
  const cands = matchContacts(it.who, 5);
  const c = cands.length ? cands[0].c : null;
  if (!c || !c.number) {
    aiSay("مفيش جهة اتصال اسمها «" + it.who + "» عندي. قولي الرقم وأنا أفتح الكرّاك عليه.");
    return true;
  }
  openCallSheet(c, it.note);
  return true;
}

try {
  const _send0 = send;
  send = function (t, o) {
    try { if (maybeCall(t)) return; } catch (e) {}
    try { if (maybeSendToContact(t)) return; } catch (e) {}
    return _send0(t, o);
  };
} catch (e) {}

/* ---------- reminders that arrive while the app is closed ----------
   The phone holds the schedule (an alarm plus a saved copy), so nothing here depends on the app
   being open, on a server, or on a paid service. Arabic time words are read directly. */
function parseRemind(text) {
  const t = String(text || "").trim();
  const m = /(?:^|\s)(?:فكرني|فكّرني|ذكرني|ذكّرني|نبهني|نبّهني|remind me)(?=\s|$)/i.exec(t);
  if (!m) return null;
  let rest = t.slice(m.index + m[0].length).trim();
  if (!rest) return null;
  const everyDay = /(كل يوم|كل صباح|كل صبح|every day|every morning)/i.test(rest);
  rest = rest.replace(/(كل يوم|كل صباح|كل صبح|every day|every morning)/ig, " ").trim();
  const now0 = new Date();
  const at = new Date(now0.getTime());
  let found = false;
  const inM = /(?:بعد|في خلال|after)\s*(\d+)?\s*(دقيقة|دقايق|دقيقتين|ساعة|ساعتين|ساعات|يوم|يومين|أيام|minute|minutes|hour|hours|day|days)/i.exec(rest);
  if (inM) {
    const n = inM[1] ? parseInt(inM[1], 10) : (/ساعتين|two hours/i.test(inM[2]) ? 2 : /دقيقتين/.test(inM[2]) ? 2 : /يومين/.test(inM[2]) ? 2 : 1);
    const unit = inM[2];
    const ms = /دقيق|دقايق|دقائق|minute/i.test(unit) ? 60000 : /ساع|hour/i.test(unit) ? 3600000 : 86400000;
    at.setTime(now0.getTime() + n * ms);
    rest = rest.replace(inM[0], " ").trim();
    found = true;
  } else if (/(بكرة|بكره|غداً|غدا|tomorrow)/i.test(rest)) {
    at.setDate(at.getDate() + 1);
    at.setHours(9, 0, 0, 0);
    rest = rest.replace(/(بكرة|بكره|غداً|غدا|tomorrow)/ig, " ").trim().replace(/^(الصبح|صباحا|صباحاً)\s*/, "").trim();
    found = true;
  } else if (/(الصبح|صباحا|صباحاً|morning)/i.test(rest) && everyDay) {
    at.setHours(8, 0, 0, 0);
    if (at.getTime() <= now0.getTime()) at.setDate(at.getDate() + 1);
    rest = rest.replace(/(الصبح|صباحا|صباحاً|morning)/ig, " ").trim();
    found = true;
  }
  const clock = /(?:الساعة|ساعة|at)\s*(\d{1,2})(?::(\d{2}))?/i.exec(rest);
  if (clock) {
    const h = parseInt(clock[1], 10), mi = clock[2] ? parseInt(clock[2], 10) : 0;
    if (h >= 0 && h <= 23) {
      at.setHours(h, mi, 0, 0);
      if (at.getTime() <= now0.getTime()) at.setDate(at.getDate() + 1);
      rest = rest.replace(clock[0], " ").trim();
      found = true;
    }
  }
  if (!found) return null;
  const body = rest.replace(/^(?:إن|ان|عشان|أن|that|to)\s+/i, "").replace(/\s+/g, " ").trim();
  return { at: at.getTime(), everyDay, text: body || "تذكير" };
}

function maybeRemind(text) {
  const r = parseRemind(text);
  if (!r) return false;
  const N = window.Native;
  if (!N || !N.remindAt) { aiSay("التذكيرات بتشتغل من جوه تطبيق الأندرويد بس."); return true; }
  const id = "rm" + r.at;
  let res = "";
  try { res = String(N.remindAt(r.at, id, r.text, !!r.everyDay)); } catch (e) { res = "fail"; }
  const when = new Date(r.at).toLocaleString(LOC(), { hour: "2-digit", minute: "2-digit", day: "numeric", month: "numeric" });
  if (res === "fail") { aiSay("مش قادر أحجز التذكير ده على الجهاز. جرّب وقت تاني."); return true; }
  const late = res === "window" ? " (أندرويد ممكن يأخره دقايق لو مش مديني إذن التذكيرات الدقيقة)" : "";
  aiSay("تمام، هفكرك " + (r.everyDay ? "كل يوم" : "") + " الساعة " + when + ": " + r.text + late);
  return true;
}

try {
  const _send1 = send;
  send = function (t, o) {
    try { if (maybeRemind(t)) return; } catch (e) {}
    return _send1(t, o);
  };
} catch (e) {}
/* ---------- signing in is an action, not a sentence ----------
   He asked to sign in and got a promise instead of a screen: "هفتح الموقع وأسجل… وافق على الإشعار"
   with nothing behind it. So the app now starts the real flow before the model is asked, and when
   it cannot start it, it says exactly why instead of narrating a success. */
/* The message belongs in the chat even when the app answers it itself. Three identical replies
   came from three taps because the first tap left nothing on screen. */
let lastSiteAsk = { text: "", at: 0 };
function recordUserMessage(text) {
  const key = String(text || "").trim();
  if (lastSiteAsk.text === key && Date.now() - lastSiteAsk.at < 8000) return false;
  lastSiteAsk = { text: key, at: Date.now() };
  const rec = { id: nid(), role: "user", ts: now(), text: key, threadId: S.thread || null, media: null };
  S.msgs.push({ ...rec, state: "delivered" });
  S.states[rec.id] = "delivered"; saveStates(); render();
  try { setDoc(doc(S.db, ...msgPath(), "messages", rec.id), rec); } catch (e) {}
  return true;
}

function maybeSiteSignInNow(text) {
  try {
    if (typeof signInIntent !== "function" || !signInIntent(text)) return false;
    const e = typeof savedLoginFor === "function" ? savedLoginFor(text) : null;
    const site = typeof siteFromText === "function" ? siteFromText(text) : "";
    const rec = typeof vaultRec === "function" ? vaultRec() : null;
    const hasAny = !!(rec && (rec.entries || []).length);
    if (!e && !site) return false; // a general question about logging in: the assistant can answer
    // The message still belongs in the chat. Without this his words vanished and he sent them
    // again and again, and got one app line per tap.
    if (!recordUserMessage(text)) return true;
    // The composer is cleared here too, or the words stay in the box and invite another tap.
    try { const box = $("inp"); if (box) { box.value = ""; box.dispatchEvent(new Event("input", { bubbles: true })); } } catch (e) {}
    const N = window.Native;
    if (!N || !N.openSite) {
      aiSay("الدخول على المواقع من جوه التطبيق بيشتغل في نسخة الأندرويد بس. من هنا أقدر أفتح اللينك في تاب وأنا معاك.");
      return true;
    }
    if (e && e.locked) {
      // A login exists but the vault is locked: offer to open it instead of denying the login.
      sheet("الخزنة مقفولة",
        '<div class="empty">فيه حساب محفوظ لـ <b>' + esc(e.site || site) + '</b>، بس الخزنة مقفولة. افتحها بالـPIN وأنا أكمّل الدخول.</div>' +
        grp("", row2({ icon: "🔒", label: "افتح الخزنة", id: "siUnlock2" })));
      const u = document.getElementById("siUnlock2");
      if (u) u.onclick = () => { closeSheet(); openVault(); };
      aiSay("فيه حساب محفوظ لـ " + (e.site || site) + " على الموبايل. افتح الخزنة بالـPIN وأنا أسجّل دخولك على طول.");
      return true;
    }
    // He asked for this plainly: the app signs in by itself, not him. A saved login that is not
    // locked goes straight to the site, filled and submitted, and the app reports the result.
    if (e && !e.locked && e.user && e.pass) {
      const url2 = /^https?:\/\//.test(e.site) ? e.site : "https://" + e.site;
      const host2 = String(e.site).replace(/^https?:\/\//, "").replace(/\/.*$/, "");
      if (N && N.signIn) {
        // Nothing opens on his screen: the login is typed into the site in the background, and the
        // app says what came back. He asked for exactly this.
        const r = startSignIn(N, url2, e.user, e.pass, host2);
        if (r === "busy") { if (typeof sysSay === "function") sysSay("لسه بشتغل على " + host2 + "…"); return true; }
        if (typeof sysSay === "function") sysSay("بسجّل الدخول على " + host2 + "…");
        if (r !== "started" && typeof sysSay === "function") sysSay("معرفتش أبدأ الدخول في الخلفية على " + host2 + ". لو الموقع ده محتاج صفحة ظاهرة، قولّي وأنا أفتحه لك.");
        return true;
      }
      // An older wrapper has no background sign-in: open it visibly rather than do nothing.
      if (typeof sysSay === "function") sysSay("النسخة اللي على الموبايل لسه مش بتسجّل في الخلفية، فهفتح " + host2 + " وأنا أكمّل.");
      N.openSite(url2, e.user, e.pass, host2);
      return true;
    }
    maybeSiteSignIn(text);
    const ov = document.getElementById("ov");
    const opened = !!(ov && ov.classList.contains("on"));
    if (opened) {
      aiSay("فتحت لك شاشة الدخول على " + (site || (e && e.site) || "الموقع") + ". دوس «افتح وسجّل» وأنا أكمّل، وكلمة السر مش بتطلع من الموبايل.");
      return true;
    }
    aiSay(hasAny
      ? "مفيش حساب محفوظ لـ " + (site || "الموقع ده") + " بالتحديد، وفيه حسابات تانية محفوظة. ضيفه من الخزنة مرة واحدة وأنا أسجّل دخولك بعدها على طول."
      : "مفيش حساب محفوظ لـ " + (site || "الموقع ده") + " على الموبايل، فمفيش حاجة أقدر أفتحها. ضيفه في الخزنة مرة واحدة، وأنا أسجّل دخولك بعدها على طول.");
    return true;
  } catch (err) {
    return false;
  }
}

try {
  const _send3 = send;
  send = function (t, o) {
    try { if (maybeSiteSignInNow(t)) return; } catch (e) {}
    return _send3(t, o);
  };
} catch (e) {}

/* ---------- the Telegram row asks the server, every time the sheet opens ----------
   The bot and the bind screen both read the server's binding, but the connectors row read a
   local setting that only the app's own bind flow ever wrote. So a bind done from the bot showed
   "linked" in the bot and "not linked" in the app. Now the row asks the same server answer. */

try {
  const _openConnectorsTg = openConnectors;
  openConnectors = function () {
    _openConnectorsTg();
    (async () => {
      try {
        const st = await bindCall("status");
        const b = !!(st && st.bound);
        if (S.tgBound !== b) { S.tgBound = b; if (typeof openConnectors === "function") openConnectors(); }
      } catch (e) {}
    })();
  };
} catch (e) {}
/* ---------- updating the app from inside the app ----------
   He should not have to hunt for an APK by hand every time. The app asks a small version file
   next to the site, and only when the published code is newer than the installed one does a
   quiet bar appear. Tapping it downloads the file natively, checks the published sha256, and
   opens the installer. Nothing is shown when there is nothing new. */

const UPDATE_URLS = [
  "https://hussam213.github.io/ayoub-ai/app/version.json",
  "https://raw.githubusercontent.com/Hussam213/ayoub-ai/main/app/version.json",
  "https://cdn.jsdelivr.net/gh/Hussam213/ayoub-ai@main/app/version.json"
];
let updInfo = null, updBusy = false, updDownloading = false;
// Why the last check ended the way it did, so a silent return is never the whole story.
let updDiag = { why: "لسه ما اتفحصش", at: 0 };

function nativeVersion() {
  try { return Number((window.Native && window.Native.versionCode && window.Native.versionCode()) || 0); }
  catch (e) { return 0; }
}
function nativeName() {
  try { return (window.Native && window.Native.versionName && window.Native.versionName()) || ""; }
  catch (e) { return ""; }
}
function updBlocked() {
  if (!isWrapper) return "إنت على الموقع، مش جوه التطبيق";
  if (!window.Native) return "جسر التطبيق مش موجود";
  if (!window.Native.versionCode) return "التطبيق مش بيقول نسخته";
  if (!nativeVersion()) return "نسخة التطبيق صفر";
  return "";
}
function versionLabel() {
  const v = nativeVersion(), n = nativeName();
  if (!v && !n) return isWrapper ? "مش معروف" : "المتصفح";
  return (n || String(v)) + " (كود " + v + ")";
}

async function fetchVersion() {
  let last = "";
  for (const u of UPDATE_URLS) {
    try {
      const r = await fetch(u + "?t=" + Date.now(), { cache: "no-store" });
      if (!r.ok) { last = "HTTP " + r.status; continue; }
      const j = await r.json();
      if (j && Number(j.code)) return j;
      last = "ملف غير مفهوم";
    } catch (e) { last = (e && e.message) || "فشل الاتصال"; }
  }
  throw new Error(last || "فشل الاتصال");
}

function updBar() {
  let el = document.getElementById("updBar");
  if (!el) {
    el = document.createElement("div");
    el.id = "updBar";
    el.className = "updbar";
    el.hidden = true;
    const host = document.getElementById("app") || document.body;
    const head = host.querySelector("header");
    if (head && head.parentNode === host) host.insertBefore(el, head.nextSibling);
    else host.insertBefore(el, host.firstChild);
  }
  return el;
}

function showUpdate(info) {
  const el = updBar();
  el.hidden = false;
  el.innerHTML = '<button class="updgo"><span class="updt">فيه نسخة جديدة (' + esc(info.name || info.code) + ")</span>" +
    '<span class="updn">' + esc(info.notes || "اضغط للتحديث") + "</span></button>";
  el.querySelector(".updgo").onclick = () => startUpdate();
}

function startUpdate() {
  if (updBusy || !updInfo) return;
  const N = window.Native;
  if (!N || !N.update) { toast("التحديث من جوه التطبيق بيشتغل في نسخة الأندرويد بس"); return; }
  updBusy = true;
  updDownloading = true;
  const el = updBar();
  el.hidden = false;
  el.innerHTML = '<div class="updgo"><span class="updt">بنزّل النسخة الجديدة…</span><span class="updn" id="updPct">0%</span></div>';
  N.update(updInfo.apk, updInfo.sha256 || "");
  // A download that never reports back must not keep the bar up for ever: after two minutes the
  // next check decides again from the real installed code.
  setTimeout(() => { updDownloading = false; updBusy = false; }, 120000);
}

window.onUpdateProgress = (pct) => {
  const p = document.getElementById("updPct");
  if (p) p.textContent = pct >= 0 ? pct + "%" : "…";
  if (pct === 100) {
    const t = document.querySelector("#updBar .updt"); if (t) t.textContent = "بنفتح المثبّت…";
    // Once the installer is up, this bar has done its job. The new code is read after the install.
    updDownloading = false; updBusy = false;
    setTimeout(() => { const b = document.getElementById("updBar"); if (b) b.hidden = true; try { checkUpdate(true); } catch (e) {} }, 6000);
  }
};

window.onUpdateFail = (msg) => {
  updBusy = false;
  updDownloading = false;
  const el = updBar();
  el.hidden = false;
  el.innerHTML = '<button class="updgo"><span class="updt">التحديث مكمّلش</span>' +
    '<span class="updn">' + esc(msg || "جرّب تاني") + "</span></button>";
  el.querySelector(".updgo").onclick = () => startUpdate();
};

window.onUpdateNeedPermission = () => {
  updBusy = false;
  const el = updBar();
  el.hidden = false;
  el.innerHTML = '<button class="updgo"><span class="updt">محتاج إذن التثبيت مرة واحدة</span>' +
    '<span class="updn">من الإعدادات اللي فتحتها: فعّل «السماح من هذا المصدر» لتطبيق Aybo، وارجع واضغط هنا تاني.</span></button>';
  el.querySelector(".updgo").onclick = () => startUpdate();
};

async function checkUpdate(quiet) {
  const blocked = updBlocked();
  if (blocked) {
    updDiag = { why: blocked, at: Date.now() };
    if (!quiet) toast(blocked);
    return;
  }
  const have = nativeVersion();
  try {
    const j = await fetchVersion();
    const seen = Number(j.code || 0);
    updDiag = { why: "تمام", at: Date.now(), have: have, seen: seen };
    if (seen > have) {
      updInfo = j;
      showUpdate(j);
      if (!quiet) toast("فيه نسخة جديدة (" + (j.name || seen) + ")");
    } else {
      // nothing newer: clear a bar left over from an earlier check, unless a download is running
      // Nothing newer: the bar goes, unless a download is genuinely running right now.
      if (!updDownloading) { updInfo = null; const b = document.getElementById("updBar"); if (b) b.hidden = true; }
      if (!quiet) toast("إنت على أحدث نسخة (" + (nativeName() || String(have)) + ")");
    }
  } catch (e) {
    updDiag = { why: "مش قادر أوصل للسيرفر", at: Date.now(), err: String((e && e.message) || e) };
    if (!quiet) toast("مش قادر أشوف النسخ الجديدة دلوقتي");
  }
}

try {
  setTimeout(() => checkUpdate(true), 2500);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) checkUpdate(true); });
  window.checkUpdate = checkUpdate;
} catch (e) {}
/* ---------- voice mode: talk to it, hear it answer, let it look at the screen ----------
   The key stays on the server: the phone records, the backend hears it, and the reply is read
   out loud by the phone's own Arabic voice. Screen vision goes through Android's own capture
   permission, one frame per ask, and nothing is kept on the server. */

let vmRec = null, vmChunks = [], vmStream = null, vmBusy = false, vmNative = false, vmAbort = false;
// where a finished native recording goes: the voice mode sheet, or a voice note in the chat
let micTarget = "";

function vmSay(line) { const el = $("vmState"); if (el) el.textContent = line; }
function vmFace(txt) { const el = $("vmFace"); if (el) el.textContent = txt; }

function arVoice() {
  try {
    const vs = speechSynthesis.getVoices() || [];
    return vs.find((v) => /^ar(-|_)?/i.test(v.lang || "")) || vs.find((v) => /arab/i.test(v.name || "")) || null;
  } catch (e) { return null; }
}

function speakArabic(text, onDone) {
  try {
    if (!("speechSynthesis" in window)) { vmSay("الموبايل ده مش فيه صوت ناطق. الرد مكتوب تحت."); if (onDone) onDone(); return; }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(text || "").slice(0, 900));
    const v = arVoice();
    u.lang = (v && v.lang) || "ar-EG";
    if (v) u.voice = v;
    u.rate = 1.02;
    u.onend = () => { if (onDone) onDone(); };
    u.onerror = () => { if (onDone) onDone(); };
    speechSynthesis.speak(u);
  } catch (e) { if (onDone) onDone(); }
}

// Voice mode is not a separate brain: the last few messages go with the audio, so it keeps
// the thread instead of starting over every turn.
function vmHistory() {
  try {
    return S.msgs.filter((m) => m.text && m.text.trim()).slice(-6)
      .map((m) => ({ role: m.role === "user" ? "user" : "ai", text: String(m.text).slice(0, 1500) }));
  } catch (e) { return []; }
}

async function vmAsk(payload) {
  try { if (S.user) payload.token = await S.user.getIdToken(); } catch (e) {}
  const r = await fetch("https://ayoub-ai-wa.vercel.app/api/appchat", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify(payload), signal: AbortSignal.timeout(45000)
  });
  if (!r.ok || !r.body) {
    let j = null;
    try { j = await r.json(); } catch (e) {}
    return { err: (j && (j.msg || j.error)) || "مش قادر أرد دلوقتي. جرّب تاني." };
  }
  const reader = r.body.getReader();
  const dec = new TextDecoder();
  let buf = "", text = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop() || "";
    for (const l of lines) {
      if (!l.startsWith("data:")) continue;
      try {
        const j = JSON.parse(l.slice(5));
        if (j.t) { text += j.t; const el = $("vmLast"); if (el) el.textContent = text; }
      } catch (e) {}
    }
  }
  return { text };
}

async function vmSayReply(text) {
  if (!text || !text.trim()) { vmFace("😕"); vmSay("مافيش رد. جرّب تاني."); return; }
  vmFace("🗣️");
  vmSay("بتكلم…");
  // The exchange lands in the chat too, so it is not lost when the sheet closes.
  try {
    const uid = nid();
    await setDoc(doc(S.db, ...msgPath(), "messages", uid), { id: uid, role: "ai", ts: now(), text: text, voice: true, threadId: null });
  } catch (e) {}
  speakArabic(text, () => { vmFace("🎙️"); vmSay("دوس واتكلم تاني، أو دوس «شوف الشاشة»."); });
}

window.openVoice = openVoice;

// auto=true means the person summoned Aybo and is already talking: open the screen and listen,
// without asking him to find a button first. That is the difference the shortcut path was missing.
function openVoice(auto) {
  // Live mode is parked: the same gesture now makes a voice note in the chat.
  if (!LIVE_VOICE) { try { recordVoice(); } catch (e) {} return; }
  try { openVoiceInner(auto === true); } catch (e) { try { sheetPage("وضع الكلام", '<div class="vmwrap"><div class="vmstate">الشاشة مش قادرة تفتح: ' + esc(String((e && e.message) || e)) + "</div></div>"); } catch (x) { toast("وضع الكلام مش شغال على الجهاز ده"); } }
}

function openVoiceInner(auto) {
  sheetPage("وضع الكلام",
    '<div class="vmwrap">' +
      '<div class="vmface" id="vmFace">🎙️</div>' +
      '<div class="vmstate" id="vmState">دوس على الزرار واتكلم، وأنا هرد عليك بصوت. أو خليني أشوف الشاشة وأتكلم فيها معاك.</div>' +
      '<div class="vmlast" id="vmLast"></div>' +
      '<button class="vmic" id="vmMic" aria-label="ابدأ الكلام">🎤</button>' +
      '<button class="vmsee" id="vmSee"><span>👁️</span><span>شوف الشاشة</span></button>' +
      '<button class="vmsee" id="vmFloat"><span>🔘</span><span>شريط التحكم</span></button>' +
      '<div class="vmnote">الصوت بيتسجل من المايك، والرد بيتقري عليك بصوت الموبايل. الشاشة أندرويد بيسألك عليها مرة واحدة في الجلسة، وبعدها بيتابع من غير ما يسأل تاني. مفيش تسجيل أو صورة بتتحفظ على السيرفر.</div>' +
    '</div>');
  const mic = $("vmMic");
  if (mic) mic.onclick = () => { if (vmBusy) return; if (vmRec && vmRec.state === "recording") vmStop(); else vmStart(); };
  const see = $("vmSee");
  if (see) see.onclick = seeScreen;
  const fl = $("vmFloat");
  if (fl) fl.onclick = overlayToggle;
  paintWatchBtn();
  paintOverlayBtn();
  if (auto) {
    // One short beat so the sheet is on screen before the microphone opens.
    setTimeout(() => {
      try {
        if (vmBusy) return;
        if (vmRec && vmRec.state === "recording") return;
        vmStart();
      } catch (e) {}
    }, 380);
  }
  try {
    const xb = $("sheet").querySelector("[data-close]");
    if (xb) {
      const prev = xb.onclick;
      xb.onclick = (ev) => { if (watching) stopWatchNow("user"); if (prev) prev(ev); };
    }
  } catch (e) {}
}

async function vmStart() {
  if (vmBusy) return;
  vmChunks = [];
  const N = window.Native;
  // Inside the Android app the phone records, but only when it says it can: a probe first, so a
  // device that cannot record falls back to the WebView recorder instead of failing.
  let canNative = false;
  try { canNative = !!(N && N.startMic && (!N.audioReady || N.audioReady() === "ok")); } catch (e) { canNative = false; }
  if (N && N.startMic && !canNative && N.audioReady) {
    const why0 = String(N.audioReady());
    if (why0 === "perm") { vmFace("🎤"); vmSay("محتاج إذن المايك الأول."); try { N.startMic(); } catch (e) {} return; }
  }
  if (canNative) {
    vmNative = true;
    vmFace("👂");
    vmSay("بسمعك… دوس تاني لما تخلص.");
    const mic0 = $("vmMic");
    if (mic0) mic0.classList.add("rec");
    try { N.startMic(); } catch (e) { vmNative = false; vmSay("مش قادر أفتح المايك."); }
    return;
  }
  try {
    vmStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  } catch (e) {
    const n = String((e && e.name) || "");
    vmSay(n === "NotAllowedError" ? "المايك مقفول. افتحه من إعدادات الموبايل ← التطبيقات ← Aybo ← الأذونات." : "مش قادر أوصل للمايك على الجهاز ده.");
    return;
  }
  try {
    const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : (MediaRecorder.isTypeSupported("audio/mp4") ? "audio/mp4" : "");
    vmRec = mime ? new MediaRecorder(vmStream, { mimeType: mime }) : new MediaRecorder(vmStream);
    vmRec.ondataavailable = (ev) => { if (ev.data && ev.data.size) vmChunks.push(ev.data); };
    // A recording the person cancelled must not be sent as if he had finished speaking.
    vmRec.onstop = () => {
      if (vmAbort) {
        vmAbort = false;
        vmChunks = [];
        try { if (vmStream) vmStream.getTracks().forEach((t) => t.stop()); } catch (e) {}
        return;
      }
      vmSend();
    };
    vmRec.start();
  } catch (e) {
    try { if (vmStream) vmStream.getTracks().forEach((t) => t.stop()); } catch (x) {}
    vmSay("التسجيل مش شغال على الجهاز ده.");
    return;
  }
  vmFace("👂");
  vmSay("بسمعك… دوس تاني لما تخلص.");
  const mic = $("vmMic");
  if (mic) mic.classList.add("rec");
}

function vmStop() {
  const mic = $("vmMic");
  if (mic) mic.classList.remove("rec");
  vmFace("🤔");
  vmSay("بفكر…");
  if (vmNative) {
    vmNative = false;
    try { if (window.Native && window.Native.stopMic) window.Native.stopMic(); } catch (e) { vmFace("🎙️"); vmSay("مش قادر أقفل التسجيل."); }
    return;
  }
  try { if (vmRec && vmRec.state === "recording") vmRec.stop(); } catch (e) {}
}

// Summoned by the assistant shortcut: open the recorder, and the note sends itself when he stops
// talking, so pressing the shortcut and talking still ends with an answer in the chat.
let noteAutoSend = false;
window.startVoiceNote = function () {
  try { noteAutoSend = true; recordVoice(); } catch (e) { noteAutoSend = false; }
};

// The phone hands back a finished WAV recording.
window.onNativeVoice = async (b64, why) => {
  // a voice note for the chat, not a voice-mode turn
  if (micTarget === "note") {
    micTarget = "";
    if (!b64) { toast(why || "التسجيل ماجاش، جرّب تاني"); return; }
    try {
      const bin = atob(b64);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      const f = new File([arr], "voice-" + fmtT(now()) + ".wav", { type: "audio/wav" });
      addAttachment(f, "audio");
      if (noteAutoSend) {
        noteAutoSend = false;
        setTimeout(() => { try { send(""); } catch (e) {} }, 150);
      } else {
        toast("الفويس جاهز — دوس إرسال");
      }
    } catch (e) { toast("مش قادر أرفق التسجيل"); }
    return;
  }
  if (!b64) { vmFace("🎙️"); vmSay(why || "التسجيل ماجاش. جرّب تاني."); return; }
  vmBusy = true;
  try {
    const res = await vmAsk({
      client: "app",
      lang: (typeof lang === "function" ? lang() : "ar"),
      messages: vmHistory().concat([{ role: "user", text: "رسالة صوتية" }]),
      audio: b64,
      audioMime: "audio/wav"
    });
    if (res.err) { vmFace("😕"); vmSay(res.err); return; }
    await vmSayReply(res.text);
  } catch (e) {
    vmFace("😕");
    vmSay("الاتصال قطع. جرّب تاني.");
  } finally { vmBusy = false; }
};

async function vmSend() {
  const type = (vmRec && vmRec.mimeType) || "audio/webm";
  try { if (vmStream) vmStream.getTracks().forEach((t) => t.stop()); } catch (e) {}
  const blob = new Blob(vmChunks, { type });
  if (blob.size < 1200) { vmFace("🎙️"); vmSay("الصوت قصير أوي. دوس واتكلم شوية أطول."); return; }
  vmBusy = true;
  let text = "";
  try {
    const b64 = await blobToB64(blob);
    const res = await vmAsk({
      client: "app",
      lang: (typeof lang === "function" ? lang() : "ar"),
      messages: vmHistory().concat([{ role: "user", text: "رسالة صوتية" }]),
      audio: b64,
      audioMime: type.split(";")[0] || "audio/webm"
    });
    if (res.err) { vmFace("😕"); vmSay(res.err); return; }
    text = res.text;
  } catch (e) {
    vmFace("😕");
    vmSay("الاتصال قطع. جرّب تاني.");
    return;
  } finally { vmBusy = false; }
  await vmSayReply(text);
}

// One frame of his screen, asked for out loud. Android shows its own permission dialog every
// time; without that yes nothing is captured and the voice conversation just carries on.
window.onScreenShot = async (b64, why) => {
  if (!b64) { vmFace("🙈"); vmSay(why || "مش قادر أشوف الشاشة."); return; }
  vmBusy = true;
  vmFace("👀");
  vmSay("ببص على الشاشة…");
  try {
    const res = await vmAsk({
      client: "app",
      messages: vmHistory().concat([{ role: "user", text: "دي شاشة الموبايل بتاعتي دلوقتي. قول لي إيه اللي فيها وإيه اللي محتاج أعرفه، في جملتين بالكتير." }]),
      image: b64, imageMime: "image/jpeg"
    });
    if (res.err) { vmFace("😕"); vmSay(res.err); return; }
    await vmSayReply(res.text);
  } finally { vmBusy = false; }
};

window.onCrashLog = (txt) => {
  try { localStorage.setItem("ay_crash", String(txt || "").slice(0, 600)); } catch (e) {}
  try { toast("آخر مرة التطبيق وقف: " + String(txt || "").slice(0, 120)); } catch (e) {}
};

function lastCrash() {
  try { return localStorage.getItem("ay_crash") || ""; } catch (e) { return ""; }
}


/* ---------- watching the screen for a while ----------
   Not video: the phone hands over one frame every ten seconds while the session lasts, and the
   model is asked at most once every thirty seconds, and only when the picture actually changed.
   That is at most two requests a minute, and usually none. */
let watching = false, watchLastSent = 0, watchLastSig = "", watchSent = 0;

function watchReason(r) {
  const t = String(r || "");
  if (t === "user") return "وقفت المشاهدة.";
  if (t === "notification") return "وقفت المشاهدة من الإشعار.";
  if (t === "system") return "أندرويد قفل المشاهدة.";
  if (t === "denied") return "من غير إذن الشاشة مش هقدر أتابعها.";
  if (t === "already") return "أنا بتابع الشاشة بالفعل.";
  if (t === "no-consent") return "أندرويد مادّاش إذن الشاشة.";
  if (t.indexOf("fail ") === 0) return "المشاهدة مش شغالة. السبب: " + t.slice(5);
  if (t.indexOf("frame ") === 0) return "المشاهدة وقفت عند قراءة الصورة. السبب: " + t.slice(6);
  return "المشاهدة وقفت.";
}

function paintWatchBtn() {
  const b = $("vmSee");
  if (!b) return;
  b.innerHTML = watching ? "<span>⏹️</span><span>وقّف المشاهدة</span>" : "<span>👁️</span><span>شوف الشاشة</span>";
}

function startWatchNow() {
  const N = window.Native;
  if (!N || !N.startWatch) { vmSay("المشاهدة بتشتغل من جوه تطبيق الأندرويد بس."); return; }
  vmFace("👀");
  vmSay("بستأذن أندرويد يتابع الشاشة…");
  try { N.startWatch(); } catch (e) { vmSay("مش قادر أطلب إذن الشاشة."); }
}

function stopWatchNow(why) {
  const N = window.Native;
  try { if (N && N.stopWatch) N.stopWatch(); } catch (e) {}
  if (watching) { watching = false; paintWatchBtn(); }
}

window.onWatchStart = () => {
  watching = true; watchLastSent = 0; watchLastSig = ""; watchSent = 0;
  vmFace("👀");
  vmSay("بتابع الشاشة. هقولك لو فيه حاجة تخصك، ودوس «وقّف المشاهدة» لما تخلص.");
  paintWatchBtn();
};

window.onWatchEnd = (reason) => {
  const was = watching;
  watching = false;
  paintWatchBtn();
  if (was || /denied|fail|no-consent|frame/.test(String(reason || ""))) { vmFace("🎙️"); vmSay(watchReason(reason)); }
};

async function frameSig(b64) {
  const img = new Image();
  img.src = "data:image/jpeg;base64," + b64;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = 24; c.height = 40;
  const x = c.getContext("2d");
  x.drawImage(img, 0, 0, 24, 40);
  const d = x.getImageData(0, 0, 24, 40).data;
  let sig = "";
  for (let i = 0; i < d.length; i += 4) sig += String.fromCharCode(65 + ((d[i] + d[i + 1] + d[i + 2]) / 3 >> 4));
  return sig;
}

window.onWatchFrame = async (b64) => {
  if (!watching || !b64) return;
  try {
    const sig = await frameSig(b64);
    const changed = sig !== watchLastSig;
    if (!changed) return;
    if (Date.now() - watchLastSent < 30000) return;
    watchLastSig = sig;
    watchLastSent = Date.now();
    watchSent++;
    const res = await vmAsk({
      client: "app",
      messages: vmHistory().concat([{ role: "user", text: "دي شاشة الموبايل دلوقتي وأنا بتابعها. لو فيه حاجة تستاهل تنبهني قولها في جملة قصيرة، ولو مفيش قول «تمام»." }]),
      image: b64, imageMime: "image/jpeg"
    });
    if (res.err || !res.text) return;
    const said = String(res.text).trim();
    if (!said || /^تمام/.test(said)) return;
    const uid = nid();
    try { await setDoc(doc(S.db, ...msgPath(), "messages", uid), { id: uid, role: "ai", ts: now(), text: said, voice: true, watch: true, threadId: null }); } catch (e) {}
    const el = $("vmLast");
    if (el) el.textContent = said;
    const seen = document.visibilityState === "visible";
    if (seen) { vmFace("🗣️"); vmSay(said); speakArabic(said, () => { if (watching) { vmFace("👀"); vmSay("بتابع الشاشة…"); } }); }
    else {
      try { if (window.Native && window.Native.notify) window.Native.notify("Aybo", said, "watch"); } catch (e) {}
    }
  } catch (e) {}
};


/* ---------- the floating button over other apps ---------- */
let overlayOn = false;

function paintOverlayBtn() {
  const b = $("vmFloat");
  if (!b) return;
  b.innerHTML = overlayOn ? "<span>🔘</span><span>اقفل شريط التحكم</span>" : "<span>🔘</span><span>شريط التحكم</span>";
}

function overlayExplain() {
  sheetPage("شريط التحكم",
    '<div class="vmwrap">' +
      '<div class="vmface">🔘</div>' +
      '<div class="vmstate">شريط صغير بيفضل فوق أي تطبيق: 🎙️ يتكلم معاك، 👁️ يشوف الشاشة، ⏹️ يوقف كل حاجة، ✕ يقفل. اسحبه من المقبض ⠿ لأي حتة، ودوس على المقبض يبقى نقطة صغيرة.</div>' +
      '<div class="vmnote">محتاج إذن واحد من أندرويد: «الظهور فوق التطبيقات». من غيره الشريط مش هيظهر، والتطبيق هيفتح بنفسه ويسمعك على طول بدله.</div>' +
      '<button class="vmsee" id="vmGrant"><span>✅</span><span>افتح الإذن</span></button>' +
    '</div>');
  const g = $("vmGrant");
  if (g) g.onclick = () => { try { window.Native.askOverlay(); } catch (e) { toast("مش قادر أطلب الإذن"); } };
}

function overlayToggle() {
  const N = window.Native;
  if (!N || !N.startOverlay) { vmSay("شريط التحكم بيشتغل من جوه تطبيق الأندرويد بس."); return; }
  try {
    if (overlayOn) { N.stopOverlay(); return; }
    if (N.canOverlay && N.canOverlay()) { N.startOverlay(); return; }
    overlayExplain();
  } catch (e) { vmSay("شريط التحكم مش شغال على الجهاز ده."); }
}

window.onOverlay = (state, why) => {
  const st = String(state || "");
  if (st === "on") { overlayOn = true; vmSay("شريط التحكم شغال: 🎙️ كلام، 👁️ شاشة، ⏹️ وقف، ✕ قفل. اسحبه من ⠿ لأي حتة."); }
  else if (st === "off") { overlayOn = false; vmSay("اتقفل شريط التحكم."); }
  else if (st === "need") { vmSay("محتاج إذن «الظهور فوق التطبيقات» مرة واحدة."); overlayExplain(); }
  else if (st === "denied") { overlayOn = false; vmSay("من غير الإذن الشريط مش هيظهر. التطبيق هيفتح عادي ويسمعك بدله."); }
  else if (st === "fail") { overlayOn = false; vmSay("شريط التحكم مش شغال. السبب: " + String(why || "")); }
  paintOverlayBtn();
};

function seeScreen() {
  if (watching) { stopWatchNow("user"); return; }
  startWatchNow();
}


/* ---------- the floating bar's stop button ----------
   Everything that can be running at once: a recording, a spoken answer, and the screen watch
   (which the phone stops through its own call). Nothing here sends a half-made recording. */
window.vmStopAll = function () {
  try {
    vmAbort = true;
    if (vmNative) {
      vmNative = false;
      try { if (window.Native && window.Native.stopMic) window.Native.stopMic(); } catch (e) {}
    } else if (vmRec && vmRec.state === "recording") {
      try { vmRec.stop(); } catch (e) {}
    }
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {}
    vmFace("🎙️");
    vmSay("وقفت. دوس على 🎙️ لما تحب تكمّل.");
  } catch (e) {}
};

window.onSeeScreen = function () { try { seeScreen(); } catch (e) {} };

window.onSeeScreenStart = function () { try { if (!watching) startWatchNow(); } catch (e) {} };


/* ---------- a reply he can hear ----------
   Only when he asks for one: a normal answer stays text. The audio is made by the phone's own
   speech engine and kept inside the app, so it costs nothing and needs no server. */
function wantsSpokenReply(t) {
  return /(فويس|فويز|صوت|بصوت|سمعني|قولها\s*لي|voice\s*(note|reply)|audio|speak)/i.test(String(t || ""));
}

function maybeSpeakReply(text, msgId, askedText) {
  try {
    if (!text || !msgId) return;
    if (!wantsSpokenReply(askedText)) return;
    const N = window.Native;
    if (!N || !N.speakNote) { toast("الصوت مش متاح في النسخة دي — الرد مكتوب تحت"); return; }
    lastAiId = msgId;
    N.speakNote(String(text).slice(0, 1500));
  } catch (e) {}
}

window.onTtsAudio = async (b64, why) => {
  try {
    if (!b64) {
      if (why) toast("صوت الجهاز مش متاح: " + why + " — الرد مكتوب تحت");
      return;
    }
    const id = lastAiId;
    if (!id) return;
    const m = S.msgs.find((x) => x.id === id);
    if (!m) return;
    const bin = atob(b64);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    const blob = new Blob([arr], { type: "audio/wav" });
    m.media = { kind: "audio", name: "reply.wav", mime: "audio/wav", size: blob.size };
    try { await idb.put(id, blob); } catch (e) {}
    render();
    try { await setDoc(doc(S.db, ...msgPath(), "messages", id), m); } catch (e) {}
  } catch (e) {}
};
/* ---------- links inside a reply ----------
   Tapping a chip opens the page in the phone's browser (inside the app when it can), never in the
   chat view itself. The copy mark copies the real address, which is the only place it is visible. */
document.addEventListener("click", (e) => {
  const t = e.target && e.target.closest ? e.target : null;
  if (!t) return;
  const cp = t.closest(".lcopy");
  if (cp) {
    e.preventDefault();
    e.stopPropagation();
    const u = cp.dataset.copy || "";
    navigator.clipboard.writeText(u).then(() => toast("اتنسخ اللينك")).catch(() => toast("مش قادر أنسخ هنا"));
    return;
  }
  const op = t.closest(".lopen");
  if (op) {
    e.preventDefault();
    e.stopPropagation();
    const u = op.dataset.href || op.getAttribute("href") || "";
    if (!u) return;
    const N = window.Native;
    try {
      if (N && N.openInBrowser) { N.openInBrowser(u); return; }
    } catch (x) {}
    window.open(u, "_blank", "noopener");
  }
}, true);

/* ---------- language: عربي / English ----------
   The choice lives in the person's own settings, so it survives every launch and follows him to
   any device he signs in on. Arabic is the default. English flips the layout to LTR and swaps the
   visible words for their English ones; anything not in the dictionary stays as it was, so nothing
   ever comes out half-translated or broken. */

const EN = {
  "الإعدادات": "Settings",
  "التطبيق": "App",
  "النسخة": "Version",
  "اتأكد من التحديث": "Check for updates",
  "الملفات": "Files",
  "تحسين Aybo للجميع": "Help improve Aybo for everyone",
  "لو مقفول، بياناتك مش بتتستخدم في التدريب.": "When it is off, your data is not used for training.",
  "اللي عنده رقمك في جهات اتصاله.": "people who have your number in their contacts.",
  "الكل": "Everyone",
  "مين يقدر يلاقيك برقمك": "Who can find you by your number",
  "امسح بيانات الموصلات": "Delete connector data",
  "امسح بيانات الموقع": "Delete site data",
  "امسح الحساب": "Delete account",
  "التسجيل مش شغال على الجهاز ده.": "Sign-up does not work on this device.",
  "مفيش حساب محفوظ": "No saved account",
  "ساعدني أذاكر": "Help me study",
  "اكتبلي إيميل بخصوص": "Write me an email about",
  "لخّص لي اللينك ده:": "Summarise this link:",
  "اشرحلي ببساطة:": "Explain it simply:",
  "ابعت لفلان: ...": "Send to someone: ...",
  "ابحث في الملفات": "Search the files",
  "ابحث في أسماء المواضيع": "Search topic names",
  "مكاني دلوقتي:": "Where I am now:",
  "الشات مربوط بالرقم:": "The chat is linked to the number:",
  "الشبكة الموثوقة": "Trusted Network",
  "تسجيل الخروج": "Sign out",
  "تيليجرام": "Telegram",
  "مش مربوط": "Not linked",
  "حسابك": "Your account",
  "الخصوصية": "Privacy",
  "الموصلات": "Connectors",
  "الخزنة": "Vault",
  "الإشعارات": "Notifications",
  "المظهر": "Appearance",
  "حسب النظام": "Follow system",
  "فاتح": "Light",
  "غامق": "Dark",
  "اللغة": "Language",
  "عربي": "Arabic",
  "وضع الكلام": "Voice mode",
  "شوف الشاشة": "Look at my screen",
  "وقّف المشاهدة": "Stop watching",
  "شريط التحكم": "Control bar",
  "اقفل شريط التحكم": "Close control bar",
  "شريط صغير بيفضل فوق أي تطبيق: 🎙️ يتكلم معاك، 👁️ يشوف الشاشة، ⏹️ يوقف كل حاجة، ✕ يقفل. اسحبه من المقبض ⠿ لأي حتة، ودوس على المقبض يبقى نقطة صغيرة.": "A small bar that stays over any app: 🎙️ talks to you, 👁️ looks at the screen, ⏹️ stops everything, ✕ closes it. Drag it by the ⠿ grip, and tap the grip to shrink it to a dot.",
  "محتاج إذن واحد من أندرويد: «الظهور فوق التطبيقات». من غيره الشريط مش هيظهر، والتطبيق هيفتح بنفسه ويسمعك على طول بدله.": "One Android permission is needed: display over other apps. Without it the bar will not appear, and the app opens by itself and listens instead.",
  "شريط التحكم شغال: 🎙️ كلام، 👁️ شاشة، ⏹️ وقف، ✕ قفل. اسحبه من ⠿ لأي حتة.": "The control bar is on: 🎙️ talk, 👁️ screen, ⏹️ stop, ✕ close. Drag it by ⠿ anywhere.",
  "اتقفل شريط التحكم.": "Control bar closed.",
  "من غير الإذن الشريط مش هيظهر. التطبيق هيفتح عادي ويسمعك بدله.": "Without the permission the bar will not show. The app opens and listens instead.",
  "شريط التحكم مش شغال. السبب: ": "The control bar is not working. Reason: ",
  "شريط التحكم بيشتغل من جوه تطبيق الأندرويد بس.": "The control bar works inside the Android app only.",
  "شريط التحكم مش شغال على الجهاز ده.": "The control bar does not work on this device.",
  "وقفت. دوس على 🎙️ لما تحب تكمّل.": "Stopped. Tap 🎙️ when you want to carry on.",
  "دوس على الزرار واتكلم، وأنا هرد عليك بصوت. أو خليني أشوف الشاشة وأتكلم فيها معاك.":
    "Tap the button and talk, and I will answer out loud. Or let me look at your screen and talk about it.",
  "الصوت بيتسجل من المايك، والرد بيتقري عليك بصوت الموبايل. الشاشة أندرويد بيسألك عليها مرة واحدة في الجلسة، وبعدها بيتابع من غير ما يسأل تاني. مفيش تسجيل أو صورة بتتحفظ على السيرفر.":
    "Your voice is recorded from the mic and the answer is read out by the phone. Android asks about the screen once per session, then it keeps watching without asking again. Nothing is kept on the server.",
  "رسالة": "Message",
  "إرفاق": "Attach",
  "كاميرا": "Camera",
  "صور": "Photos",
  "ملفات": "Files",
  "تسجيل صوتي": "Voice note",
  "المواضيع": "Topics",
  "بحث": "Search",
  "إغلاق": "Close",
  "حفظ": "Save",
  "إلغاء": "Cancel",
  "تمام": "OK",
  "آخر مرة وقف": "Last crash",
  "الحصة النهاردة": "Today's allowance",
  "بنجيبها…": "Loading…",
  "من غير حد في الساعة": "No hourly limit",
  "من غير حد": "No limit",
  "من غير حد ساعة ولا يوم": "No hourly or daily limit",
  // connectors
  "الموصلات": "Connectors",
  "متصل": "Connected",
  "ابحث: جوجل، جيت هاب، تيليجرام…": "Search: Google, GitHub, Telegram…",
  "مربط بالإيميل:": "Linked to the email:",
  "تقدر تفصل جوجل وتفضل داخل بالإيميل.": "You can unlink Google and stay signed in with the email.",
  "افصل جوجل": "Unlink Google",
  "اتفصل جوجل": "Google unlinked",
  "اتربط بجوجل": "Google linked",
  "الشات مربوط بالرقم:": "The chat is linked to the number:",
  "إعادة الربط": "Link again",
  "افصل تيليجرام": "Unlink Telegram",
  "جهات الاتصال بتتقرا من الموبايل جوه نسخة الأندرويد بس.": "Contacts are read from the phone inside the Android app only.",
  "تقويم الموبايل بيتقرا جوه نسخة الأندرويد بس.": "The phone calendar is read inside the Android app only.",
  "مربط بحساب:": "Linked to the account:",
  "شوف ريبوهاتك": "See your repositories",
  "افصل جيت هاب": "Unlink GitHub",
  "الموصل ده مش في التطبيق.": "That connector is not in the app.",
  "اربط": "Link",
  "موصلات": "Connectors",
  "موصلات تانية": "Other connectors",
  "مقترح": "Suggested",
  "الموصل ده لسه مش متاح في التطبيق. لما يبقى فيه ربط حقيقي هيظهر هنا، ومش هدّعي إنه شغال قبل كده.": "This connector is not available in the app yet. When there is a real link it will appear here, and I will not pretend it works before that.",
  "جيت هاب مش محتاج تطبيق مسجل: اعمل توكن شخصي وحدده هنا، وبكده التطبيق يقدر يقرا ريبوهاتك ويساعدك فيها.": "GitHub needs no registered app: make a personal token and paste it here, and the app can read your repositories and help with them.",
  // vault and files
  "الخزنة": "Vault",
  "حساب جديد": "New login",
  "الموقع": "Site",
  "اسم المستخدم": "Username",
  "كلمة السر": "Password",
  "احفظ مشفّر": "Save encrypted",
  "اتحفظ مشفّر": "Saved encrypted",
  "لازم الموقع وكلمة السر": "The site and the password are required",
  "مفيش حسابات محفوظة": "No saved logins",
  "مفيش حسابات محفوظة.": "No saved logins yet.",
  "الخزنة مقفولة": "Vault locked",
  "الخزنة جاهزة": "Vault ready",
  "الخزنة اتقفلت لوحدها": "The vault locked itself",
  "اختار PIN للخزنة. المفتاح بيتولد من الـPIN على الجهاز، والباقي في السيرفر مشفّر. لو نسيت الـPIN مفيش استرجاع.": "Choose a PIN for the vault. The key is made from the PIN on this phone, and what is stored is encrypted. If you forget the PIN there is no recovery.",
  "اكتب الـPIN عشان تفتح الخزنة.": "Type the PIN to open the vault.",
  "PIN (٤ أرقام على الأقل)": "PIN (4 digits or more)",
  "تأكيد الـPIN": "Confirm the PIN",
  "الـPIN قصير": "The PIN is too short",
  "الـPIN مش متطابق": "The PINs do not match",
  "الـPIN غلط": "Wrong PIN",
  "إنشاء الخزنة": "Create the vault",
  "افتح وسجّل": "Open and sign in",
  "ضيف حساب": "Add a login",
  "اقفل الخزنة": "Lock the vault",
  "انسخ اسم المستخدم": "Copy the username",
  "انسخ كلمة السر": "Copy the password",
  "الملفات": "Files",
  "مفيش ملفات لسه.": "No files yet.",
  "الأحدث": "Newest",
  "بحث في الملفات": "Search files",
  "الملف على الجهاز اللي اتبعت منه بس": "The file stays only on the device it was sent from",
  "في الساعة": "Per hour",
  "المتصفح": "Browser",
  "إنت على الموقع، مش جوه التطبيق": "You are on the website, not inside the app",
  "اتصال بين حسابك وحساب تاني بموافقة الطرفين": "A link between your account and someone else's, agreed by both sides",
  // sign-in gate and the Telegram link, the first thing a new person sees
  "اكتب إيميل صح": "Type a valid email",
  "بيبعت…": "Sending…",
  "بعتنا لينك على": "We sent a link to",
  ". افتحه من نفس الجهاز وهتدخل على طول. لو مش لاقيه، بص في الـ Spam.": ". Open it on this same device and you are in. If you cannot find it, check Spam.",
  "لينك الرجوع مش مسموح في المشروع. لازم يتضاف في Authorized domains.": "The return link is not allowed in the project yet. It has to be added under Authorized domains.",
  "اكتب الإيميل اللي بعتنا عليه اللينك": "Type the email we sent the link to",
  "دخلت. أهلاً بيك.": "You are in. Welcome.",
  "مش قادر أوصل للسيرفر": "I cannot reach the server",
  "مش قادر": "I cannot right now",
  "مش قادر أجيب الحالة": "I cannot read the status",
  "مربوط": "Linked",
  "الشات مربوط بالحساب": "The chat is linked to your account",
  "اللي تكتبه للبوت هيبان هنا، وردودك هنا تروح هناك": "What you write to the bot shows up here, and what you write here goes there",
  "افصل الربط": "Unlink",
  "اربط تيليجرام بالحساب": "Link Telegram to your account",
  "بيفتح البوت مرة واحدة وترجع": "It opens the bot once, then you come back",
  "ده مش تسجيل دخول": "This is not a sign-in",
  "حسابك موجود بالفعل، ده بس بيربط الشات بيه": "Your account already exists; this only links the chat to it",
  "افتح البوت": "Open the bot",
  "دوس Start في تيليجرام": "Tap Start in Telegram",
  "مستني الربط…": "Waiting for the link…",
  "رجوع": "Back",
  "اتربط": "Linked",
  "اتفصل": "Unlinked",
  "إيميلك": "Your email",
  "ابعتلي لينك دخول": "Send me a sign-in link",
  "اللينك بيفتح حسابك على طول لو أول مرة. مفيش باسورد ومفيش SMS.": "The link opens your account straight away the first time. No password and no SMS.",
  "بعد ما يوصلك اللينك": "Once the link arrives",
  "انسخ اللينك من الإيميل والصقه هنا": "Copy the link from the email and paste it here",
  "دخول باللينك": "Sign in with the link",
  "افتح الإيميل، دوس مطولة على اللينك وانسخه، وبعدين الصقه هنا. كده الدخول بيتم جوه التطبيق نفسه.": "Open the email, press and hold the link to copy it, then paste it here. That way the sign-in happens inside the app itself.",
  "أو الدخول بجوجل": "Or sign in with Google",
  "الصق اللينك اللي وصلك في الإيميل": "Paste the link you got in the email",
  "اكتب إيميلك فوق الأول، عشان أعرف اللينك بتاع مين.": "Type your email above first, so I know whose link it is.",
  "بيدخل…": "Signing in…",
  "اللينك ده مش لينك دخول صالح. اتأكد إنك نسخته كامل.": "That is not a valid sign-in link. Make sure you copied all of it.",
  "اللينك ده انتهى أو اتستخدم. اطلب لينك جديد.": "That link expired or was already used. Ask for a new one.",
  "بعتنالك كود على": "We sent a code to",
  ". اكتب الـ6 أرقام هنا. لو مش لاقيه، بص في الـ Spam — أول رسالة من مرسل جديد بتروح هناك.": ". Type the 6 digits here. If you cannot find it, check Spam: the first message from a new sender usually lands there.",
  "الكود 6 أرقام": "The code is 6 digits",
  // the message states and the small answers people see most
  "اتنسخ": "Copied",
  "اتنسخت": "Copied",
  "مش قادر أنسخ": "I cannot copy",
  "بيتبعت…": "Sending…",
  "وصلت": "Delivered",
  "اتقرت": "Read",
  "مش واصلة": "Not delivered",
  "ابعت تاني": "Send again",
  "مفيش نت — الرسالة محفوظة وهتتبعت لوحدها": "No connection: the message is saved and will send by itself",
  // one message and its menu
  "رسالتك": "Your message",
  "رد المساعد": "Aybo's reply",
  "مرفق": "Attachment",
  "انسخ النص": "Copy the text",
  "رد في ثريد": "Reply in a thread",
  "امسح الرسالة": "Delete the message",
  "الرسالة": "Message",
  "اتمسحت": "Deleted",
  "مش قادر أنسخ هنا": "I cannot copy here",
  // topics
  "المواضيع": "Topics",
  "لسه مفيش مواضيع بأسماء. أي ثريد بيفتح من رسالة، وبعد كام رد بسميه وأحط له أيقونة.": "No named topics yet. A thread starts from a message, and after a few replies I name it and give it an icon.",
  "افتح الموضوع": "Open topic",
  "غيّر الاسم": "Rename",
  "امسح الموضوع": "Delete topic",
  "الموضوع": "Topic",
  "رسالة في الموضوع ده.": "messages in this topic.",
  "اسم الموضوع": "Topic name",
  "احفظ الاسم": "Save the name",
  "اكتب اسم": "Type a name",
  "اتغيّر الاسم": "Renamed",
  "امسح": "Delete",
  "اتمسح الموضوع": "Topic deleted",
  "رسالة مش قادر أمسحها": "messages could not be deleted",
  "هيتمسح الموضوع و": "The topic will be deleted together with",
  "رسالة معاه. مش هينفع نرجّعهم.": "messages. This cannot be undone.",
  "اشرحلي حاجة صعبة": "Explain something hard to me",
  "اشرحلي ببساطة:": "Explain simply:",
  "لخّص لي لينك": "Summarise a link for me",
  "لخّص لي اللينك ده:": "Summarise this link for me:",
  "ساعدني أذاكر": "Help me study",
  "اكتبلي إيميل": "Write me an email",
  "اكتبلي إيميل بخصوص": "Write me an email about",
  "أهلاً، أنا Aybo": "Hi, I'm Aybo",
  "مساعد واحد لكل حاجة: اسأل، ابعت صورة أو ملف أو فويس، وكل حاجة بتتسجل هنا في شات واحد.": "One assistant for everything: ask, send a photo, a file or a voice note, and it all stays here in one chat.",
  // files, privacy, account
  "صورة": "Photo",
  "ملف": "File",
  "مفيش ملفات لسه.": "No files yet.",
  "الملف على الجهاز اللي اتبعت منه بس": "The file stays only on the device it was sent from",
  "حذف الحساب": "Delete account",
  "ده بيمسح كل رسايلك وثريداتك من الحساب نهائيًا.": "This permanently deletes all your messages and threads from the account.",
  "امسح كل حاجة": "Delete everything",
  "اتمسح": "Deleted",
  "اتمسحت البيانات الخارجية": "Connector data deleted",
  "اتمسحت بيانات الموقع": "Site data deleted",
  "مفتاح تدريب الموديل": "Model training key",
  "لو مقفول، محادثاتك مش بتستخدم في التدريب": "When off, your chats are not used for training",
  "مين يقدر يلاقيك برقمك": "Who can find you by your number",
  "مقفول": "Off",
  "أي حد عنده رقمك": "Anyone who has your number",
  "حذف البيانات الخارجية": "Delete connector data",
  "بيانات الموصلات المحفوظة على الجهاز": "Connector data saved on this device",
  "حذف بيانات الموقع": "Delete site data",
  "الكاش والمسودات والإعدادات على الجهاز ده": "Cache, drafts and settings on this device",
  "بيمسح الشات والثريدات نهائيًا": "Deletes the chat and threads for good",
  "تسجيل الخروج بيقفل الشات على الجهاز ده. حسابك وشاتنا بيفضلوا زي ما هما، وترجع تدخل تاني.": "Signing out closes the chat on this device. Your account and our chat stay as they are, and you can sign back in.",
  "خرجت. تقدر تدخل تاني": "Signed out. You can sign in again",
  "اتحفظ": "Saved",
  "مش متسجل": "Not set",
  "من غير اسم": "No name",
  "داخل بحساب جوجل": "Signed in with Google",
  "من غير حساب": "No account",
  "طرق التواصل بتتعدل من حسابك.": "Contact details are edited from your account.",
  "الاختيار على الموبايل ده بس.": "This choice is for this phone only.",
  "أي إيموجي": "Any emoji",
  "اتنسخ بدل المشاركة": "Copied instead of shared",
  "انت في ثريد الرسالة. اقفل الـ✕ ترجع للشات.": "You are inside the message's thread. Close it with ✕ to go back to the chat.",
  "الملفات": "Files",
  "الإشعارات مقفولة.": "Notifications are off.",
  "شغّل الإشعارات": "Turn on notifications",
  "إخفاء": "Hide",
  "خيارات الرسالة": "Message options",
  "حسابك والإعدادات": "Your account and settings",
  "ابعت تاني": "Send again",
  "تعديل": "Edit",
  "انسخ المسودة": "Copy draft",
  "استخدمها كمسودة": "Use as draft",
  "اتقرت": "Read",
  "وصلت": "Delivered",
  "بيتبعت…": "Sending…",
  "مفيش ملفات لسه.": "No files yet.",
  "مفيش حسابات محفوظة.": "No saved accounts.",
  "مفيش رسايل": "No messages",
  "دخول": "Sign in",
  "ابعتلي كود": "Send me a code",
  "اسمك": "Your name",
  "إيميلك": "Your email",
  "الكود": "Code",
  "كلمة السر": "Password",
  "الموقع": "Website",
  "اسم المستخدم": "Username",
  "تأكيد الـPIN": "Confirm PIN",
  "الكلمة أو الجملة": "Word or sentence",
  "ابحث في الموصلات": "Search connectors",
  "الاسم": "Name",
  "دي في نسخة الأندرويد بس": "This is in the Android app only",
  "مش قادر أرد دلوقتي. جرّب تاني.": "I cannot answer right now. Try again.",
  "مش قادر أوصل للمساعد": "I cannot reach the assistant",
  "خطأ": "Error",
  "لسه ما اتفحصش": "Not checked yet",
  "اضغط للتحديث": "Tap to refresh",
  "الفيديو لوحده وفي رسالة واحدة، لحد": "The video goes on its own, in one message, up to",
  "مش شغال": "Not working",
  "صوت الجهاز مش متاح:": "The phone voice is not available:",
  "وضع الكلام مش شغال على الجهاز ده": "Voice mode does not work on this device",
  "معلومات الحساب": "Account details",
  "البيانات والخصوصية": "Data and privacy",
  "طرق التواصل": "Contact methods",
  "من غير حساب في نسخة الأندرويد": "Without an account, in the Android app",
  "من الموصلات": "From connectors",
  "فويس نوت": "Voice note",
  "فيديو": "Video",
  "ابدأ الكلام": "Start talking",
  "افصل": "Disconnect",
  "اربط": "Link",
  "جهات الاتصال": "Contacts",
  "حدث": "Refresh",
  "سلام": "Hello",
  "شارك": "Share",
  "المحفوظات": "Saved",
  "احفظ الرسالة": "Save the message",
  "شيلها من المحفوظات": "Remove from saved",
  "انسخ اللينك": "Copy the link",
  "بحث في الرسايل": "Search messages",
  "اكتب اللي بتدور عليه": "Type what you are looking for",
  "امبارح": "Yesterday",
  "قديمة": "old",
  "أنشئ خزنة": "Create vault",
  "PIN بين ٦ و٨ أرقام. المفتاح بيتولد على الجهاز.": "A PIN between 6 and 8 digits. The key is generated on the device.",
  "لو نسيت الـPIN مفيش استرجاع، والباسوردات مش بتخرج من الجهاز غير مشفّرة.": "If you forget the PIN there is no recovery, and passwords never leave the device unencrypted.",
  "الرقم": "Number",
  "الإيميل": "Email",
  "مفعّل": "On",
  "الاسم": "Name",
  "البريد": "Email",
  "مقفول": "Off",
  "مسح": "Delete",
  "رجوع": "Back",
  "إشعارات والتطبيق مقفول": "Notifications with the app closed",
  "بيسأل السيرفر كل ربع ساعة تقريبًا": "asks the server about every 15 minutes",
  "سجّل دخول تاني عشان تشتغل": "sign in again to turn it on",
  "شغالة": "On",
  "مقفولة": "Off",
};

function lang() {
  const l = (settings().lang || "ar");
  return l === "en" ? "en" : "ar";
}

function tr(s) {
  if (lang() !== "en") return s;
  const k = String(s || "").trim();
  return EN[k] || s;
}

/* Openers that carry a name, a number or a file size after them: the words are translated and
   whatever follows stays exactly as the app wrote it. */
const PREFIX = [
  ["الرقم: ", "Number: "],
  ["فيه نسخة جديدة (", "A new version is out ("],
  ["الرسالة أكبر من ", "The message is bigger than "],
  ["الملف أكبر من ", "The file is bigger than "],
  ["مفيش جهة اتصال اسمها «", "No contact named \u00ab"],
  ["مفيش رسالة فيها «", "No message with \u00ab"],
  ["بعتنا لينك على ", "We sent a link to "],
  ["هيتمسح الموضوع و", "The topic and "],
  ["الفويس جاهز — دوس إرسال", "The voice note is ready - tap send"],
  ["جبت ", "Found "],
  ["قريت ", "Read "],
  ["بدور في ", "Searching in "],
  ["فتحت ", "Opened "],
  ["بنك بنوك حسابات bank", "bank banks accounts"],
  ["تقويم كالندر calendar", "calendar calendars"],
  ["جوجل قوقل google", "google"],
  ["تيليجرام تلجرام تليجرام telegram", "telegram"],
  ["جيت هاب github", "github"],
  ["سلاك سلاك slack", "slack"],
  ["نوشن نوتيون notion", "notion"],
  ["لينير linear", "linear"],
  ["شوب باي shoppay shop pay", "shop pay"],
  ["ون باسورد 1password", "1password"],
  ["جرانولا granola", "granola"],
  ["اوتلوك أوتلوك outlook", "outlook"],
  ["لينك link", "link"],
  ["جهات الاتصال contacts", "contacts"],
];

// Swap the visible words in place. Only exact matches from the dictionary are touched, so a
// sentence we have not translated stays readable instead of turning into blanks.
function trNode(root) {
  if (lang() !== "en" || !root) return;
  try {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    const hits = [];
    let n;
    while ((n = walker.nextNode())) {
      const v = n.nodeValue;
      if (!v) continue;
      const k = v.trim();
      if (EN[k]) { hits.push([n, v.replace(k, EN[k])]); continue; }
      const pf = PREFIX.find(([a]) => k.startsWith(a));
      if (pf) hits.push([n, v.replace(pf[0], pf[1])]);
    }
    for (const [node, val] of hits) node.nodeValue = val;
    for (const el of root.querySelectorAll("[placeholder],[aria-label],[title]")) {
      for (const a of ["placeholder", "aria-label", "title"]) {
        const v = el.getAttribute(a);
        if (v && EN[v.trim()]) el.setAttribute(a, EN[v.trim()]);
      }
    }
  } catch (e) {}
}

function applyLang() {
  try {
    const l = lang();
    document.documentElement.lang = l;
    document.documentElement.dir = l === "ar" ? "rtl" : "ltr";
    const inp = document.getElementById("inp");
    if (inp) inp.placeholder = l === "en" ? "Message" : "رسالة";
    trNode(document.body);
  } catch (e) {}
}

// One text node on its own: used while a line is still being written, so the swap costs nothing.
function trText(n) {
  if (lang() !== "en" || !n) return;
  try {
    const v = n.nodeValue;
    if (!v) return;
    const k = v.trim();
    if (EN[k]) { n.nodeValue = v.replace(k, EN[k]); return; }
    const pf = PREFIX.find(([a]) => k.startsWith(a));
    if (pf) n.nodeValue = v.replace(pf[0], pf[1]);
  } catch (e) {}
}

/* Screens that draw themselves later - a banner, a status line, a list that arrives after the
   first paint - get the same swap, so English mode never leaves a piece of Arabic behind. */
try {
  const obs = new MutationObserver((list) => {
    if (lang() !== "en") return;
    for (const m of list) {
      for (const node of m.addedNodes) {
        if (node.nodeType === 1) trNode(node);
        else if (node.nodeType === 3 && node.parentNode) trNode(node.parentNode);
      }
      if (m.type === "characterData" && m.target) trText(m.target);
    }
  });
  obs.observe(document.body, { childList: true, subtree: true, characterData: true });
} catch (e) {}

async function setLang(l) {
  await saveMeta({ settings: { ...settings(), lang: l } });
  applyLang();
  render();
  openSettings();
}

/* the language row sits at the top of settings, where it is found first */
const _openSettingsLang = openSettings;
openSettings = function () {
  _openSettingsLang();
  try {
    const groups = $("sheet").querySelectorAll(".grp");
    const first = groups[0];
    if (!first) return;
    const g = document.createElement("div");
    g.className = "grp";
    const label = lang() === "en" ? "Language" : "اللغة";
    const value = lang() === "en" ? "English" : "عربي";
    g.innerHTML = '<div class="card">' + row2({ icon: setIcon("account"), label: label, value: value, chev: true, id: "langRow" }) + "</div>";
    first.parentNode.insertBefore(g, first);
    $("langRow").onclick = () => {
      sheetPage(lang() === "en" ? "Language" : "اللغة",
        '<div class="grp"><div class="card">' +
          row2({ icon: "", label: "عربي", right: lang() === "ar" ? '<span class="chev">✓</span>' : "", id: "lgAr" }) +
          row2({ icon: "", label: "English", right: lang() === "en" ? '<span class="chev">✓</span>' : "", id: "lgEn" }) +
        "</div></div>");
      $("lgAr").onclick = () => setLang("ar");
      $("lgEn").onclick = () => setLang("en");
    };
    trNode($("sheet"));
  } catch (e) {}
};

/* the voice answer speaks the language of the switch, not always Arabic */
const _arVoiceOld = arVoice;
arVoice = function () {
  try {
    const vs = speechSynthesis.getVoices() || [];
    if (lang() === "en") return vs.find((v) => /^en(-|_)?/i.test(v.lang || "")) || null;
    return _arVoiceOld();
  } catch (e) { return null; }
};

const _speakOld = speakArabic;
speakArabic = function (text, onDone) {
  try {
    if (!("speechSynthesis" in window)) { vmSay(lang() === "en" ? "This phone has no speaking voice. The answer is written below." : "الموبايل ده مش فيه صوت ناطق. الرد مكتوب تحت."); if (onDone) onDone(); return; }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(text || "").slice(0, 900));
    const v = arVoice();
    u.lang = (v && v.lang) || (lang() === "en" ? "en-US" : "ar-EG");
    if (v) u.voice = v;
    u.rate = 1.02;
    u.onend = () => { if (onDone) onDone(); };
    u.onerror = () => { if (onDone) onDone(); };
    speechSynthesis.speak(u);
  } catch (e) { if (onDone) onDone(); }
};

// part10 re-pointed the header button at its own openSettings before this file ran, so the
// settings entry has to be re-pointed once more, after the language row is part of it.
try { const av = document.getElementById("av"); if (av) av.onclick = openSettings; } catch (e) {}

window.__applyLang = applyLang;
try { applyLang(); } catch (e) {}
try { setTimeout(applyLang, 1200); setTimeout(applyLang, 4000); document.addEventListener("visibilitychange", () => applyLang()); } catch (e) {}


/* ---------- quota: what is left today, answered by the server ----------
   The ceiling belongs to the server, not to the app: this only shows it. The owner has no hourly
   cap at all, and a guest sees the hour and the day the server actually enforces. */
const QUOTA = { loaded: false, role: "", usedDay: 0, dayCap: 0, hourCap: 0, who: "" };
async function loadQuota() {
  try {
    if (!S.user) return QUOTA;
    const tok = await S.user.getIdToken().catch(() => "");
    if (!tok) return QUOTA;
    const r = await fetch("https://ayoub-ai-wa.vercel.app/api/appchat", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "whoami", token: tok }), signal: AbortSignal.timeout(12000)
    });
    const j = await r.json().catch(() => null);
    if (j && j.ok) { Object.assign(QUOTA, j); QUOTA.loaded = true; }
  } catch (e) {}
  return QUOTA;
}
function quotaText() {
  if (!QUOTA.loaded) return tr("بنجيبها…");
  if (QUOTA.unlimited) return tr("من غير حد");
  const cap = QUOTA.dayCap || 0;
  return Math.max(0, cap - (QUOTA.usedDay || 0)) + " / " + cap;
}
function quotaSub() {
  if (!QUOTA.loaded) return "";
  if (QUOTA.unlimited) return tr("من غير حد ساعة ولا يوم");
  return tr("في الساعة") + ": " + (QUOTA.hourCap || 0);
}
const _openSettingsQuota = openSettings;
openSettings = function () {
  _openSettingsQuota();
  const had = QUOTA.loaded;
  loadQuota().then(() => { if (!had && $("quotaRow")) openSettings(); });
};


/* Is the phone's own check armed? On Android the app keeps the sign-in and an alarm, so reminders
   can arrive with the app closed. This row reports the real state instead of a promise. */
const _openSettingsBg = openSettings;
openSettings = function () {
  _openSettingsBg();
  try {
    const nat = window.Native;
    if (!nat || !nat.bgPollReady) return;
    const on = !!nat.bgPollReady();
    const g = document.createElement("div");
    g.className = "grp";
    g.innerHTML = '<div class="card">' + row2({
      icon: setIcon("bell"),
      label: tr("إشعارات والتطبيق مقفول"),
      sub: on ? tr("بيسأل السيرفر كل ربع ساعة تقريبًا") : tr("سجّل دخول تاني عشان تشتغل"),
      value: on ? tr("شغالة") : tr("مقفولة")
    }) + "</div>";
    $("sheet").appendChild(g);
    trNode(g);
  } catch (e) {}
};

/* The settings button was bound to an earlier copy of openSettings, so wrapping the function is
   not enough: listen for the button itself and refresh the allowance once the server answers. */
document.addEventListener("click", (e) => {
  const t = e.target && e.target.closest ? e.target.closest("button.brand, [data-s='account']") : null;
  if (!t) return;
  const had = QUOTA.loaded;
  loadQuota().then(() => { if (!had && $("quotaRow")) openSettings(); });
}, true);
if (S.user) loadQuota();

/* ---------- what the assistant said while the app was closed ----------
   Nothing depends on push being switched on: when the app opens it asks the server for anything
   that came due and was never shown, and puts it in the chat as the assistant's own words. */
async function catchUpNotes() {
  try {
    if (!S.user) return;
    const tok = await S.user.getIdToken().catch(() => "");
    if (!tok) return;
    const r = await fetch("https://ayoub-ai-wa.vercel.app/api/appchat", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "note-due", token: tok }), signal: AbortSignal.timeout(12000)
    });
    const j = await r.json().catch(() => null);
    const items = (j && j.items) || [];
    if (!items.length) return;
    for (const it of items.slice(0, 5)) await aiSay("🔔 " + String(it.text || "").slice(0, 400));
    await fetch("https://ayoub-ai-wa.vercel.app/api/appchat", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "note-seen", token: tok, ids: items.map((x) => x.id) }), signal: AbortSignal.timeout(12000)
    }).catch(() => {});
  } catch (e) {}
}
setTimeout(catchUpNotes, 7000);


/* Every sheet gets the same treatment, whichever function drew it: the words it shows are swapped
   for English in place, so a screen nobody remembered to translate is not left half-Arabic. */
try {
  const _sheetPageL = sheetPage;
  sheetPage = function () {
    const r = _sheetPageL.apply(this, arguments);
    try { trNode($("sheet")); } catch (e) {}
    return r;
  };
} catch (e) {}
try {
  const _sheetL = sheet;
  sheet = function () {
    const r = _sheetL.apply(this, arguments);
    try { trNode($("sheet")); } catch (e) {}
    return r;
  };
} catch (e) {}
/* ---------- part28: رد على رسالة، حجم الخط، تصدير المحادثة، آخر الرسايل، اسمع الرد ----------
   Five things the chat was missing, all of them on the device: nothing here costs money, needs a
   new account or touches the server. */

/* ---------- 1) reply to one message ----------
   Tapping "رد على الرسالة" puts a short copy of that message above the composer. The copy travels
   with the new message, so the bubble shows what it answers and the assistant gets it as context
   even when the original is far back in the conversation. */

function qStrip(q) {
  const who = q.role === "user" ? (lang() === "en" ? "You" : "أنا") : (lang() === "en" ? "Aybo" : "المساعد");
  const tx = String(q.text || "").replace(/\s+/g, " ").slice(0, 140);
  return '<div class="qstrip" data-qjump="' + esc(q.id || "") + '"><b>' + esc(who) + "</b><span>" + esc(tx) + "</span></div>";
}

const _bubbleBodyQ = bubbleBody;
bubbleBody = function (m, thumbs) {
  let h = _bubbleBodyQ.apply(this, arguments);
  try { if (m && m.q && m.q.text) h = qStrip(m.q) + h; } catch (e) {}
  return h;
};

function setQuote(m) {
  if (!m) return;
  const plain = stripStrayTags(String(m.text || "").replace(/<draft>[\s\S]*?<\/draft>/i, (x) => x.replace(/<\/?draft>/gi, ""))).replace(/\s+/g, " ").trim();
  S.quote = { id: m.id, role: m.role === "user" ? "user" : "ai", text: plain.slice(0, 300) };
  paintQuoteBar();
  try { $("inp").focus(); } catch (e) {}
}

function paintQuoteBar() {
  let bar = document.getElementById("quoteBar");
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "quoteBar";
    bar.hidden = true;
    bar.innerHTML = '<span id="quoteWho">رد على</span><span class="qtx" id="quoteTxt"></span><button id="quoteX" aria-label="إلغاء">✕</button>';
    const prev = document.getElementById("prev");
    const host = (prev && prev.parentNode) || document.querySelector("footer").parentNode;
    host.insertBefore(bar, prev || document.querySelector("footer"));
    bar.querySelector("#quoteX").onclick = () => { S.quote = null; paintQuoteBar(); };
  }
  const q = S.quote;
  bar.hidden = !q;
  const who = bar.querySelector("#quoteWho");
  const tx = bar.querySelector("#quoteTxt");
  if (who) who.textContent = lang() === "en" ? "Replying to" : "رد على";
  if (tx) {
    tx.textContent = q
      ? ((q.role === "user" ? (lang() === "en" ? "you: " : "رسالتك: ") : (lang() === "en" ? "Aybo: " : "المساعد: ")) + String(q.text || "").slice(0, 90))
      : "";
  }
}

/* tapping the strip jumps back to the message it quotes */
document.addEventListener("click", (e) => {
  const t = e.target && e.target.closest ? e.target.closest("[data-qjump]") : null;
  if (!t) return;
  e.preventDefault();
  e.stopPropagation();
  const id = t.dataset.qjump || "";
  if (!id) return;
  const row = document.querySelector('.row[data-i="' + id + '"]');
  if (!row) { toast(lang() === "en" ? "That message is gone" : "الرسالة دي مش موجودة"); return; }
  row.scrollIntoView({ block: "center", behavior: "smooth" });
  row.classList.add("hit");
  setTimeout(() => row.classList.remove("hit"), 1600);
}, true);

/* ---------- 2) text size ----------
   Three steps, kept in the person's own settings so it follows him to any device he signs in on. */
const FS_STEPS = [
  { k: "s", px: 14.5, ar: "صغير", en: "Small" },
  { k: "m", px: 16.5, ar: "عادي", en: "Normal" },
  { k: "l", px: 19.5, ar: "كبير", en: "Large" }
];
function fsNow() {
  const k = (settings() || {}).fs || "m";
  return FS_STEPS.find((x) => x.k === k) || FS_STEPS[1];
}
function applyFs() {
  try { document.documentElement.style.setProperty("--bfs", fsNow().px + "px"); } catch (e) {}
}
async function setFs(k) {
  await saveMeta({ settings: { ...settings(), fs: k } });
  applyFs();
  render();
  openSettings();
}
function openFs() {
  sheetPage(lang() === "en" ? "Text size" : "حجم الخط", '<div class="grp"><div class="card">' +
    FS_STEPS.map((x) => row2({
      icon: "", label: (lang() === "en" ? x.en : x.ar),
      right: fsNow().k === x.k ? '<span class="chev">✓</span>' : "", id: "fs_" + x.k
    })).join("") + "</div></div>");
  for (const x of FS_STEPS) {
    const el = document.getElementById("fs_" + x.k);
    if (el) el.onclick = () => setFs(x.k);
  }
}

/* ---------- 3) export the conversation ----------
   A plain text file of the main conversation, so what he said here can leave the app: share it,
   download it, or copy all of it. */
function chatExportText() {
  const out = [];
  for (const m of S.msgs) {
    if (m.threadId && !S.thread) continue;
    const t = stripStrayTags(String(m.text || "").replace(/<draft>[\s\S]*?<\/draft>/gi, "")).trim();
    const media = m.media ? (m.media.kind === "image" ? "[صورة]" : "[ملف: " + (m.media.name || "") + "]") : "";
    const body = [t, media].filter(Boolean).join(" ");
    if (!body) continue;
    const ts = m.ts || now();
    out.push("[" + fmtD(ts) + " " + fmtT(ts) + "] " + (m.role === "user" ? "أنا" : "Aybo") + ": " + body);
  }
  const diag = diagAll();
  if (diag.length) {
    out.push("");
    out.push("=== سجل التشخيص (مايظهرش في المحادثة) ===");
    for (const r of diag) {
      const ts = r.ts || now();
      out.push("[" + fmtD(ts) + " " + fmtT(ts) + "] " + r.k + " · " + r.h + " — " + r.d);
    }
  }
  return out.join("\n");
}
async function exportShare() {
  const text = chatExportText();
  if (!text) { toast(lang() === "en" ? "Nothing to export yet" : "مفيش رسايل تتصدّر لسه"); return; }
  const name = "aybo-chat-" + new Date().toISOString().slice(0, 10) + ".txt";
  // Inside the app the phone's own share sheet is the honest route: a browser download from a
  // WebView lands nowhere, so the wrapper writes the file and opens the chooser itself.
  try {
    const N = window.Native;
    if (N && N.shareChat) {
      const r = N.shareChat(name, text);
      if (r === "ok") { toast(lang() === "en" ? "Sharing" : "اتفتحت المشاركة"); return; }
    }
  } catch (e) {}
  try {
    const f = new File([text], name, { type: "text/plain" });
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      await navigator.share({ files: [f], title: lang() === "en" ? "Aybo chat" : "محادثة Aybo" });
      toast(lang() === "en" ? "Shared" : "اتفتح المشاركة");
      return;
    }
  } catch (e) {
    if (e && e.name === "AbortError") return;
  }
  try {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast(lang() === "en" ? "File saved" : "اتنزّل الملف");
    return;
  } catch (e) {}
  try {
    await navigator.clipboard.writeText(text);
    toast(lang() === "en" ? "No share here — copied instead" : "مفيش مشاركة هنا — اتنسخت");
  } catch (e) { toast(lang() === "en" ? "Cannot export here" : "مش قادر أصدّر هنا"); }
}
function openExport() {
  const n = chatExportText().split("\n").filter(Boolean).length;
  sheetPage(lang() === "en" ? "Export chat" : "صدّر المحادثة",
    grp("", row2({ icon: "📄", label: lang() === "en" ? "Share as a text file" : "شارك كملف نصي", sub: n ? (n + (lang() === "en" ? " messages" : " رسالة")) : "", id: "exShare" }) +
      row2({ icon: "📋", label: lang() === "en" ? "Copy the whole chat" : "انسخ المحادثة كلها", id: "exCopy" })));
  $("exShare").onclick = () => { closeSheet(); exportShare(); };
  $("exCopy").onclick = async () => {
    const t = chatExportText();
    if (!t) { toast(lang() === "en" ? "Nothing to export yet" : "مفيش رسايل تتصدّر لسه"); return; }
    try { await navigator.clipboard.writeText(t); toast(lang() === "en" ? "Copied" : "اتنسخت المحادثة"); }
    catch (e) { toast(lang() === "en" ? "Cannot copy here" : "مش قادر أنسخ هنا"); }
    closeSheet();
  };
}

/* ---------- 4) reading up is not a fight ----------
   Before this, every redraw yanked the list to the bottom: scrolling back to read an answer while
   the assistant was still writing pulled him down again. Now the list only follows when he is
   already near the bottom, and a small ↓ button says how many messages are below. */
const JUMP = { seen: 0 };
function paintJump() {
  const list = $("list");
  if (!list) return;
  let b = document.getElementById("jumpBtn");
  if (!b) {
    b = document.createElement("button");
    b.id = "jumpBtn";
    b.hidden = true;
    b.setAttribute("aria-label", lang() === "en" ? "Latest messages" : "آخر الرسايل");
    b.onclick = () => {
      list.scrollTop = list.scrollHeight;
      JUMP.seen = S.msgs.length;
      b.hidden = true;
    };
    document.body.appendChild(b);
  }
  const gap = list.scrollHeight - list.scrollTop - list.clientHeight;
  if (gap <= 160) {
    JUMP.seen = S.msgs.length;
    b.hidden = true;
    return;
  }
  const missing = Math.max(0, S.msgs.length - (JUMP.seen || 0));
  b.textContent = missing > 0 ? "↓ " + missing : "↓";
  b.hidden = false;
}
try {
  setTimeout(() => {
    const list = $("list");
    if (list) list.addEventListener("scroll", () => { try { paintJump(); } catch (e) {} }, { passive: true });
  }, 1500);
} catch (e) {}

/* ---------- 5) hear an answer ----------
   The phone's own voice reads a reply out loud, with the same button stopping it. */
function speakReply(m) {
  const t = stripStrayTags(String(m.text || "").replace(/<draft>[\s\S]*?<\/draft>/gi, ""))
    .replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim();
  if (!t) return;
  try {
    if (window.speechSynthesis && speechSynthesis.speaking) {
      speechSynthesis.cancel();
      toast(lang() === "en" ? "Stopped" : "قفلت الصوت");
      return;
    }
  } catch (e) {}
  speakArabic(t.slice(0, 900), () => {});
}

/* ---------- the two new settings rows ---------- */
const _openSettings28 = openSettings;
openSettings = function () {
  _openSettings28();
  try {
    const g = document.createElement("div");
    g.className = "grp";
    g.innerHTML = '<div class="card">' +
      row2({ icon: "🔤", label: "حجم الخط", value: lang() === "en" ? fsNow().en : fsNow().ar, chev: true, id: "fsRow" }) +
      row2({ icon: "📤", label: "صدّر المحادثة", chev: true, id: "exRow" }) +
      "</div>";
    $("sheet").appendChild(g);
    trNode(g);
    $("fsRow").onclick = () => openFs();
    $("exRow").onclick = () => openExport();
  } catch (e) {}
};

/* ---------- style for the new pieces ---------- */
try {
  const st = document.createElement("style");
  st.textContent = [
    ".row .bub{font-size:var(--bfs,16.5px)!important}",
    ".qstrip{display:block;margin:0 0 7px;padding:5px 9px;border-inline-start:3px solid #a06a3e;background:#221a150a;border-radius:8px;font-size:calc(var(--bfs,16.5px) - 4px);color:#6b5f57;cursor:pointer;white-space:normal;line-height:1.45}",
    ".row.me .qstrip{background:#ffffff1f;color:#f3e7dd;border-inline-start-color:#f0d3bb}",
    "html.dark .qstrip,body.dark .qstrip{background:#ffffff12;color:#bdb2a3}",
    "#quoteBar{display:flex;gap:8px;align-items:center;padding:7px 12px;background:var(--card2);border-top:1px solid var(--line);font-size:13px}",
    "#quoteBar .qtx{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dim)}",
    "#quoteBar button{font-size:12.5px;padding:4px 10px;border-radius:999px;background:var(--card);border:1px solid var(--line)}",
    "#jumpBtn{position:fixed;inset-inline-end:14px;bottom:92px;width:38px;height:38px;border-radius:50%;background:var(--card);border:1px solid var(--line);box-shadow:0 2px 8px #221a1522;font-size:15px;z-index:45;display:flex;align-items:center;justify-content:center;color:var(--txt)}"
  ].join("");
  document.head.appendChild(st);
} catch (e) {}

Object.assign(EN, {
  "رد على الرسالة": "Reply to this message",
  "اسمعها": "Hear it",
  "حجم الخط": "Text size",
  "صدّر المحادثة": "Export chat",
  "صغير": "Small",
  "عادي": "Normal",
  "كبير": "Large",
  "شارك كملف نصي": "Share as a text file",
  "انسخ المحادثة كلها": "Copy the whole chat",
  "رد على": "Replying to",
  "آخر الرسايل": "Latest messages",
  "مفيش رسايل تتصدّر لسه": "Nothing to export yet",
  "اتنزّل الملف": "File saved",
  "اتنسخت المحادثة": "Chat copied",
  "قفلت الصوت": "Stopped",
  "الرسالة دي مش موجودة": "That message is gone"
});

/* The header button keeps a reference to whichever copy of openSettings existed when it was
   bound, so the newest one (this file's) has to be attached to it again, or the two new rows
   silently disappear the moment the allowance is already cached. */
try {
  const avb = document.getElementById("av");
  if (avb) avb.onclick = openSettings;
  for (const b of document.querySelectorAll("button.brand")) b.onclick = openSettings;
} catch (e) {}

/* The size lives in the person's own settings, and those arrive from the database a moment after
   the first paint. Re-applying on every redraw and once the settings land means a chosen size is
   never lost to the timing of a page load. */
const _renderFs = render;
render = function () {
  const r = _renderFs.apply(this, arguments);
  try { applyFs(); } catch (e) {}
  return r;
};
applyFs();
for (const d of [700, 1800, 4000]) setTimeout(applyFs, d);
try { document.addEventListener("visibilitychange", () => { try { applyFs(); } catch (e) {} }); } catch (e) {}
try { applyLang(); } catch (e) {}
try { paintQuoteBar(); } catch (e) {}
/* ---------- part29: the vault opens without a PIN ----------
   He asked for the PIN to be gone. It is now optional: a vault with no PIN opens on this device
   with no unlock step anywhere, and the setting to put a PIN back stays in Settings. The entries
   are still encrypted before they leave the phone — the key for a PIN-less vault is made on this
   device and kept only here, so what the server holds is ciphertext and the protection is the
   phone itself. A vault that already has a PIN keeps working exactly as it did. */

const VK_STORE = "aybo_vault_key_v1";
const V_CHECK = "ayoub-ai-vault-v1";

function deviceKeyFrom(raw) {
  return crypto.subtle.importKey("raw", unb64(raw), { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}
function newRawKey() { return b64(crypto.getRandomValues(new Uint8Array(32))); }
function storeDeviceKey(raw) { try { localStorage.setItem(VK_STORE, raw); return true; } catch (e) { return false; } }
function readDeviceKey() { try { return localStorage.getItem(VK_STORE) || ""; } catch (e) { return ""; } }
function dropDeviceKey() { try { localStorage.removeItem(VK_STORE); } catch (e) {} }

/* A PIN-less vault is opened by the key on this device, so every flow that needs a password can
   call this and carry on without asking him for anything. */
async function loadDeviceVault() {
  const rec = vaultRec();
  if (!rec || rec.salt) return false;
  if (V.key) return true;
  let raw = readDeviceKey();
  if (!raw) {
    if ((rec.entries || []).length) return false; // the key for these entries is gone
    raw = newRawKey();
    if (!storeDeviceKey(raw)) return false;
  }
  let key;
  try { key = await deviceKeyFrom(raw); } catch (e) { return false; }
  try { if ((await decText(key, rec.check)) !== V_CHECK) return false; } catch (e) { return false; }
  V.key = key;
  V.mode = "device";
  try {
    V.entries = await Promise.all((rec.entries || []).map(async (e) => ({
      id: e.id, site: e.site, ts: e.ts, user: await decText(key, e.user), pass: await decText(key, e.pass)
    })));
  } catch (e) { V.entries = []; }
  return true;
}

async function createDeviceVault() {
  const raw = newRawKey();
  if (!storeDeviceKey(raw)) throw new Error("no local storage");
  const key = await deviceKeyFrom(raw);
  const check = await encText(key, V_CHECK);
  const rec = { mode: "device", check, entries: [] };
  await saveVault(rec);
  // setDoc merges nested maps, so a salt left over from an older PIN vault has to be removed by
  // name or the app would keep treating this vault as a locked PIN vault.
  await dropVaultFields(["salt", "iter"]);
  S.meta = { ...S.meta, vault: rec };
  V.key = key;
  V.mode = "device";
  V.entries = [];
}

async function dropVaultFields(fields) {
  const patch = {};
  for (const f of fields || []) patch["vault." + f] = deleteField();
  if (!Object.keys(patch).length) return;
  try { await updateDoc(doc(S.db, ...msgPath()), patch); } catch (e) {}
}

async function reencryptVault(key, extra, drop) {
  const enc = [];
  for (const e of V.entries) {
    enc.push({ id: e.id, site: e.site, user: await encText(key, e.user), pass: await encText(key, e.pass), ts: e.ts || now() });
  }
  const rec = { ...(extra || {}), check: await encText(key, V_CHECK), entries: enc };
  await saveVault(rec);
  await dropVaultFields(drop);
  S.meta = { ...S.meta, vault: rec };
  return rec;
}

/* ---------- opening the vault: no PIN, no step ---------- */
openVault = async function () {
  const rec = vaultRec();
  if (!rec) {
    // A vault is only created once his settings have really arrived, and only after the server
    // itself says there is none: creating one on a guess is how saved logins disappear.
    if (!S.ready) {
      await new Promise((r) => setTimeout(r, 900));
      if (!S.ready) { toast("بجيب بياناتك… جرّب تاني بعد لحظة"); return; }
    }
    try {
      const fresh = await getDoc(doc(S.db, ...msgPath()));
      const onServer = fresh && fresh.exists() ? (fresh.data() || {}).vault : null;
      if (onServer) { S.meta = { ...S.meta, vault: onServer }; return openVault(); }
    } catch (e) {}
    try { await createDeviceVault(); return vaultListSheet(); }
    catch (e) { return vaultSetupSheet(); } // no local storage: the PIN is the only honest option
  }
  if (rec.salt) {
    if (!V.key) return vaultUnlockSheet();
    return vaultListSheet();
  }
  if (!(await loadDeviceVault())) return vaultKeyLostSheet();
  return vaultListSheet();
};

function vaultKeyLostSheet() {
  sheetPage("الخزنة",
    '<div class="empty">الحسابات المحفوظة على الخزنة دي اتقفلت على الجهاز ده: مفتاحها كان على الموبايل واتمسح (مسح بيانات التطبيق أو موبايل تاني). مفيش طريقة أفتحها من غير المفتاح ده.</div>' +
    grp("", row2({ icon: "🔐", label: "حدد PIN وابدأ من جديد", sub: "هيمسح الحسابات اللي مش مقروءة", id: "vLostPin" }) +
      row2({ icon: "🗑️", label: "امسح الحسابات المحفوظة", sub: "وتبدأ بخزنة فاضية من غير PIN", id: "vLostWipe", red: true })));
  const a = document.getElementById("vLostPin");
  if (a) a.onclick = () => vaultPinForm("set", true);
  const b = document.getElementById("vLostWipe");
  if (b) b.onclick = async () => {
    V.entries = [];
    try { await createDeviceVault(); } catch (e) {}
    toast("اتمسحت");
    vaultListSheet();
  };
}

/* ---------- the PIN row: add it later, change it, or take it away ---------- */
function vaultPinSheet() {
  const rec = vaultRec();
  const hasPin = !!(rec && rec.salt);
  if (hasPin && !V.key) return openVault();
  const note = hasPin
    ? "الخزنة دلوقتي بتتفتح بالـPIN. تقدر تغيّره، أو تشيله وتخلي الحماية على الجهاز بس."
    : "الخزنة دلوقتي من غير PIN: الحسابات متشفّرة، ومفتاحها محفوظ على الموبايل ده لوحده. يعني الحماية هي حماية موبايلك — أي حد يفتح التطبيق على الموبايل ده يشوف الحسابات.";
  const rows = hasPin
    ? row2({ icon: "🔐", label: "غيّر الـPIN", id: "vPinChange" }) +
      row2({ icon: "🔓", label: "شيل الـPIN", sub: "الخزنة هتتفتح على الجهاز ده من غير PIN", id: "vPinRemove" })
    : row2({ icon: "🔐", label: "حدد PIN للخزنة", sub: "بعد كده مفتاح الخزنة يبقى من الـPIN", id: "vPinSet" });
  sheetPage("PIN للخزنة", '<div class="empty">' + esc(note) + "</div>" + grp("", rows));
  const set = document.getElementById("vPinSet");
  if (set) set.onclick = () => vaultPinForm("set");
  const chg = document.getElementById("vPinChange");
  if (chg) chg.onclick = () => vaultPinForm("set");
  const rem = document.getElementById("vPinRemove");
  if (rem) rem.onclick = () => vaultPinRemove();
}

function vaultPinForm(kind, wipe) {
  sheetPage(kind === "set" ? "PIN للخزنة" : "PIN للخزنة",
    '<div class="empty">' + (wipe ? "الحسابات القديمة مش هتتفتح، فابدأ بخزنة جديدة بالـPIN ده." :
      "المفتاح بيتولد من الـPIN على الجهاز. لو نسيت الـPIN مفيش استرجاع.") + "</div>" +
    '<label class="field"><span>PIN (٤ أرقام على الأقل)</span><input id="vp1" type="password" inputmode="numeric" autocomplete="new-password"></label>' +
    '<label class="field"><span>تأكيد الـPIN</span><input id="vp2" type="password" inputmode="numeric" autocomplete="new-password"></label>' +
    grp("", row2({ icon: "🔐", label: "احفظ الـPIN", id: "vpGo" })));
  const go = document.getElementById("vpGo");
  if (!go) return;
  go.onclick = async () => {
    const p1 = $("vp1").value.trim(), p2 = $("vp2").value.trim();
    if (p1.length < 4) return toast("الـPIN قصير");
    if (p1 !== p2) return toast("الـPIN مش متطابق");
    go.disabled = true;
    try {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const key = await deriveKey(p1, salt, V.iter);
      if (wipe) V.entries = [];
      await reencryptVault(key, { salt: b64(salt), iter: V.iter }, ["mode"]);
      V.key = key;
      V.mode = "pin";
      dropDeviceKey();
      vaultTouch();
      toast("الـPIN شغال");
      vaultListSheet();
    } catch (e) {
      go.disabled = false;
      toast("مش قادر أحفظ الـPIN");
    }
  };
}

async function vaultPinRemove() {
  if (!V.key) return openVault();
  const raw = newRawKey();
  if (!storeDeviceKey(raw)) return toast("مش قادر أوصل لذاكرة الموبايل");
  const key = await deviceKeyFrom(raw);
  await reencryptVault(key, { mode: "device" }, ["salt", "iter"]);
  V.key = key;
  V.mode = "device";
  vaultTouch();
  toast("الـPIN اتشال");
  vaultListSheet();
}

/* ---------- nothing locks a PIN-less vault ---------- */
const _lockVault = lockVault;
lockVault = function (reason) {
  const rec = vaultRec();
  if (rec && !rec.salt) { clearTimeout(V.timer); return; } // no PIN: there is nothing to lock
  return _lockVault(reason);
};

/* ---------- the vault screen carries the PIN row ---------- */
const _vaultListSheet = vaultListSheet;
vaultListSheet = function () {
  const r = _vaultListSheet.apply(this, arguments);
  try {
    const rec = vaultRec();
    const hasPin = !!(rec && rec.salt);
    const g = document.createElement("div");
    g.className = "grp";
    g.innerHTML = '<div class="card">' + row2({
      icon: "🔐", label: "PIN للخزنة",
      sub: hasPin ? "الخزنة بتتفتح بالـPIN" : "من غير PIN — حماية الجهاز بس",
      value: hasPin ? "مفعّل" : "مطفي", chev: true, id: "vPinRow"
    }) + "</div>";
    // No PIN means there is nothing to lock: a lock button that does nothing is worse than none.
    if (!hasPin) { const lk = document.getElementById("vLock"); if (lk && lk.parentNode) lk.parentNode.removeChild(lk); }
    $("sheet").appendChild(g);
    trNode(g);
    $("vPinRow").onclick = () => vaultPinSheet();
  } catch (e) {}
  return r;
};

/* ---------- the same row in Settings ---------- */
const _openSettings29 = openSettings;
openSettings = function () {
  _openSettings29();
  try {
    const rec = vaultRec();
    const hasPin = !!(rec && rec.salt);
    const g = document.createElement("div");
    g.className = "grp";
    g.innerHTML = '<div class="card">' + row2({
      icon: "🔐", label: "PIN للخزنة",
      sub: hasPin ? "الخزنة بتتفتح بالـPIN" : "من غير PIN — حماية الجهاز بس",
      value: hasPin ? "مفعّل" : "مطفي", chev: true, id: "vPinRowS"
    }) + "</div>";
    $("sheet").appendChild(g);
    trNode(g);
    $("vPinRowS").onclick = () => vaultPinSheet();
  } catch (e) {}
};
try {
  const avb = document.getElementById("av");
  if (avb) avb.onclick = openSettings;
  for (const b of document.querySelectorAll("button.brand")) b.onclick = openSettings;
} catch (e) {}

/* ---------- a sign-in asked for before the vault was read ----------
   The device key is read with the Web Crypto API, which answers a moment after the first paint.
   A message that arrives in that window is held until the vault is open, then handled by the
   normal flow, so a saved login is never reported as "locked" on a vault that has no PIN. */
const _maybeSiteSignInNow29 = maybeSiteSignInNow;
maybeSiteSignInNow = function (text) {
  try {
    const rec = vaultRec();
    const wantsLogin = typeof signInIntent === "function" && signInIntent(text);
    if (rec && !rec.salt && !V.key && !V.tried && wantsLogin) {
      V.tried = true;
      loadDeviceVault().then((ok) => {
        try { if (!_maybeSiteSignInNow29(text)) send(text); } catch (e) {}
      }).catch(() => { try { _maybeSiteSignInNow29(text); } catch (e) {} });
      return true;
    }
  } catch (e) {}
  return _maybeSiteSignInNow29(text);
};

/* ---------- read the vault as soon as his settings arrive ---------- */
try {
  let tries = 0;
  const iv = setInterval(() => {
    tries++;
    const rec = vaultRec();
    if (rec && !rec.salt && !V.key) loadDeviceVault();
    if ((rec && V.key) || tries > 25) clearInterval(iv);
  }, 800);
} catch (e) {}
try { document.addEventListener("visibilitychange", () => { if (!document.hidden) loadDeviceVault(); }); } catch (e) {}

Object.assign(EN, {
  "PIN للخزنة": "Vault PIN",
  "الخزنة بتتفتح على طول — حماية الجهاز بس": "The vault opens right away — the phone is the protection",
  "PIN بيتحول لمفتاح على الجهاز": "The PIN becomes a key on this device",
  "شيل الـPIN الأول": "Remove the PIN first",
  "بجيب بياناتك… جرّب تاني بعد لحظة": "Loading your settings — try again in a moment",
  "مفعّل": "On",
  "مطفي": "Off",
  "حدد PIN للخزنة": "Set a vault PIN",
  "غيّر الـPIN": "Change the PIN",
  "شيل الـPIN": "Remove the PIN",
  "الخزنة هتتفتح على الجهاز ده من غير PIN": "The vault will open on this device without a PIN",
  "الخزنة بتتفتح بالـPIN": "The vault opens with a PIN",
  "من غير PIN — حماية الجهاز بس": "No PIN — the phone is the protection",
  "الخزنة من غير PIN": "Vault without a PIN",
  "احفظ الـPIN": "Save the PIN",
  "الـPIN شغال": "The PIN is on",
  "الـPIN اتشال": "The PIN is off"
});

try { applyLang(); } catch (e) {}
/* ---------- part30: the vault lock is a choice, and the default is no lock ----------
   Three states, never mixed: no lock (default), the phone's own fingerprint, or the PIN that
   already exists for anyone who set one. Fingerprint is opt-in, needs a real sensor with an
   enrolled finger, and falls back instead of locking him out. Setting a PIN turns the fingerprint
   off, and turning the fingerprint on is only offered when no PIN is set — one gate, never two. */

function bioState() {
  try {
    const N = window.Native;
    if (N && N.biometricState) return N.biometricState();
  } catch (e) {}
  return "web";
}
const bioOn = () => settings().vaultLock === "bio" && bioState() === "yes";
const pinSet = () => !!(vaultRec() && vaultRec().salt);

function bioAsk() {
  return new Promise((resolve) => {
    try {
      const N = window.Native;
      if (!N || !N.askFingerprint) return resolve("unavailable");
      if (bioState() !== "yes") return resolve(bioState() === "web" ? "unavailable" : bioState());
      let settled = false;
      const done = (r) => { if (settled) return; settled = true; window.onBioResult = null; resolve(r); };
      window.onBioResult = done;
      const r = N.askFingerprint();
      if (r !== "started") done(r || "unavailable");
      setTimeout(() => done("cancel"), 60000);
    } catch (e) { resolve("unavailable"); }
  });
}

function lockValue() {
  if (pinSet()) return lang() === "en" ? "PIN" : "بالـPIN";
  if (bioOn()) return lang() === "en" ? "Fingerprint" : "بالبصمة";
  return lang() === "en" ? "None" : "من غير قفل";
}
function lockSub() {
  if (pinSet()) return lang() === "en" ? "The vault opens with the PIN" : "الخزنة بتتفتح بالـPIN";
  if (bioOn()) return lang() === "en" ? "The phone asks for your finger" : "الموبايل بيسأل على بصمتك";
  return lang() === "en" ? "No lock — the phone is the protection" : "من غير قفل — الحماية على الجهاز";
}

/* ---------- the lock screen ---------- */
function vaultLockSheet() {
  const st = bioState();
  const bioUsable = st === "yes";
  const bioWhy = st === "web"
    ? (lang() === "en" ? "Fingerprint is in the Android app only" : "البصمة في نسخة الأندرويد بس")
    : st === "no-sensor"
      ? (lang() === "en" ? "This phone has no fingerprint sensor" : "الموبايل ده مش فيه بصمة")
      : st === "no-finger"
        ? (lang() === "en" ? "No finger is enrolled in the phone's settings" : "مفيش بصمة مسجّلة في إعدادات الموبايل")
        : (lang() === "en" ? "Fingerprint is not available here" : "البصمة مش متاحة هنا");
  const hasPin = pinSet();
  const rows =
    row2({
      icon: "🔓", label: "من غير قفل", sub: "الخزنة بتتفتح على طول — حماية الجهاز بس",
      right: (!hasPin && !bioOn()) ? '<span class="chev">✓</span>' : "", id: "lkNone"
    }) +
    row2({
      icon: "🫆", label: "بالبصمة", sub: hasPin ? "شيل الـPIN الأول" : (bioUsable ? "الموبايل بيسأل على بصمتك" : bioWhy),
      right: bioOn() ? '<span class="chev">✓</span>' : "", id: "lkBio", disabled: hasPin || !bioUsable
    }) +
    row2({
      icon: "🔐", label: "بالـPIN", sub: hasPin ? "الخزنة بتتفتح بالـPIN" : "PIN بيتحول لمفتاح على الجهاز",
      right: hasPin ? '<span class="chev">✓</span>' : "", id: "lkPin"
    });
  sheetPage("قفل الخزنة", '<div class="empty">' + esc(lang() === "en"
    ? "The default is no lock: the saved logins are encrypted, and their key stays on this phone. Turning on the fingerprint adds the phone's own prompt; a PIN works on any phone you sign in on."
    : "الأساس من غير قفل: الحسابات متشفّرة، ومفتاحها محفوظ على الموبايل ده. البصمة تضيف سؤال بصمة من الموبايل نفسه، والـPIN بيفتح الخزنة على أي موبايل تدخل عليه.") + "</div>" +
    grp("", rows) +
    (hasPin ? grp("", row2({ icon: "🔓", label: "شيل الـPIN", sub: "الخزنة هتتفتح على الجهاز ده من غير PIN", id: "lkDropPin" })) : ""));
  const none = document.getElementById("lkNone");
  if (none) none.onclick = async () => {
    if (hasPin) {
      if (!V.key) return openVault();
      await vaultPinRemove();
      await saveMeta({ settings: { ...settings(), vaultLock: "none" } });
      return vaultLockSheet();
    }
    await saveMeta({ settings: { ...settings(), vaultLock: "none" } });
    toast("الخزنة من غير قفل");
    vaultListSheet();
  };
  const bio = document.getElementById("lkBio");
  if (bio) bio.onclick = async () => {
    if (hasPin || !bioUsable) return;
    const r = await bioAsk();
    if (r !== "ok") { toast(r === "cancel" ? "اتلغت" : "البصمة مش شغالة على الموبايل ده"); return; }
    await saveMeta({ settings: { ...settings(), vaultLock: "bio" } });
    toast("البصمة شغالة");
    vaultListSheet();
  };
  const pin = document.getElementById("lkPin");
  if (pin) pin.onclick = () => vaultPinForm(hasPin ? "change" : "set");
  const drop = document.getElementById("lkDropPin");
  if (drop) drop.onclick = () => vaultPinRemove();
}

/* ---------- the gate: only when he turned it on ---------- */
async function vaultUnlockedByBio() {
  if (V.key) return true;
  if (!bioOn()) return false;
  const r = await bioAsk();
  if (r === "ok") { await loadDeviceVault(); return !!V.key; }
  if (r === "no-finger" || r === "unavailable") {
    // A phone that cannot ask is not a phone that locks him out.
    await loadDeviceVault();
    return !!V.key;
  }
  return false;
}

function vaultBioSheet() {
  sheetPage("الخزنة مقفولة",
    '<div class="empty">الخزنة مقفولة بالبصمة. حطّ إصبعك عشان تفتحها.</div>' +
    grp("", row2({ icon: "🫆", label: "افتح بالبصمة", id: "vbAgain" }) +
      (pinSet() ? row2({ icon: "🔐", label: "افتح بالـPIN", id: "vbPin" }) : "")));
  const a = document.getElementById("vbAgain");
  if (a) a.onclick = async () => {
    const ok = await vaultUnlockedByBio();
    if (ok) return vaultListSheet();
    toast("البصمة مش اتقبلت");
  };
  const p = document.getElementById("vbPin");
  if (p) p.onclick = () => vaultUnlockSheet();
}

const _openVault30 = openVault;
openVault = async function () {
  const rec = vaultRec();
  if (rec && !rec.salt && bioOn() && !V.key) {
    if (!(await vaultUnlockedByBio())) return vaultBioSheet();
  }
  return _openVault30();
};

/* A sign-in that needs a password from a fingerprint-locked vault asks for the finger first, in
   the same tap, instead of reporting the vault as locked. */
const _maybeSiteSignInNow30 = maybeSiteSignInNow;
maybeSiteSignInNow = function (text) {
  try {
    const wantsLogin = typeof signInIntent === "function" && signInIntent(text);
    if (wantsLogin && bioOn() && !V.key && !V.bioAsked) {
      V.bioAsked = true;
      vaultUnlockedByBio().then((ok) => {
        V.bioAsked = false;
        try { if (!_maybeSiteSignInNow30(text)) send(text); } catch (e) {}
      }).catch(() => { V.bioAsked = false; try { _maybeSiteSignInNow30(text); } catch (e) {} });
      return true;
    }
  } catch (e) {}
  return _maybeSiteSignInNow30(text);
};

/* Leaving the app locks a fingerprint vault for real; with no lock there is nothing to clear. */
const _lockVault30 = lockVault;
lockVault = function (reason) {
  if (bioOn()) {
    V.key = null;
    V.entries = [];
    clearTimeout(V.timer);
    return;
  }
  return _lockVault30(reason);
};

/* ---------- the one row, in the vault and in Settings ---------- */
function paintLockRows() {
  for (const id of ["vPinRow", "vPinRowS"]) {
    const el = document.getElementById(id);
    if (!el) continue;
    const lb = el.querySelector(".lb");
    if (lb && lb.firstChild) lb.firstChild.textContent = lang() === "en" ? "Vault lock" : "قفل الخزنة";
    const sub = el.querySelector(".sub");
    if (sub) sub.textContent = lockSub();
    const val = el.querySelector(".val");
    if (val) val.textContent = lockValue();
    el.onclick = () => vaultLockSheet();
  }
}
const _vaultListSheet30 = vaultListSheet;
vaultListSheet = function () {
  const r = _vaultListSheet30.apply(this, arguments);
  try { paintLockRows(); } catch (e) {}
  return r;
};
const _openSettings30 = openSettings;
openSettings = function () {
  _openSettings30();
  try { paintLockRows(); } catch (e) {}
};
try {
  const avb = document.getElementById("av");
  if (avb) avb.onclick = openSettings;
  for (const b of document.querySelectorAll("button.brand")) b.onclick = openSettings;
} catch (e) {}

/* ---------- keeping the three states apart ---------- */
const _vaultPinRemove30 = vaultPinRemove;
vaultPinRemove = async function () {
  await _vaultPinRemove30();
  await saveMeta({ settings: { ...settings(), vaultLock: "none" } });
  try { paintLockRows(); } catch (e) {}
};

Object.assign(EN, {
  "قفل الخزنة": "Vault lock",
  "من غير قفل": "No lock",
  "بالبصمة": "Fingerprint",
  "بالـPIN": "PIN",
  "الموبايل بيسأل على بصمتك": "The phone asks for your finger",
  "من غير قفل — الحماية على الجهاز": "No lock — the phone is the protection",
  "الخزنة من غير قفل": "The vault has no lock",
  "البصمة شغالة": "Fingerprint is on",
  "البصمة مش شغالة على الموبايل ده": "Fingerprint does not work on this phone",
  "الخزنة مقفولة بالبصمة. حطّ إصبعك عشان تفتحها.": "The vault is locked with your fingerprint. Touch the sensor to open it.",
  "افتح بالبصمة": "Open with fingerprint",
  "افتح بالـPIN": "Open with the PIN",
  "البصمة مش اتقبلت": "Fingerprint was not accepted",
  "اتلغت": "Cancelled"
});

try { applyLang(); } catch (e) {}
/* ---------- part31: only the app says what happened on a site ----------
   He pressed "افتح وسجّل" and the assistant announced a successful sign-in it could not see. The
   rule is structural now: the wrapper reports what it actually observed — the page opened, the
   form was filled, the submit was pressed, or it failed and why — and that report lands in the
   conversation as the app's own line. The assistant relays that; with no report it has to say it
   does not know yet. */

/* The close check sends host|what it saw|path: the sentence says what was seen, and only then
   what it means. Nothing here upgrades a guess into a result. */
function factParts(d) {
  const a = String(d || "").split("|");
  return { host: (a[0] || "").trim(), seen: (a[1] || "").trim(), path: (a[2] || "").trim() };
}

/* The check sends host|pw=..;out=..;len=..;url=..;title=..: the sentence carries that evidence, so
   "could not tell" says what it saw instead of standing alone. */
function evidence(d) {
  const a = String(d || "").split("|");
  const kv = {};
  for (const part of a.slice(1).join("|").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) kv[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return { host: (a[0] || "").trim(), kv };
}

/* A path segment is what decides whether a page is a signed-in page. Whole-path substring tests
   miss real routes: /course/javascript_ar/ is a course page, and /ar/dashboard/ is a dashboard.
   Tokens are matched after splitting on - and _, so "javascript_ar" never counts as "auth". */
const AUTH_TOKENS = ["course", "courses", "dashboard", "portal", "home", "student", "profile", "account",
  "learn", "lesson", "class", "subject", "unit", "exam", "result", "certificate", "content"];
const LOGIN_TOKENS = ["login", "signin", "signup", "register", "auth", "logout", "password", "forgot", "reset"];

function routeVerdict(u) {
  const segs = String(u || "").toLowerCase().split(/[?#]/)[0].split("/").map((x) => x.trim()).filter(Boolean);
  const toks = [];
  for (const seg of segs) for (const t of seg.split(/[-_.]/)) if (t) toks.push(t);
  const login = toks.some((t) => LOGIN_TOKENS.indexOf(t) >= 0 || (t.indexOf("auth") === 0 && t.indexOf("author") !== 0));
  let auth = "";
  for (const t of toks) if (!auth && AUTH_TOKENS.indexOf(t) >= 0) auth = t;
  return { login, auth, path: "/" + segs.join("/") };
}

const SITE_DETAIL = {
  signedin: (d) => {
    const e = evidence(d);
    const why = { authenticated_route: "الصفحة اللي رجعت صفحة محتاجة تسجيل دخول (مسار " + (e.kv.url || "/") + ")، ومفيش حد يوصلها من غير جلسة", logout_present: "الصفحة فيها زرار خروج/حساب", left_the_login_route: "الموقع ودّاني بعيد عن صفحة الدخول" }[e.kv.why] || "الصفحة مفتوحة من غير طلب دخول";
    return "فحصت " + e.host + ": " + why + "، والعنوان «" + (e.kv.title || "بدون عنوان") + "» — يعني الدخول شغال.";
  },
  needslogin: (d) => {
    const e = evidence(d);
    return "بعد ما دوست دخول، " + e.host + " رجّع صفحة " + (e.kv.url || "/") + " («" + (e.kv.title || "بدون عنوان") + "») وفيها خانة كلمة سر — يعني الدخول مانجحش.";
  },
  otherfactor: (d) => {
    const e = evidence(d);
    return e.host + " بيسأل على خطوة تانية غير الإيميل والباسورد (كود تحقق أو تأكيد) — مش هقدر أكمّلها لوحدي.";
  },
  unknown: (d) => {
    const e = evidence(d);
    const len = e.kv.len || "0";
    const head = "فحصت " + e.host + ": الصفحة " + (e.kv.url || "/") + "، العنوان «" + (e.kv.title || "بدون عنوان") + "»، خانة كلمة سر: " +
      (e.kv.pw === "1" ? "أيوه" : "لأ") + "، زرار خروج: " + (e.kv.out === "1" ? "أيوه" : "لأ") + "، ";
    // Zero characters is not a shrug: the page returned no content at all, and that is a fact
    // about the page, not about whether the sign-in worked.
    if (len === "0") return head + "ونص الصفحة 0 حرف — يعني الصفحة نفسها مجابتش أي محتوى، مش إني مش عارف الدخول نجح ولا لأ.";
    // The evidence in hand already answers it when the page read as a real, non-login route.
    const r = routeVerdict(e.kv.url || "");
    if (e.kv.pw !== "1" && Number(len) >= 250 && !r.login && r.auth) {
      return head + "نص الصفحة " + len + " حرف، والمسار فيه «" + r.auth + "» ومفيش خانة كلمة سر — يعني الدخول شغال.";
    }
    return head + "نص الصفحة " + len + " حرف" +
      (e.kv.ilen === "0" ? " (اللي بيترسم منها على الشاشة: 0 — الصفحة بتحمّل نص بس مش بترسمه)" : "") +
      (r.login ? "، والمسار مسار دخول — يعني مش داخل." : "، والمسار مش مسار معروف — عشان كده مش قادر أقول إن الدخول نجح.");
  },
  googleonly: (d) => {
    const p = factParts(d);
    return "الموقع " + p.host + " بيسجّل الدخول بجوجل، وده محتاج صفحة ظاهرة، فمش هقدر أسجّله في الخلفية. لو عايز، افتحه بنفسك من المتصفح.";
  },
  nocreds: (d) => {
    const p = factParts(d);
    return "مفيش بيانات دخول محفوظة لـ " + (p.host || "الموقع") + "، فمش هفتح حاجة. ضيف الحساب في الخزنة مرة واحدة وأنا أسجّله لوحدي.";
  },
  checkfail: (d) => {
    const p = factParts(d);
    return "حاولت أفحص " + (p.host || "الموقع") + " بعد ما قفلت المتصفح ومعرفتش: " + (p.seen || String(d || "").slice(0, 120));
  },
  opened: (d) => "فتحت " + d + " في المتصفح.",
  filled: (d) => "لقيت خانة الإيميل في " + d + " وكتبت اللي محفوظ، وبستنى الخطوة اللي بعدها.",
  submitted: (d) => "كتبت بيانات الدخول في " + d + " ودوست دخول. مش معايا أي تأكيد من الموقع إن الدخول نجح.",
  noform: (d) => "فتحت " + d + " بس مفيش فيها خانة كلمة سر أقدر أكتب فيها، فمفيش حاجة اتكتبت.",
  fillerr: (d) => "حاولت أكتب الدخول في الموقع بس حصل خطأ: " + d,
  loadfail: (d) => "الصفحة مفتحتش: " + d,
  google: (d) => "الموقع بيسجّل الدخول بجوجل، والمتصفح جوه التطبيق مش بيكمّل جوجل، ففتحته في متصفح الموبايل."
};

/* What he reads. One plain sentence, no route, no counts, no reasons: the detail lives in
   SITE_DETAIL and goes to the diagnostic log that ships with the exported chat. */
const SITE_FACTS = {
  signedin: (d) => "الدخول على " + evidence(d).host + " شغال.",
  needslogin: (d) => "الدخول على " + evidence(d).host + " مانجحش.",
  otherfactor: (d) => evidence(d).host + " محتاج كود تحقق، ومش هقدر أكمّله لوحدي.",
  unknown: (d) => {
    // The route the app just read decides it, but he hears only the verdict.
    const e = evidence(d);
    const r = routeVerdict(e.kv.url || "");
    if (e.kv.pw !== "1" && Number(e.kv.len || 0) >= 250 && !r.login && r.auth) return "الدخول على " + e.host + " شغال.";
    if (e.kv.pw === "1" || r.login) return "الدخول على " + e.host + " مانجحش.";
    return "مش عارف الدخول على " + e.host + " نجح ولا لأ.";
  },
  googleonly: (d) => factParts(d).host + " بيسجّل بجوجل، فمش هقدر أسجّله في الخلفية.",
  nocreds: (d) => "مفيش حساب محفوظ لـ " + (factParts(d).host || "الموقع") + ".",
  checkfail: (d) => "معرفتش أفحص " + (factParts(d).host || "الموقع") + ".",
  opened: (d) => "فتحت " + d + ".",
  filled: (d) => "كتبت بيانات الدخول في " + d + ".",
  submitted: (d) => "دوست دخول على " + d + ".",
  noform: (d) => "مفيش خانة دخول في " + d + ".",
  fillerr: (d) => "معرفت أكتب بيانات الدخول في " + d + ".",
  loadfail: () => "الصفحة مفتحتش.",
  google: () => "الموقع بيسجّل بجوجل، فتحته في متصفح الموبايل."
};

/* The detail he should never have to read, kept for the log. */
function diagAdd(kind, host, detail, said) {
  try {
    const rec = { ts: now(), k: String(kind || ""), h: String(host || ""), d: String(detail || "").slice(0, 600), s: String(said || "") };
    // The log lives in memory first. A Firestore snapshot can replace S.meta with an older copy
    // while a page is being driven, and that is how an export came out ending at 12:45 while he
    // was running at 15:40: the newer lines were written, then overwritten by the snapshot.
    S.diag = [...(S.diag || []), rec].slice(-400);
    const d = [...(S.meta.diag || []), rec].slice(-200);
    S.meta = { ...S.meta, diag: d };
    try { setDoc(doc(S.db, ...msgPath()), { diag: d }, { merge: true }).catch(() => {}); } catch (e) {}
  } catch (e) {}
}

/* Everything the app logged this session, plus whatever an older copy of the document still has:
   the export is the only way the phone can tell us what it saw, so it must never report the past. */
function diagAll() {
  const byKey = {};
  const put = (r) => { if (!r || !r.ts) return; byKey[r.ts + "|" + r.k + "|" + String(r.d || "").slice(0, 40)] = r; };
  for (const r of (S.meta.diag || [])) put(r);
  for (const r of (S.diag || [])) put(r);
  return Object.keys(byKey).sort((a, b) => (byKey[a].ts || 0) - (byKey[b].ts || 0)).map((k) => byKey[k]).slice(-400);
}

/* ---------- what the app last saw on each site ----------
   The vault lists the sites he saved, and without this every row looks the same whether it was
   signed in five minutes ago or never tried. Only lines the app itself reported are stored, and
   the row says which one it was and when. */
function siteHost(v) {
  return String(v || "").toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "").trim();
}
function siteFactRemember(host, kind, line) {
  const h = siteHost(host);
  if (!h) return;
  const map = { ...(S.meta.siteFacts || {}) };
  map[h] = { k: String(kind || ""), ts: now(), t: String(line || "").slice(0, 300) };
  S.meta = { ...S.meta, siteFacts: map };
  try { setDoc(doc(S.db, ...msgPath()), { siteFacts: map }, { merge: true }).catch(() => {}); } catch (e) {}
}
const SITE_MARK = { signedin: "داخل ✓", needslogin: "محتاج دخول", otherfactor: "خطوة تانية", unknown: "الفحص مش واضح", checkfail: "الفحص فشل", nocreds: "مفيش بيانات", googleonly: "دخول بجوجل" };
function siteFactLabel(site) {
  const f = (S.meta.siteFacts || {})[siteHost(site)];
  if (!f) return "";
  const t = new Date(f.ts).toLocaleTimeString(LOC(), { hour: "2-digit", minute: "2-digit" });
  return (SITE_MARK[f.k] || "آخر فحص") + " · " + t;
}

/* A fact from the app is not the assistant talking: it is a separate line, and it is the only
   thing in this conversation that is allowed to describe what happened on the phone. */
let lastFact = { text: "", ts: 0 };
/* One sign-in per site at a time. The native check can be started again by a second tap or a
   re-render, and every start produced its own fact line; this makes the second start a no-op. */
const SIGNIN_AT = {};
function startSignIn(N, url, user, pass, host) {
  const h = String(host || "").replace(/^https?:\/\//, "").replace(/\/.*$/, "").toLowerCase();
  if (h && now() - (SIGNIN_AT[h] || 0) < 45000) return "busy";
  if (h) SIGNIN_AT[h] = now();
  try { return String(N.signIn(url, user || "", pass || "", host || "") || ""); }
  catch (e) { return "err:" + e; }
}

let lastAiText = { text: "", ts: 0 };

// A native command name ("aready", "atree", "click") is machinery, not a fact. It leaked into the
// chat once as «.aready 📱»; it must never render, whoever passes it here.
const MACHINE_WORDS = /^[.\s]*(aready|anotify|ainfo|aset|atree|aopen|click|type|scroll|wait|find|shot|open|close|press|back|els|diag|read|list|state)[.\s]*$/i;
function isMachineLine(t) { return MACHINE_WORDS.test(String(t || "").trim()); }

async function sysSay(text) {
  const body = String(text || "").trim();
  if (!body || isMachineLine(body)) return;
  // The native side can report the same fact several times (a redirect fires onPageFinished again,
  // a check is re-run), and he saw six identical lines for one tap. One fact, one line.
  if (body === lastFact.text && now() - lastFact.ts < 90000) return;
  lastFact = { text: body, ts: now() };
  const rec = { id: nid(), role: "sys", ts: now(), text: body, threadId: S.thread || null, media: null };
  S.msgs.push(rec);
  try { render(); } catch (e) {}
  try { await setDoc(doc(S.db, ...msgPath(), "messages", rec.id), rec); } catch (e) {}
}

window.onSiteFact = function (f) {
  try {
    const kind = String((f && f.kind) || "");
    const detail = String((f && f.detail) || "").replace(/^www\./, "");
    const host = String(detail || "").split("|")[0];
    const make = SITE_FACTS[kind];
    const line = make ? make(detail) : "حصلت حاجة على الموقع.";
    const full = (SITE_DETAIL[kind] ? SITE_DETAIL[kind](detail) : kind + " " + detail);
    diagAdd(kind, host, full + " || " + detail, line);
    try { siteFactRemember(host, kind, full); } catch (e) {}
    sysSay(line);
  } catch (e) {}
};

/* The moment the browser is about to open, the conversation says so — before the model answers
   anything about it, so there is never a gap where it could guess. */
document.addEventListener("click", (ev) => {
  const b = ev.target && ev.target.closest ? ev.target.closest("#siGo, #siBrowser") : null;
  if (!b) return;
  try {
    const h = document.querySelector("#sheet h3");
    const name = h ? String(h.textContent || "").replace(/^(الدخول على|الدخول|Sign in to|Sign in)\s*/, "").trim() : "الموقع";
    sysSay("بفتح " + name + " في المتصفح دلوقتي. أي نتيجة هتوصلك هنا من التطبيق نفسه، مش مني.");
  } catch (e) {}
}, true);

/* The model must never write the outcome itself; this line is what it can rely on. */
Object.assign(EN, {
  "بفتح ": "Opening ",
  "فتحت ": "Opened ",
  "تقرير من التطبيق": "Report from the app"
});

try {
  const st = document.createElement("style");
  st.textContent = [
    ".sysfact{max-width:86%;margin:8px auto;padding:7px 12px;border-radius:12px;background:var(--card2);border:1px dashed var(--line);color:var(--dim);font-size:12.5px;line-height:1.5;text-align:center;white-space:pre-wrap}",
    ".sysfact::before{content:'📱 ';opacity:.8}"
  ].join("");
  document.head.appendChild(st);
} catch (e) {}
/* ---------- part32: needed and missing, ask in the same beat ----------
   When a sign-in is needed and nothing is stored for that site, the app says so and opens its own
   entry window right there — no PIN, no detour, no external page. What he types is what gets
   stored and what the background sign-in uses. When something is stored, no window opens at all. */

let NEED_SITE = "";   // the site whose sign-in is waiting for credentials

const _vaultAddSheet32 = vaultAddSheet;
vaultAddSheet = function (prefill) {
  const site0 = String(prefill || "");
  if (site0) NEED_SITE = site0;
  const r = _vaultAddSheet32.apply(this, arguments);
  try {
    const sv = document.getElementById("vSave");
    if (sv) {
      const old = sv.onclick;
      sv.onclick = async (ev) => {
        const site = ($("vSite") && $("vSite").value || "").trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
        const user = ($("vUser") && $("vUser").value || "").trim();
        const pass = ($("vPass") && $("vPass").value) || "";
        if (old) await old(ev);
        // Only claim it when the entry really is in the vault now.
        const stored = (V.entries || []).some((x) => x.site === site && x.user === user);
        if (!stored) return;
        try { sysSay("حفظت حساب " + site + (user ? " (" + user + ")" : "") + " على الموبايل. " + (NEED_SITE === site ? "بسجّل الدخول بيه في الخلفية دلوقتي." : "وأي تسجيل دخول عليه بعد كده هيحصل لوحده من غير ما تفتح حاجة.")); } catch (e) {}
        if (NEED_SITE === site) {
          NEED_SITE = "";
          try {
            const N = window.Native;
            const e2 = { site, user, pass };
            if (N && N.signIn) startSignIn(N, /^https?:\/\//.test(site) ? site : "https://" + site, user, pass, site);
            else if (N && N.openSite) N.openSite("https://" + site, user, pass, site);
          } catch (e) {}
        }
      };
    }
  } catch (e) {}
};

/* The entry window is the app's own sheet: the words on it say what it is for, and the fields are
   the ones the vault uses, so what he types is exactly what is stored. */
const _openVaultEntry = openVault;
Object.assign(EN, {
  "بيانات الدخول": "Sign-in details",
  "احفظ الحساب": "Save the login"
});
/* ---------- part33: the meaning, not the words ----------
   He asked for the intents to be understood in any phrasing: Egyptian and standard Arabic, with or
   without diacritics, with the misspellings people actually type, and in English. So every message
   is normalised first (diacritics, tatweel, alef/ya/ta-marbuta, punctuation) and then matched by
   root and context, never by one literal trigger word. */

/*INTENT-START*/
function normIntent(text) {
  return String(text || "").toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N} ]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}
const hasAnyOf = (t, list) => list.some((w) => t.indexOf(w) >= 0);

const V_SIGNIN = ["دخل", "دخول", "سجل", "تسجيل", "لوج", "لوغ", "ساين", "signin", "sign in", "log in", "login", "loginto", "signinto", "log me into", "sign me into", "sign me in", "دخله", "دخلني", "سجلني", "دخلوني"];
const V_ADD = ["ضيف", "ضف", "اضف", "زود", "حفظ", "سيف", "خزن", "add", "save", "store", "احفظ", "سجل بيانات"];
const W_CREDS = ["باسورد", "باسوورد", "باصورد", "بسورد", "كلمه السر", "كلمه سر", "الباس", "بيانات الدخول", "بيانات", "password", "pass", "creds", "credential", "login details"];
const W_ACCOUNT = ["حساب", "اكاونت", "اكونت", "account"];
const W_SITE = ["موقع", "الموقع", "منصه", "بورتال", "portal", "site", "website", "لينك", "الرابط", "عليه", "فيه"];
const V_SIGNUP = ["انشي", "انشا", "اعمل", "عمل", "افتح", "سجل", "create", "make", "open", "register", "signup", "sign up"];
const W_NEW = ["حساب جديد", "جديد", "جديده", "نيو", "new account", "new"];

function addCredsIntent(text) {
  const t = normIntent(text);
  if (!t) return false;
  if (hasAnyOf(t, V_ADD) && hasAnyOf(t, W_CREDS)) return true;
  if (hasAnyOf(t, ["خزنه", "vault", "vault"]) && hasAnyOf(t, V_ADD)) return true;
  return false;
}

function signupIntent(text) {
  const t = normIntent(text);
  if (!t) return false;
  return hasAnyOf(t, V_SIGNUP) && hasAnyOf(t, W_ACCOUNT) && hasAnyOf(t, W_NEW);
}

signInIntent = function (text) {
  const t = normIntent(text);
  if (!t) return false;
  if (addCredsIntent(t) || signupIntent(t)) return false;
  if (!hasAnyOf(t, V_SIGNIN)) return false;
  // "سجل دخول" on its own is the intent; with a site or an account word it is certain.
  if (hasAnyOf(t, W_SITE) || hasAnyOf(t, W_ACCOUNT)) return true;
  const words = t.split(" ").filter(Boolean);
  return words.length <= 4 && hasAnyOf(t, ["دخول", "دخل", "login", "log in", "sign in", "signin", "لوج", "لوغ", "ساين"]);
};

function intentOf(text) {
  if (addCredsIntent(text)) return "add";
  if (signupIntent(text)) return "signup";
  if (signInIntent(text)) return "signin";
  return "none";
}
/*INTENT-END*/

Object.assign(EN, {
  "بيانات الدخول": "Sign-in details"
});

/* ---------- wiring the two new intents into the same beat ---------- */
const _maybeSiteSignInNow33 = maybeSiteSignInNow;
maybeSiteSignInNow = function (text) {
  try {
    const it = intentOf(text);
    if (it === "add") {
      // "ضيف بيانات الدخول" — the entry window opens right here, for the site if he named one.
      const site = (typeof siteFromText === "function" ? siteFromText(text) : "") || "";
      if (typeof recordUserMessage === "function") recordUserMessage(text);
      try { const box = $("inp"); if (box) { box.value = ""; box.dispatchEvent(new Event("input", { bubbles: true })); } } catch (e) {}
      sysSay("تمام، اكتب الموقع والحساب وكلمة السر في الشاشة دي وأنا أحفظهم على الموبايل" + (site ? " — بدأت لك بـ " + site : "") + ".");
      vaultAddSheet(site);
      return true;
    }
    if (it === "signup") return false; // creating accounts is not something the app does; the assistant answers honestly
  } catch (e) {}
  return _maybeSiteSignInNow33(text);
};
/* ---------- part34: the session stays until he says close ----------
   Cookies and the hidden browser's session are kept on the phone and reused for every later action
   on that site. Nothing times out and nothing clears on its own: only an explicit "close the
   session", in any wording, ends it — and that is confirmed in the chat like every other fact. */

const V_CLOSE = ["اقفل الجلسه", "اقفل جلسه", "اقفل السيشن", "اقفل سيشن", "اقفل السشن", "اقفل الحساب", "اقفل حسابي",
  "اقفل جلستي", "قفل الجلسه", "انهي الجلسه", "خلص الجلسه", "اقفل الدخول", "اطلع من الحساب", "اخرج من الحساب",
  "اطلع من الموقع", "اخرج من الموقع", "سجل خروج", "تسجيل خروج", "خروج من الحساب", "خروج",
  "log out", "logout", "sign out", "signout", "close the session", "end the session", "close session"];

function closeSessionIntent(text) {
  const t = normIntent(text);
  if (!t) return false;
  if (hasAnyOf(t, ["اقفل", "قفل", "انهي", "خلص", "اطلع", "اخرج", "سجل خروج", "تسجيل خروج", "log out", "logout", "sign out", "signout", "close", "end"])) {
    if (hasAnyOf(t, ["جلسه", "جلست", "سيشن", "سشن", "الحساب", "حسابي", "الموقع", "session", "خروج", "logout", "signout", "log out", "sign out"])) return true;
  }
  return hasAnyOf(t, ["logout", "sign out", "signout"]);
}

const _intentOf34 = intentOf;
intentOf = function (text) {
  if (closeSessionIntent(text)) return "close";
  return _intentOf34(text);
};

/* Only this closes a session. Everything else leaves the cookies where they are. */
async function closeSession(host) {
  const h = String(host || "").replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  const N = window.Native;
  let res = "web";
  try { if (N && N.clearSession) res = N.clearSession(h); } catch (e) {}
  // Nothing else happens here. An earlier version wrote an empty string to the clipboard on this
  // path, which wiped whatever he had copied, for no reason and with nothing to show for it.
  const where = h || "كل المواقع";
  if (String(res).indexOf("cleared") === 0) sysSay("قفلت جلسة " + where + " ومسحت الكوكيز بتاعتها. أي دخول عليها بعد كده هيحتاج بيانات من جديد.");
  else if (res === "all") sysSay("قفلت كل الجلسات ومسحت الكوكيز. أي دخول على أي موقع بعد كده هيحتاج بيانات من جديد.");
  else if (res === "web") sysSay("قفل الجلسة بيشتغل في تطبيق الأندرويد بس. على المتصفح الكوكيز بتاعت الموقع نفسه، مش بتاعتي.");
  else sysSay("حاولت أقفل جلسة " + where + " ومعرفتش: " + String(res).slice(0, 120));
}

const _maybeSiteSignInNow34 = maybeSiteSignInNow;
maybeSiteSignInNow = function (text) {
  try {
    if (closeSessionIntent(text)) {
      const site = (typeof siteFromText === "function" ? siteFromText(text) : "") || "";
      if (typeof recordUserMessage === "function") recordUserMessage(text);
      try { const box = $("inp"); if (box) { box.value = ""; box.dispatchEvent(new Event("input", { bubbles: true })); } } catch (e) {}
      closeSession(site);
      return true;
    }
  } catch (e) {}
  return _maybeSiteSignInNow34(text);
};

Object.assign(EN, {
  "قفلت جلسة ": "Closed the session for "
});

/* ---------- part35: a picture of the page, taken inside the app ----------
   He asked for a screenshot of the site the app is working on ("ابعت سكرين من عندك"). The app
   cannot see his phone's screen, but it can photograph the page it opened itself: the wrapper loads
   the site in a hidden WebView, draws it into a bitmap and hands the JPEG back here, and this side
   posts it into the chat as an image. When the capture comes back empty the line says so instead of
   showing a white rectangle. */

let LAST_SITE = "";   // the last site the app worked on, so "ابعت سكرين" needs no site name

function rememberSite(host) {
  const h = String(host || "").replace(/^https?:\/\//, "").replace(/\/.*$/, "").toLowerCase().trim();
  if (!h) return;
  LAST_SITE = h;
  try { S.meta = { ...S.meta, lastSite: h }; } catch (e) {}
  try { setDoc(doc(S.db, ...msgPath()), { lastSite: h }, { merge: true }).catch(() => {}); } catch (e) {}
}

/* "screen", "screenshot", "shoot the page", "show me the site" — the words people actually use,
   after normIntent has folded ة to ه and stripped the punctuation. */
const V_SHOT = ["سكرين", "سكرينشوت", "شوت", "screenshot", "screencap", "screen shot", "لقطه",
  "صوره الصفحه", "صور الصفحه", "شكل الموقع", "شكل الصفحه", "صور لي الموقع", "صورة الموقع"];
const V_PIC = ["صوره", "صور", "صورة", "photo", "picture", "image"];

function shotIntent(text) {
  const t = normIntent(text);
  if (!t) return false;
  if (hasAnyOf(t, V_SHOT)) return true;
  // "ابعت صورة من الموقع" is the same request in different words: a picture word plus something
  // that names what to photograph (a site word, a link, or the site the app already has open).
  if (!hasAnyOf(t, V_PIC)) return false;
  // normIntent strips punctuation, so a link has to be looked for in the raw text.
  return hasAnyOf(t, ["الموقع", "الصفحه", "موقع", "الكورس", "الدرس", "صفحه"]) ||
    /https?:\/\//i.test(String(text || "")) || /[a-z0-9-]+\.(com|net|org|edu|io|app|dev|me|co)\b/i.test(String(text || "")) ||
    !!(LAST_SITE || (S.meta && S.meta.lastSite));
}

window.onSiteShot = async (b64, url, label, why, text) => {
  SHOT_ANSWERED = true;
  try {
    const name = label || String(url || "").replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    if (!b64) {
      sysSay(why === "nomatch" ? "مفيش حاجة على الصفحة بالاسم ده." : "معرفت أصوّر الصفحة.");
      diagAdd("shot", name || "", "الصورة طلعت فاضية: " + (why || ""), "");
      return;
    }
    const ask0 = PAGE_ASK;
    PAGE_ASK = "";
    // The site's own placeholder is not the page: ask for another capture once, then say so.
    if (/just a preview/i.test(String(text || ""))) {
      if (SHOT_RETRY < 1) {
        SHOT_RETRY++;
        const again = String(url || "").replace(/^https?:\/\//, "").replace(/\/.*$/, "");
        sysSay("بصوّر " + again + "…");
        try { window.Native.shotSite(url, again); } catch (e) {}
        return;
      }
      SHOT_RETRY = 0;
      sysSay("معرفت أصوّر الصفحة.");
      return;
    }
    SHOT_RETRY = 0;
    const shotId = await addShot(b64);
    // The model could not see the page before this: the picture and the page's own text go with
    // the turn, in a message he does not have to read back.
    const page = String(text || "").trim().slice(0, 3000);
    const ask = "دي صورة الصفحة " + (name || "") + (url ? " (" + url + ")" : "") + "." +
      (page ? " ونص الصفحة اللي اتقري منها: «" + page + "»." : " والنص اللي اتقري منها فاضي.") +
      (ask0 ? " سؤالي: " + ask0 + " — جاوبني من نص الصفحة والصورة نفسها، ولو حاجة مش موجودة فيها قول إنها مش موجودة."
            : " بص على الصورة وقول لي إيه اللي فيها في سطرين بالكتير.") +
      " ماتشرحش ليه الصورة شكلها كذا، وماتقولش إن الصورة ناقصة أو إن الصفحة لسه بتحمّل.";
    // What the model is told about the page is model input only: never stored, never drawn,
    // and never shown in the export as if he had typed it.
    const anchor = nid();
    const N = window.Native;
    if (shotId && typeof aiReply === "function") aiReply({ msgId: anchor, text: ask, context: ask, paged: true, threadId: S.thread || null, imgId: shotId });
    else sysSay("وصلت الصورة بس مش قادر أبعت المساعد يشوفها دلوقتي. جرّب تسألني عنها في رسالة لو محتاج.");
  } catch (e) {
    sysSay("معرفت أعرض الصورة.");
  }
};

/* "اشرح الدرس الأول" while a course page is open is a question about that page, not about
   JavaScript in general. The page is read and photographed, and the answer comes from it. */
const V_EXPLAIN = ["اشرح", "شرح", "فسر", "وضح", "لخص", "فهمني", "explain", "summarize", "summarise"];
const V_PAGEISH = ["الدرس", "درس", "الكورس", "كورس", "الصفحه", "الموقع", "المكتوب", "اللي قدامي", "المحتوي", "lesson", "course", "page"];

function pageExplainIntent(text) {
  const t = normIntent(text);
  if (!t) return false;
  return hasAnyOf(t, V_EXPLAIN) && hasAnyOf(t, V_PAGEISH);
}

function maybePageExplainNow(text) {
  try {
    if (!pageExplainIntent(text)) return false;
    const site = LAST_SITE || (S.meta && S.meta.lastSite) || "";
    const N = window.Native;
    if (!site) {
      // Nothing is open, so the answer can only be general, and it must say so.
      sysSay("مفيش صفحة مفتوحة عندي، فالشرح ده عام.");
      return false;
    }
    if (!N || !N.shotSite) {
      sysSay("الشرح هنا عام، مش من صفحتك.");
      return true;
    }
    if (typeof recordUserMessage === "function") recordUserMessage(text);
    try { const box = $("inp"); if (box) { box.value = ""; box.dispatchEvent(new Event("input", { bubbles: true })); } } catch (e) {}
    PAGE_ASK = text;
    sysSay("بقرا الصفحة اللي فاتحة عندي…");
    try { N.shotSite(/^https?:\/\//.test(site) ? site : "https://" + site, site); } catch (e) { PAGE_ASK = ""; }
    return true;
  } catch (e) { return false; }
}

let PAGE_ASK = "";   // the question the open page is being read to answer

let SHOT_ANSWERED = false;
let SHOT_RETRY = 0;
let SHOT_WAIT = 0;   // when the app asked "which site?", the next message may be the answer
let SHOT_SEQ = 0;    // a capture that never reports back must not leave him waiting in silence

function urlFromText(text) {
  const m = /https?:\/\/[^\s"'<>]+/i.exec(String(text || ""));
  return m ? m[0].replace(/[.,;:!?]+$/, "") : "";
}

function doShot(site, askText) {
  const host = String(site).replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  const url = /^https?:\/\//.test(site) ? site : "https://" + site;
  const N = window.Native;
  if (!N || !N.shotSite) {
    sysSay("التصوير بيشتغل في تطبيق الأندرويد.");
    return true;
  }
  if (askText) PAGE_ASK = askText;
  rememberSite(host);
  sysSay("بصوّر " + host + "…");
  const seq = ++SHOT_SEQ;
  setTimeout(() => {
    // Nothing came back at all: say which part failed instead of leaving it at "no picture arrived".
    if (seq === SHOT_SEQ && !SHOT_ANSWERED) {
      // A capture that says nothing is invisible: write the fact even when nothing came back.
      try { diagAdd("shot-timeout", host, "url=" + url + " no result from the hidden browser", ""); } catch (e) {}
      sysSay("معرفت أصوّر الصفحة.");
    }
  }, 50000);
  try { N.shotSite(url, host); }
  catch (e) { PAGE_ASK = ""; sysSay("معرفت أصوّر الصفحة."); }
  return true;
}

function maybeSiteShotNow(text) {
  try {
    if (!shotIntent(text)) return false;
    // A full link keeps its path: "افتح .../login وابعت صورة" photographs that page, not the root.
    const named = urlFromText(text) || (typeof siteFromText === "function" ? siteFromText(text) : "") || "";
    const site = named || LAST_SITE || (S.meta && S.meta.lastSite) || "";
    if (typeof recordUserMessage === "function") recordUserMessage(text);
    try { const box = $("inp"); if (box) { box.value = ""; box.dispatchEvent(new Event("input", { bubbles: true })); } } catch (e) {}
    if (!site) {
      SHOT_WAIT = now() + 180000;
      sysSay("أي موقع أصوّره؟");
      return true;
    }
    SHOT_WAIT = 0;
    return doShot(site, "");
  } catch (e) { return false; }
}

/* The app asked which site. If the next thing he sends is a site or a link, that is the answer —
   it must not be read as a sign-in request just because it is a URL. */
function maybeShotTarget(text) {
  try {
    if (!SHOT_WAIT || now() > SHOT_WAIT) return false;
    const t = String(text || "").trim();
    const url = (t.match(/https?:\/\/[^\s]+/) || [])[0] || "";
    const named = url || (typeof siteFromText === "function" ? siteFromText(t) : "");
    if (!named) return false;
    SHOT_WAIT = 0;
    if (typeof recordUserMessage === "function") recordUserMessage(text);
    try { const box = $("inp"); if (box) { box.value = ""; box.dispatchEvent(new Event("input", { bubbles: true })); } } catch (e) {}
    return doShot(named, "");
  } catch (e) { return false; }
}

/* Every site fact also tells the app which site it is working on. */
const _onSiteFact35 = window.onSiteFact;
window.onSiteFact = function (f) {
  try { rememberSite(String((f && f.detail) || "").split("|")[0]); } catch (e) {}
  return _onSiteFact35.apply(this, arguments);
};

/* The screenshot question is answered before the model is asked, in the same beat as sign-in. */
const _maybeSiteSignInNow35 = maybeSiteSignInNow;
maybeSiteSignInNow = function (text) {
  try { if (maybeShotTarget(text)) return true; } catch (e) {}
  try { if (maybePageExplainNow(text)) return true; } catch (e) {}
  try { if (maybeSiteShotNow(text)) return true; } catch (e) {}
  return _maybeSiteSignInNow35(text);
};

Object.assign(EN, {
  "بصوّر ": "Taking a picture of ",
  "📷 دي صورة ": "📷 This is a picture of ",
  "أنا مش شايف شاشتك": "I cannot see your screen",
  "أي موقع أصوّره؟": "Which site should I photograph?"
});

/* ---------- part36: an image, full screen ----------
   Any picture in the chat — one he sent, one the app took — opens on its own, can be pinched and
   panned, and closing it puts the conversation back exactly where it was. The chrome is the same
   brown and off-white as the rest of the app. */

const IV = { on: false, scale: 1, tx: 0, ty: 0, scroll: 0 };

/* Panning must never leave him staring at an empty screen: when zoomed in, the picture always
   covers the viewport, so the translation is clamped to its own edges. */
function ivClamp() {
  const w = (window.innerWidth || 1), h = (window.innerHeight || 1);
  if (IV.scale <= 1) { IV.scale = 1; IV.tx = 0; IV.ty = 0; return; }
  // The picture is letterboxed inside the viewport (object-fit: contain), so the edges that must
  // stay outside the screen are the picture's, not the viewport's.
  const img = document.getElementById("ivImg");
  const nw = (img && img.naturalWidth) || w, nh = (img && img.naturalHeight) || h;
  const fit = Math.min(w / nw, h / nh);
  const dw = nw * fit, dh = nh * fit;
  const ox = (w - dw) / 2, oy = (h - dh) / 2;
  const s = IV.scale;
  const maxX = -s * ox, minX = w - s * (ox + dw);
  const maxY = -s * oy, minY = h - s * (oy + dh);
  IV.tx = Math.min(maxX, Math.max(minX, IV.tx));
  IV.ty = Math.min(maxY, Math.max(minY, IV.ty));
}

function ivApply() {
  ivClamp();
  const img = document.getElementById("ivImg");
  if (img) img.style.transform = "translate(" + IV.tx + "px," + IV.ty + "px) scale(" + IV.scale + ")";
}

function ivStyle() {
  if (document.getElementById("ivStyle")) return;
  const st = document.createElement("style");
  st.id = "ivStyle";
  st.textContent = [
    "#imgView{position:fixed;inset:0;z-index:9998;background:#1a1310;display:none;overflow:hidden;touch-action:none;overscroll-behavior:contain}",
    "#imgView.on{display:block}",
    "#imgView #ivImg{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:contain;transform-origin:0 0;will-change:transform}",
    "#imgView .ivx{position:absolute;top:12px;inset-inline-end:12px;width:44px;height:44px;border-radius:50%;background:#ffffff26;color:#fff;border:0;font-size:18px;display:grid;place-items:center;z-index:2}",
    "#imgView .ivh{position:absolute;bottom:12px;inset-inline:0;text-align:center;color:#ffffff8c;font-size:12px;z-index:2}"
  ].join("");
  document.head.appendChild(st);
}

function ivBox() {
  let el = document.getElementById("imgView");
  if (el) return el;
  ivStyle();
  el = document.createElement("div");
  el.id = "imgView";
  el.innerHTML = '<img id="ivImg" alt=""><button class="ivx" id="ivClose" aria-label="إغلاق">✕</button>';
  document.body.appendChild(el);
  el.querySelector("#ivClose").onclick = () => closeImage();
  el.addEventListener("click", (e) => { if (e.target === el) closeImage(); });
  let pinch0 = 0, scale0 = 1, mid0 = { x: 0, y: 0 }, pan0 = null, downY = 0, downT = 0, lastTap = 0;
  el.addEventListener("touchstart", (e) => {
    if (e.touches.length === 2) {
      const a = e.touches[0], b = e.touches[1];
      pinch0 = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1;
      scale0 = IV.scale;
      mid0 = { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 };
    } else if (e.touches.length === 1) {
      pan0 = { x: e.touches[0].clientX - IV.tx, y: e.touches[0].clientY - IV.ty };
      downY = e.touches[0].clientY; downT = Date.now();
    }
  }, { passive: true });
  el.addEventListener("touchmove", (e) => {
    if (e.touches.length === 2 && pinch0) {
      const a = e.touches[0], b = e.touches[1];
      const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1;
      const s = Math.min(6, Math.max(1, scale0 * (d / pinch0)));
      const k = s / IV.scale;
      IV.tx = mid0.x - k * (mid0.x - IV.tx);
      IV.ty = mid0.y - k * (mid0.y - IV.ty);
      IV.scale = s;
      ivApply();
      e.preventDefault();
    } else if (e.touches.length === 1 && pan0 && IV.scale > 1) {
      IV.tx = e.touches[0].clientX - pan0.x;
      IV.ty = e.touches[0].clientY - pan0.y;
      ivApply();
      e.preventDefault();
    }
  }, { passive: false });
  el.addEventListener("touchend", (e) => {
    const one = e.changedTouches && e.changedTouches[0];
    const wasPinch = pinch0 > 0;
    if (e.touches.length === 0) {
      pinch0 = 0;
      if (IV.scale <= 1.02) { IV.scale = 1; IV.tx = 0; IV.ty = 0; ivApply(); }
      if (!wasPinch && one && IV.scale === 1) {
        const dy = one.clientY - downY;
        const dt = Date.now() - downT;
        if (dy > 110 && dt < 600) { closeImage(); return; }
        if (dt < 260 && Math.abs(dy) < 12) {
          const t = Date.now();
          if (t - lastTap < 300) {
            const k = IV.scale === 1 ? 2.5 : 1;
            IV.tx = k === 1 ? 0 : one.clientX - k * one.clientX;
            IV.ty = k === 1 ? 0 : one.clientY - k * one.clientY;
            IV.scale = k;
            ivApply();
          }
          lastTap = t;
        }
      }
      pan0 = null;
    }
  }, { passive: true });
  el.addEventListener("wheel", (e) => {
    e.preventDefault();
    const k = Math.min(6, Math.max(1, IV.scale * (e.deltaY < 0 ? 1.15 : 0.87)));
    const r = k / IV.scale;
    IV.tx = e.clientX - r * (e.clientX - IV.tx);
    IV.ty = e.clientY - r * (e.clientY - IV.ty);
    IV.scale = k;
    if (IV.scale === 1) { IV.tx = 0; IV.ty = 0; }
    ivApply();
  }, { passive: false });
  return el;
}


/* An image he can keep: the picture is fetched and handed to the phone's own download, and if the
   fetch is refused the address is opened instead of doing nothing. */
function ivSaveBtn(el, m) {
  try {
    let b = el.querySelector(".ivsave");
    if (!b) {
      b = document.createElement("button");
      b.type = "button"; b.className = "ivsave"; b.textContent = "⤓ حفظ الصورة";
      el.appendChild(b);
    }
    b.onclick = (e) => { e.stopPropagation(); saveImage(m); };
  } catch (e) {}
}
async function saveImage(m) {
  const src = (m && m.media && (m.media.url || m.media.thumb)) || "";
  if (!src) { toast("الصورة مش متاحة"); return; }
  const name = "aybo-" + new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-") + ".jpg";
  try {
    const r = await fetch(src);
    const blob = await r.blob();
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => { try { URL.revokeObjectURL(href); } catch (e) {} }, 4000);
    toast("اتحفظت على التليفون");
  } catch (e) {
    try { window.open(src, "_blank"); } catch (x) {}
  }
}
/* A picture whose file is no longer there says so, instead of showing a broken frame. */
window.imgGone = function (el) {
  try {
    const d = document.createElement("div");
    d.className = "imgone";
    d.textContent = "الصورة مش متاحة دلوقتي";
    if (el && el.replaceWith) el.replaceWith(d);
  } catch (e) {}
};

async function openImage(mid) {
  const el = ivBox();
  const list = document.getElementById("list");
  IV.scroll = list ? list.scrollTop : 0;
  IV.on = true; IV.scale = 1; IV.tx = 0; IV.ty = 0;
  const m = (S.msgs || []).find((x) => x.id === mid) || null;
  const img = document.getElementById("ivImg");
  if (img) { img.src = (m && m.media && (m.media.thumb || m.media.url)) || ""; ivApply(); }
  el.classList.add("on");
  ivSaveBtn(el, m);
  // The thumbnail opens instantly; the full picture replaces it as soon as it is read.
  try {
    const blob = await idb.get(mid);
    if (blob && IV.on && img) {
      const url = URL.createObjectURL(blob);
      img.onload = () => { try { URL.revokeObjectURL(url); } catch (e) {} };
      img.src = url;
    }
  } catch (e) {}
}

function closeImage() {
  const el = document.getElementById("imgView");
  if (el) el.classList.remove("on");
  IV.on = false; IV.scale = 1; IV.tx = 0; IV.ty = 0;
  const list = document.getElementById("list");
  if (list) list.scrollTop = IV.scroll;
}

/* Any picture bubble, old or new, not just the last one. */
document.addEventListener("click", (ev) => {
  const t = ev.target;
  const im = t && t.closest ? t.closest("img.ph[data-mid], .thumbs img[data-mid]") : null;
  if (!im) return;
  ev.preventDefault();
  ev.stopPropagation();
  openImage(im.getAttribute("data-mid"));
}, true);

document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && IV.on) closeImage(); });

Object.assign(EN, { "إغلاق": "Close" });

/* ---------- part37: page actions ----------
   Until now the app could read a page and photograph it, but not act on it: "دوس على ابدأ" was
   answered with words. One hidden browser now stays open while a short list of steps runs, in
   order, and every step reports what actually happened. A missing element is one sentence, never
   silence, and an instruction with four steps is one turn, not four. */

const PG = { on: false, seq: 0, steps: [], i: 0, shot: false, ask: "", url: "", label: "", text: "", els: "", title: "", timer: 0, src: "", log: [], dead: null, done: null };

const PG_V = {
  open: ["افتح", "روح", "ادخل", "open", "visit", "go to"],
  click: ["دوس", "اضغط", "اختار", "اختر", "click", "press", "tap"],
  type: ["اكتب", "type", "fill"],
  press: ["ابعت", "ارسال", "إرسال", "submit", "سجل", "sign in", "login", "enter"],
  scroll: ["انزل", "اطلع", "scroll", "نزل"],
  back: ["ارجع", "رجوع", "back"],
  wait: ["استنى", "انتظر", "wait"],
  find: ["دور على", "دور", "فين", "لاقي", "هات لي", "find"],
  shot: ["صورة", "صور", "سكرين", "screenshot", "capture"]
};

/* One instruction, several clauses: "افتح ... ودوس على ابدأ وابعت صورة". */
function pgClauses(text) {
  return String(text || "")
    .split(/\s+و(?=[\u0600-\u06FF])|\s+ثم\s+|\s+بعدين\s+|\s+بعد كده\s+|[,،\n]+/g)
    .map((s) => s.trim())
    .filter(Boolean);
}

/* The name he used for the element, without the verb or the filler around it. */
function pgTarget(clause) {
  let s = String(clause || "");
  s = s.replace(/(?:^|\s)(?:دوس(?:ي)?|اضغط(?:ي)?|اختار|اختر|click|press|tap|كليك|استنى|انتظر|wait)(?=\s|$)/i, " ");
  s = s.replace(/^\s*(?:علي|على|علا|في|فوق|on|the|at)\s+/i, " ");
  s = s.replace(/^["'«»\u201c\u201d]+|["'«»\u201c\u201d]+$/g, "").replace(/[.،,!؟?]+$/g, "").trim();
  return s.slice(0, 60);
}

function pgTypeStep(clause) {
  const s = String(clause || "").replace(/^\s*(?:اكتب(?:ي)?|type|fill)\s*/i, "").trim();
  let field = "", value = "";
  let m = /^["'«]?(.+?)["'»]?\s+(?:في|in|جوه|داخل)\s+(.+)$/i.exec(s);
  if (m) { value = m[1].trim(); field = m[2].trim(); }
  if (!value) {
    m = /^(?:في|in|جوه|داخل)\s+(.+?)\s*[:=]\s*(.+)$/i.exec(s);
    if (m) { field = m[1].trim(); value = m[2].trim(); }
  }
  if (!value) {
    m = /^(?:في|in)\s+(.+)\s+(\S+)$/.exec(s);
    if (m && /[@.]|^[\w.+-]+$/.test(m[2])) { field = m[1].trim(); value = m[2].trim(); }
  }
  if (!value && !field) value = s;
  if (!value) return null;
  return { a: "type", field: field, value: value };
}

function pgStepOf(clause) {
  const t = normIntent(clause);
  if (!t) return null;
  if (hasAnyOf(t, PG_V.back)) return { a: "back" };
  if (hasAnyOf(t, PG_V.scroll)) return { a: "scroll", dir: /فوق|up|اطلع/.test(t) ? "up" : "down" };
  if (hasAnyOf(t, PG_V.open)) {
    const u = urlFromText(clause) || (typeof siteFromText === "function" ? siteFromText(clause) : "");
    if (u) return { a: "open", url: u };
  }
  if (hasAnyOf(t, PG_V.type)) { const st = pgTypeStep(clause); if (st) return st; }
  if (hasAnyOf(t, PG_V.click)) { const n = pgTarget(clause); if (n) return { a: "click", text: n }; }
  if (hasAnyOf(t, PG_V.find)) { const n = pgTarget(clause.replace(/^.*?(?:دور على|دور|فين|لاقي|هات لي|find)(?=\s|$)/i, " ")); if (n) return { a: "find", text: n }; }
  if (hasAnyOf(t, PG_V.wait)) { const n = pgTarget(clause); if (n) return { a: "wait", text: n }; }
  if (hasAnyOf(t, PG_V.press)) return { a: "press" };
  return null;
}

function pgSend(seq, cmd, arg) {
  const N = window.Native;
  if (!N || !N.pageCmd) { PG.on = false; clearTimeout(PG.timer); sysSay("التحكم في الصفحة محتاج تحديث التطبيق."); return; }
  try { N.pageCmd(cmd, String(arg == null ? "" : arg)); }
  catch (e) { PG.on = false; clearTimeout(PG.timer); sysSay("معرفت أكمل على الصفحة."); }
}

/* What the task is, where it is in it, what it expected and what it actually saw. The model reads
   this on every turn, so it knows why it is clicking rather than clicking blind. */
function pgPlanStart(label, steps, ask) {
  PG.plan = {
    goal: String(ask || label || "خطوات على الصفحة").slice(0, 200),
    steps: steps.map((x) => x.a + (x.text ? " «" + String(x.text).slice(0, 40) + "»" : "") + (x.url ? " " + x.url : "")),
    i: 0, expect: "", saw: "", at: now()
  };
}
function pgPlanNote(expect, saw) {
  try {
    if (!PG.plan) return;
    PG.plan.expect = String(expect || "").slice(0, 160);
    PG.plan.saw = String(saw || "").slice(0, 160);
    PG.plan.i = PG.i;
  } catch (e) {}
}
function pagePlanContext() {
  try {
    const p = PG && PG.plan;
    if (!p) return "";
    return "[خطة التصفح — الهدف: " + p.goal + ". الخطوات: " + p.steps.join(" ثم ") +
      ". الخطوة الحالية: " + (p.i + 1) + " من " + p.steps.length +
      (p.expect ? ". المتوقع: " + p.expect : "") + (p.saw ? ". اللي حصل: " + p.saw : "") + "]";
  } catch (e) { return ""; }
}

function pgStep(seq) {
  if (seq !== PG.seq || !PG.on) return;
  if (PG.i >= PG.steps.length) { if (PG.shot) { pgSend(seq, "shot", ""); return; } pgDone(seq); return; }
  const st = PG.steps[PG.i++];
  if (st.a === "type") pgSend(seq, "type", JSON.stringify({ field: st.field || "", value: st.value || "" }));
  else if (st.a === "scroll") pgSend(seq, "scroll", st.dir || "down");
  else if (st.a === "wait") pgSend(seq, "wait", st.text || "");
  else if (st.a === "find") pgSend(seq, "find", st.text || "");
  else if (st.a === "back") pgSend(seq, "back", "");
  else if (st.a === "press") pgSend(seq, "press", "");
  else if (st.a === "click") pgSend(seq, "click", st.text || "");
  else if (st.a === "open") pgSend(seq, "open", st.url || "");
  else pgStep(seq);
}

/* What the model sees after the steps: the page it ended on, its controls, and what was asked.
   Model input only, never a bubble and never in the export. */
function pgContext() {
  const bits = ["دي صفحة " + (PG.label || PG.url) + (PG.url ? " (" + PG.url + ")" : "") + "."];
  if (PG.els) bits.push("العناصر اللي تقدر تدوس عليها: " + PG.els.replace(/\n/g, " | ").slice(0, 1200) + ".");
  if (PG.text) bits.push("ونص الصفحة: «" + PG.text.slice(0, 2500) + "».");
  if (PG.ask) bits.push("سؤالي: " + PG.ask + ".");
  if (PG.log.length) bits.push("الخطوات اللي التطبيق نفّذها فعلًا على الصفحة: " + PG.log.join("، ") + ".");
  bits.push("ماتقولش إنك عملت أي خطوة مش في اللستة دي، وماتقولش إن حاجة ظهرت إلا لو الصفحة نفسها فيها.");
  bits.push("قول لي في سطر أو سطرين النتيجة، من غير ما تحكي خطوات.");
  return bits.join(" ");
}

function pgDone(seq) {
  PG.on = false; clearTimeout(PG.timer);
  const ctx = pgContext();
  try {
    if (typeof aiReply === "function") aiReply({ msgId: nid(), text: ctx, context: ctx, paged: true, threadId: S.thread || null });
    else sysSay("خلصت الخطوات.");
  } catch (e) { sysSay("خلصت الخطوات."); }
}

function pgShow(shot, href, title, text) {
  PG.on = false; clearTimeout(PG.timer);
  try { diagAdd("shot-end", PG.label || "", "ok=" + (shot ? "1" : "0") + " url=" + (href || PG.url) + " textlen=" + String(text || "").length, ""); } catch (e) {}
  if (!shot) { pgDone(PG.seq); return; }
  try { window.onSiteShot(shot, href || PG.url, PG.label, "", text || PG.text || ""); }
  catch (e) { sysSay("وصلت لآخر خطوة بس مش قادر أعرض الصورة."); }
}

window.onPageResult = function (cmd, ok, why, href, title, text, els, shot) {
  try {
    if (!PG.on) return;
    if (text) PG.text = text;
    if (els) PG.els = els;
    if (href) PG.url = href;
    if (cmd === "shot") {
      const first = String(shot || "").split("\u0001")[0];
      if (ok && first) { pgShow(first, href, title, text); }
      else if (text) {
        // No picture is not no answer: the page's words and controls already came back, so the
        // turn carries on with what the page says instead of ending in an apology.
        PG.log.push("shot: مفيش صورة");
        sysSay("مقدرتش أصوّر — دي قراية الصفحة");
        pgStep(PG.seq);
      } else { PG.on = false; clearTimeout(PG.timer); sysSay("معرفت أصوّر الصفحة."); }
      return;
    }
    if (!ok) {
      PG.on = false; clearTimeout(PG.timer);
      // Nothing was done, so nothing may be reported as done: the model is not asked this turn.
      PG.dead = { text: PG.src, why: String(why || ""), ts: now() };
      sysSay(why || "الخطوة مكمّلتش.");
      return;
    }
    PG.log.push(cmd + (cmd === "click" ? " «" + String(why || "") + "»" : ""));
    try { if (els) diagAdd("els", normHost(href || PG.url || ""), String(els).slice(0, 600), ""); } catch (e) {}
    pgPlanNote("الصفحة تتغير أو العنصر يستجيب", cmd + " → " + String(href || "").replace(/^https?:\/\//, "").slice(0, 80));
    pgStep(PG.seq);
  } catch (e) { PG.on = false; }
};

function pgRun(steps, shot, ask, url, label, src) {
  PG.on = true; PG.seq++; PG.steps = steps; PG.i = 0; PG.shot = !!shot;
  PG.ask = ask || ""; PG.url = url || ""; PG.label = label || ""; PG.text = ""; PG.els = "";
  PG.src = String(src || "").trim(); PG.log = []; PG.dead = null;
  // The plan is written before the first click, so every later turn can see where it is and why.
  pgPlanStart(label, steps, ask);
  const seq = PG.seq;
  clearTimeout(PG.timer);
  PG.timer = setTimeout(function () {
    if (seq === PG.seq && PG.on) { PG.on = false; try { window.Native.pageCmd("close", ""); } catch (e) {} sysSay("الصفحة ماردّتش."); }
  }, 90000);
  pgStep(seq);
}

/* Where page work runs. On: the instruction goes to the backend, whose browser path renders the
   page, clicks a real button and checks that the page changed -- the same machinery the bot uses.
   Off: the hidden browser on the phone does it, exactly as before. Either way the app only sends
   the words and shows what comes back. */
function hostOfText(text) {
  try { const m = /(?:https?:\/\/)?((?:[a-z0-9-]+\.)+[a-z]{2,})/i.exec(String(text || "")); return m ? m[1].toLowerCase() : ""; } catch (e) { return ""; }
}
/* A site the server could not open is remembered as one the phone must handle, so the next
   attempt does not waste a turn discovering the same thing. */
function deviceOnly(host) {
  try { const m = (S.meta && S.meta.settings && S.meta.settings.deviceOnly) || {}; return !!(host && m[host]); } catch (e) { return false; }
}
async function markDeviceOnly(host) {
  try {
    if (!host) return;
    const m = { ...((S.meta && S.meta.settings && S.meta.settings.deviceOnly) || {}) };
    m[host] = now();
    await saveMeta({ settings: { ...settings(), deviceOnly: m } });
  } catch (e) {}
}

function serverPagesOn() {
  // Server-side browsing is how it works from the first launch; the switch is only an escape
  // hatch to turn it off, never something he has to find and enable.
  try { return !(S.meta && S.meta.settings && S.meta.settings.serverPages === false); } catch (e) { return true; }
}

/* "دوس على ابدأ": an action on the page, executed rather than described. */
function maybePageActNow(text, force) {
  try {
    const t = normIntent(text);
    if (!t) return false;
    const N = window.Native;
    if (!N || !N.pageCmd) return false;
    // The server path owns page work unless it is switched off, or it just refused and this is
    // the second attempt (force), which is the only way back to the on-device loop.
    let actHost = "";
    try { actHost = hostOfText(text) || normHost((typeof PG !== "undefined" && PG && PG.url) || ""); } catch (e) {}
    if (!force && serverPagesOn() && !deviceOnly(actHost)) return false;
    // A sign-in request with no element named belongs to the vault path. "دوس على تسجيل الدخول"
    // names the element, so it is an action even though it says sign-in.
    const named = hasAnyOf(t, PG_V.click) || hasAnyOf(t, PG_V.type);
    if (!named && typeof signInIntent === "function" && signInIntent(text)) return false;
    const actish = ["click", "type", "press", "scroll", "back", "wait", "open", "find"].some(function (k) { return hasAnyOf(t, PG_V[k]); });
    if (!actish) return false;
    const steps = [];
    let shot = false, ask = "", site = "";
    const clauses = pgClauses(text);
    for (let i = 0; i < clauses.length; i++) {
      const c = clauses[i];
      const ct = normIntent(c);
      const isShot = hasAnyOf(ct, PG_V.shot);
      const st = pgStepOf(c);
      if (isShot) shot = true;
      // "ابعت صورة" is a picture, not a submit: the shot word wins over the press verb.
      if (st && !(isShot && st.a === "press")) { if (st.a === "open") site = st.url; steps.push(st); }
      else if (!isShot) ask += (ask ? " " : "") + c;
    }
    // "ابعت صورة" alone is a photograph, not an action: the older path owns it.
    if (!steps.length) return false;
    const last = LAST_SITE || (S.meta && S.meta.lastSite) || "";
    const target = site || last;
    if (!steps.some(function (s) { return s.a === "open"; })) {
      if (!target) { sysSay("أي موقع أشتغل عليه؟"); return true; }
      steps.unshift({ a: "open", url: target });
    }
    if (typeof recordUserMessage === "function") recordUserMessage(text);
    try { const box = $("inp"); if (box) { box.value = ""; box.dispatchEvent(new Event("input", { bubbles: true })); } } catch (e) {}
    const host = String(target || "").replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    rememberSite(host);
    pgRun(steps, shot, ask, target, host, text);
    return true;
  } catch (e) { return false; }
}

const _maybeSiteSignInNow37 = (typeof maybeSiteSignInNow === "function") ? maybeSiteSignInNow : function () { return false; };
maybeSiteSignInNow = function (text) {
  try { if (maybePageActNow(text)) return true; } catch (e) {}
  return _maybeSiteSignInNow37(text);
};

/* ---------- part38: the old hidden context lines, removed once ----------
   Every page capture used to be written into his history as a message from him: the page text and
   the instruction, marked hidden so the app never drew it. The export did draw it, so his own
   transcript said he had written the app's words. This deletes exactly those records — role user,
   hidden, carrying the page-text block — once per account, and touches nothing else. */

const CTX_CLEAN = 1;

async function cleanHiddenContextOnce() {
  try {
    if (!S.db || !S.uid) return;
    if (Number((S.meta && S.meta.ctxClean) || 0) >= CTX_CLEAN) return;
    let gone = [];
    try {
      const docs = await getDocs(msgsCol());
      docs.forEach((d) => {
        const m = d.data() || {};
        if (m.role !== "user" || m.hidden !== true) return;
        const t = String(m.text || "");
        if (!/دي صورة الصفحة|ونص الصفحة اللي اتقري منها|والنص اللي اتقري منها فاضي/.test(t)) return;
        gone.push(d.id);
      });
    } catch (e) { return; }   // no read: try again on the next open, nothing is marked done
    let removed = 0;
    for (let i = 0; i < gone.length; i++) {
      try { await deleteDoc(doc(S.db, ...msgPath(), "messages", gone[i])); removed++; } catch (e) {}
    }
    if (removed) {
      const ids = new Set(gone);
      S.msgs = S.msgs.filter((m) => !ids.has(m.id));
      try { render(); } catch (e) {}
    }
    S.meta = { ...S.meta, ctxClean: CTX_CLEAN };
    try { await setDoc(doc(S.db, ...msgPath()), { ctxClean: CTX_CLEAN }, { merge: true }); } catch (e) {}
    diagAdd("cleanup", "hidden-context", "شال " + removed + " من " + gone.length, "");
    // One line, and only when something was actually removed: his history changed under him.
    if (removed) sysSay("شلت " + removed + " رسالة قديمة كانت متسجلة باسمك من غير ما تكتبها.");
  } catch (e) {
    diagAdd("cleanup", "hidden-context", "فشل: " + String((e && e.message) || e).slice(0, 120), "");
  }
}


/* ---------- part39: the sign-in verdict, from the page itself ----------
   After a sign-in submit the app used to say only that the button was pressed («دوست دخول على X.»),
   which says nothing about whether he is in, and the model filled that gap with a hedge («تمت
   محاولة تسجيل الدخول… وفي انتظار تأكيد النظام»). The app now checks the page it landed on and
   says the verdict: signed in, not signed in, or honestly unknown.

   Two rules keep the verdict honest:
   - if the sign-in path itself reports a verdict, that one wins and this check stands down;
   - "not signed in" needs a login route to say it. A page with real content that is neither a
     login route nor a known signed-in route is «مش عارف», because a wrong "failed" makes him act
     on something that is not true. */

const PGV = { on: false, host: "", url: "", timer: 0, native: null, said: null };
const VERDICT_KINDS = ["signedin", "needslogin", "unknown", "otherfactor"];

function verdictOf(url, text, els) {
  const r = routeVerdict(url || "");
  const pw = /(^|\n)\s*password:/i.test(String(els || ""));
  const len = String(text || "").length;
  const content = len >= 250;
  // A login route that is still asking is the only strong "not signed in".
  if (r.login && (pw || !content)) return "needslogin";
  // A chooser that still offers sign-in is not a signed-in page, whatever the route says.
  const chooser = /(Where would you like to go|تسجيل الدخول للتعلم|Go to Learning Login|اختر|اختار)/i.test(String(text || ""));
  if (chooser) return "unknown";
  // Positive evidence only: no password field, real content, and a route the app knows is
  // behind a login. Anything less is "not sure", never success.
  if (!pw && content && r.auth) return "signedin";
  return "unknown";
}

function verdictLine(host, kind) {
  const h = host || "الموقع";
  if (kind === "signedin") return "الدخول على " + h + " شغال.";
  if (kind === "needslogin") return "الدخول على " + h + " مانجحش.";
  return "مش عارف الدخول على " + h + " نجح ولا لأ.";
}

function sayVerdict(host, kind, seen) {
  const line = verdictLine(host, kind);
  PGV.said = { host: host, kind: kind, at: now() };
  try { diagAdd(kind, host, String(seen || "").slice(0, 400), line); } catch (e) {}
  try { siteFactRemember(host, kind, String(seen || "").slice(0, 300)); } catch (e) {}
  try { sysSay(line); } catch (e) {}
  return line;
}

/* Ask the page itself, once, instead of leaving the model to guess. */
function verifySignIn(host, url) {
  const N = window.Native;
  if (!N || !N.pageCmd) return false;
  const target = url && /^https?:\/\//.test(url) ? url : ("https://" + String(host || "").replace(/^https?:\/\//, "") + (url && !/^https?:/.test(url) ? url : ""));
  PGV.on = true; PGV.host = host || ""; PGV.url = target; PGV.native = null;
  clearTimeout(PGV.timer);
  PGV.timer = setTimeout(function () {
    if (PGV.on) { PGV.on = false; sayVerdict(PGV.host, "unknown", "الصفحة ماردّتش على الفحص"); }
  }, 40000);
  // Give the sign-in path its own verdict first: a fresh load without that context can read a
  // working sign-in as a failure, and a wrong "failed" is the worst answer here.
  try { setTimeout(function () { try { if (PGV.on && !(PGV.native && PGV.native.host === PGV.host)) N.pageCmd("open", target); } catch (e) {} }, 2500); } catch (e) { PGV.on = false; return false; }
  return true;
}

/* A submit is not a verdict: the page is read before anything is said about the sign-in. */
const _onSiteFact39 = window.onSiteFact;
window.onSiteFact = function (f) {
  try {
    const kind = String((f && f.kind) || "");
    const detail = String((f && f.detail) || "");
    const host = detail.split("|")[0].replace(/^www\./, "").trim();
    if (kind === "submitted") {
      const e = evidence(detail);
      const path = factParts(detail).path || "";
      if (verifySignIn(host, e.kv.url || path)) return;
    }
    if (VERDICT_KINDS.indexOf(kind) >= 0) {
      // The sign-in path answered for itself: its verdict wins, and this check stands down.
      PGV.native = { host: host, kind: kind, at: now() };
      if (PGV.on) {
        PGV.on = false; clearTimeout(PGV.timer);
        try { window.Native.pageCmd("close", ""); } catch (e) {}
      }
      if (PGV.said && PGV.said.host === host && PGV.said.kind === kind && now() - PGV.said.at < 45000) return;
    }
  } catch (err) {}
  return _onSiteFact39.apply(this, arguments);
};

const _onPageResult39 = window.onPageResult;
window.onPageResult = function (cmd, ok, why, href, title, text, els, shot) {
  try {
    if (PGV.on && !PG.on) {
      PGV.on = false; clearTimeout(PGV.timer);
      // A verdict from the sign-in path arrived while this page was loading: it is the authority.
      if (PGV.native && PGV.native.host === PGV.host && now() - PGV.native.at < 60000) {
        try { window.Native.pageCmd("close", ""); } catch (e) {}
        return;
      }
      if (cmd === "open") {
        const pw = /(^|\n)\s*password:/i.test(String(els || ""));
        const seen = "url=" + (href || "") + " title=" + (title || "") + " pw=" + (pw ? "1" : "0") + " len=" + String(text || "").length + (ok ? "" : " why=" + why);
        sayVerdict(PGV.host, ok ? verdictOf(href, text, els) : "unknown", seen);
        try { window.Native.pageCmd("close", ""); } catch (e) {}
      }
      return;
    }
  } catch (e) {}
  return _onPageResult39.apply(this, arguments);
};

/* Every capture attempt reports itself here, before anything is drawn, so a failure can never be
   invisible again. */
window.onDiag = function (kind, detail) {
  try { diagAdd(String(kind || "diag"), "", String(detail || "").slice(0, 300), ""); } catch (e) {}
  try { watchFailure(String(kind || ""), String(detail || "")); } catch (e) {}
};

/* ---------- self-improvement: it proposes, he decides ----------
   The same failure coming back is not something to hide or to patch silently. It is classified,
   counted, and said out loud once in his words with the evidence behind it. What becomes how the
   app works is his call: nothing here rewrites a rule on its own, and nothing claims an
   improvement worked before a case proves it. */
const FAIL_KINDS = {
  "cap-blank": "capture",
  "cap-reject": "capture",
  "cap-retry": "capture-slow",
  "click-same": "click",
  "click-nav-fail": "click"
};
function failureClass(kind) { return FAIL_KINDS[String(kind || "")] || ""; }
function proposalLine(kind, host, n) {
  const k = failureClass(kind);
  const where = host ? " على " + host : "";
  const times = " (" + n + " مرات)";
  if (k === "capture") return "بيتكرر إني مش بعرف أصوّر الصفحة" + where + times + ". عايز أجرّب أستنى الصفحة تهدى قبل التصوير وأصوّر على شرايح أصغر.";
  if (k === "capture-slow") return "التصوير" + where + " محتاج أكتر من محاولة" + times + ". عايز أطوّل وقت الاستنى قبل المحاولة التانية.";
  if (k === "click") return "بدوس على الزرار" + where + " والصفحة مابتتغيرش" + times + ". عايز أروح لرابط الزرار نفسه بدل الدوسة، وأشوف الأول أنهي عنصر بالظبط.";
  return "";
}
function watchFailure(kind, detail) {
  const k = failureClass(kind);
  if (!k) return;
  let host = "";
  try { host = new URL((typeof PG !== "undefined" && PG && PG.url) || "").hostname; } catch (e) {}
  const key = k + "|" + host;
  const at = now();
  S.fails = S.fails || (S.meta && S.meta.fails) || {};
  const rec = S.fails[key] || { n: 0, at: 0, told: 0 };
  rec.n++; rec.at = at; S.fails[key] = rec;
  // Said once, and not again for a day: a proposal he ignored is not repeated at him.
  if (rec.n >= 3 && at - (rec.told || 0) > 86400000) {
    rec.told = at;
    try { saveMeta({ fails: S.fails }); } catch (e) {}
    const line = proposalLine(kind, host, rec.n);
    if (line) { try { aiSay(line); } catch (e) {} }
  }
}

/* ---------- part40: the app acts, and says what it did ----------
   The model kept answering action commands with advice («دوس على زرار Login في الصفحة») instead of
   the app doing them. An action command is now executed by the app and answered by the app, in one
   short line, and the model is not asked about that turn at all. It is left for the one thing it is
   better at: words that are not an action.

   A miss is evidence: a click that finds nothing reports how many elements the page actually had
   and the first ten labels, in the log, and asks for the export when the page showed nothing. */

/* "دخل على X" is a click too, in his words, even though "سجل دخول" is a sign-in request. */
const _pgStepOf40 = pgStepOf;
pgStepOf = function (clause) {
  const t = normIntent(clause);
  if (t && /(^|\s)دخل\s+(علي|على|في)\s/.test(t)) {
    const n = pgTarget(clause.replace(/(^|\s)دخل(?=\s+(علي|على|في)\s)/, " "));
    if (n) return { a: "click", text: n };
  }
  return _pgStepOf40(clause);
};

/* The page's own controls, when he asks what is on it. */
function pgElementsIntent(text) {
  const t = normIntent(text);
  if (!t) return false;
  // "دوس على الزرار اللي مش موجود" is a click, not a question about the page.
  if (hasAnyOf(t, PG_V.click) || hasAnyOf(t, PG_V.type)) return false;
  return hasAnyOf(t, ["الازرار", "ازرار", "الزرار", "زرار", "العناصر", "عناصر", "buttons", "elements"]) &&
    hasAnyOf(t, ["الموجوده", "الموجود", "اللي في الموقع", "في الموقع", "علي الصفحه", "على الصفحه", "عندك", "ايه", "إيه", "قول لي", "وريني", "on the page", "available"]);
}

const PGE = { on: false, host: "", timer: 0 };

function pgElementsNow(text) {
  const N = window.Native;
  const last = LAST_SITE || (S.meta && S.meta.lastSite) || "";
  if (!N || !N.pageCmd || !last) { sysSay("أي موقع أشتغل عليه؟"); return true; }
  if (typeof recordUserMessage === "function") recordUserMessage(text);
  try { const box = $("inp"); if (box) { box.value = ""; box.dispatchEvent(new Event("input", { bubbles: true })); } } catch (e) {}
  PGE.on = true; PGE.host = String(last).replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  clearTimeout(PGE.timer);
  PGE.timer = setTimeout(function () { if (PGE.on) { PGE.on = false; sysSay("الصفحة ماردّتش."); } }, 45000);
  try { N.pageCmd("open", last); } catch (e) { PGE.on = false; sysSay("معرفت أفتح الصفحة."); }
  return true;
}

function pgElementsLine(els) {
  const rows = String(els || "").split("\n").map((x) => x.trim()).filter(Boolean);
  if (!rows.length) return "";
  const seen = {};
  const keep = [];
  for (const r of rows) {
    const label = r.replace(/^[a-z]+:\s*/i, "").trim();
    if (!label || seen[label.toLowerCase()]) continue;
    seen[label.toLowerCase()] = 1;
    keep.push("«" + label.slice(0, 40) + "»");
    if (keep.length >= 8) break;
  }
  return keep.length ? "اللي على الصفحة: " + keep.join("، ") + "." : "";
}

/* One short line for what the app did. No steps, no reasons. */
function pgResultLine() {
  const did = (PG.log || []).filter(Boolean);
  const title = String(PG.title || "").trim();
  if (!did.length) return "مفيش حاجة اتعملت على الصفحة.";
  // The last thing it did is the answer: the steps before it are how it got there.
  const last = did[did.length - 1];
  const line = last.replace(/^click «([\s\S]*)»$/, "دوست على «$1»")
    .replace(/^open$/, "فتحت الصفحة")
    .replace(/^type$/, "كتبت في الخانة")
    .replace(/^press$/, "دوست على زرار الإرسال")
    .replace(/^find «([\s\S]*)»$/, "نزلت لحد «$1»");
  return line + (title ? ". الصفحة دلوقتي «" + title.slice(0, 40) + "»." : ".");
}

/* The app answers its own action turns: the model is not asked about them. */
pgDone = function (seq) {
  PG.on = false; clearTimeout(PG.timer);
  PG.done = { text: PG.src, at: now() };
  try { sysSay(pgResultLine()); } catch (e) {}
};

pgShow = function (shot, href, title, text) {
  PG.on = false; clearTimeout(PG.timer);
  PG.done = { text: PG.src, at: now() };
  if (title) PG.title = title;
  if (!shot) { try { sysSay(pgResultLine()); } catch (e) {} return; }
  addShot(shot).then(function () { try { sysSay(pgResultLine()); } catch (e) {} })
    .catch(function () { try { sysSay("وصلت لآخر خطوة بس مش قادر أعرض الصورة."); } catch (e) {} });
};

/* The failure branch, with what the page actually had. */
const _onPageResult40 = window.onPageResult;
window.onPageResult = function (cmd, ok, why, href, title, text, els, shot) {
  try {
    if (title) PG.title = title;
    if (PGE.on && !PG.on) {
      PGE.on = false; clearTimeout(PGE.timer);
      const line = ok ? pgElementsLine(els) : "";
      try { window.Native.pageCmd("close", ""); } catch (e) {}
      sysSay(line || "مفيش عناصر ظاهرة على الصفحة.");
      return;
    }
    if (PG.on && !ok && cmd === "click") {
      const rows = String(els || "").split("\n").map((x) => x.trim()).filter(Boolean);
      try { diagAdd("click-miss", PG.label || "", "elements=" + rows.length + " | " + rows.slice(0, 10).join(" | ").slice(0, 400), why || ""); } catch (e) {}
      if (!rows.length) {
        PG.on = false; clearTimeout(PG.timer);
        PG.dead = { text: PG.src, why: String(why || ""), ts: now() };
        try { window.Native.pageCmd("close", ""); } catch (e) {}
        sysSay("الصفحة مفتحتش فيها عناصر. ابعت تصدير المحادثة من الإعدادات وأنا أشوف السبب.");
        return;
      }
    }
  } catch (e) {}
  return _onPageResult40.apply(this, arguments);
};

/* "دخل على X" and the element question, before the older action parser sees the message. */
const _maybePageActNow40 = maybePageActNow;
maybePageActNow = function (text) {
  try { if (pgElementsIntent(text)) return pgElementsNow(text); } catch (e) {}
  try {
    const t = normIntent(text);
    if (t && /(^|\s)دخل\s+(علي|على|في)\s/.test(t) && !/^(سجل|تسجيل)\b/.test(t)) {
      const target = pgTarget(String(text).replace(/^[\s\S]*?(^|\s)دخل(?=\s+(علي|على|في)\s)/, " "));
      const last = LAST_SITE || (S.meta && S.meta.lastSite) || "";
      if (target && last) {
        if (typeof recordUserMessage === "function") recordUserMessage(text);
        try { const box = $("inp"); if (box) { box.value = ""; box.dispatchEvent(new Event("input", { bubbles: true })); } } catch (e) {}
        const host = String(last).replace(/^https?:\/\//, "").replace(/\/.*$/, "");
        pgRun([{ a: "open", url: last }, { a: "click", text: target }], false, "", last, host, text);
        return true;
      }
    }
  } catch (e) {}
  return _maybePageActNow40(text);
};

/* ---------- part41: the model drives the browser ----------
   He asked for the assistant itself to go into the site and do the work, deciding each step. This
   is that loop: the app sends the page's state, the model answers with one action from a fixed
   vocabulary, the app performs it, waits for the page to settle, and feeds the new state back —
   until the model says it is finished or the step budget runs out.

   The rules that keep it honest:
   - the model never sees a claim of its own: each step's result is the page's actual state;
   - a failed step goes back into the loop as an observation, never to him as a reply;
   - he hears one short line when it finishes and one when it stops early;
   - the whole trace goes to the diagnostic log, so a bad run can be read afterwards;
   - the simple, unambiguous commands still take the fast path in part37: one click does not need
     a model round trip. */

const AG = { on: false, seq: 0, goal: "", url: "", label: "", trace: [], i: 0, budget: 12, timer: 0, state: null, said: null };

const AG_ACTS = ["click", "type", "press", "scroll", "open", "back", "forward", "wait", "find", "finish"];

function agSignature(st) {
  return String((st && st.href) || "") + "|" + String((st && st.title) || "") + "|" + String((st && st.text) || "").slice(0, 80);
}

function siteMemoryLine(host) {
  try {
    const m = (S.meta && S.meta.siteMemory && S.meta.siteMemory[host]) || null;
    if (!m) return "";
    const bits = [];
    if (m.clicks && Object.keys(m.clicks).length) bits.push("عناصر اشتغلت قبل كده: " + Object.keys(m.clicks).slice(0, 6).join("، "));
    if (m.fields && Object.keys(m.fields).length) bits.push("خانات اتكتب فيها: " + Object.keys(m.fields).slice(0, 6).join("، "));
    return bits.join(" | ");
  } catch (e) { return ""; }
}

function siteMemoryLearn(host, trace) {
  try {
    const map = { ...((S.meta && S.meta.siteMemory) || {}) };
    const m = { ...(map[host] || {}), clicks: { ...((map[host] || {}).clicks || {}) }, fields: { ...((map[host] || {}).fields || {}) } };
    for (const row of trace || []) {
      const ok = /^\[\d+\] click ✔ — /.test(row) || /^\[\d+\] click: /.test(row);
      if (!ok) continue;
      const label = String(row).replace(/^\[\d+\] click(: | ✔ — )/, "").slice(0, 40);
      if (label) m.clicks[label] = (m.clicks[label] || 0) + 1;
    }
    map[host] = m;
    S.meta = { ...S.meta, siteMemory: map };
    try { setDoc(doc(S.db, ...msgPath()), { siteMemory: map }, { merge: true }).catch(() => {}); } catch (e) {}
  } catch (e) {}
}

function agHost(u) {
  return String(u || "").replace(/^https?:\/\//, "").replace(/\/.*$/, "").toLowerCase();
}

/* The state the model gets: the whole page, grouped so it can be read, and an honest line about
   anything that did not fit instead of a silent trim. */
function agState(href, title, text, els) {
  const raw = String(els || "");
  const scrollRaw = (/^scroll=([^\n]*)$/m.exec(raw) || [])[1] || "";
  const cropped = /full=1/.test(scrollRaw);
  const scroll = scrollRaw.replace(/\s*full=\d+/, "");
  const rows = raw.split("\n").map((x) => x.trim()).filter((x) => x && !/^scroll=/.test(x));
  const groups = { button: [], link: [], field: [], other: [] };
  const seen = {};
  for (const r of rows) {
    const k = r.toLowerCase();
    if (seen[k]) continue;
    seen[k] = 1;
    const kind = (/^([a-z]+):/.exec(r) || [])[1] || "other";
    const bucket = kind === "link" ? "link" : (kind === "field" || kind === "input" || kind === "password") ? "field" : (kind === "button" ? "button" : "other");
    groups[bucket].push(r.slice(0, 70));
  }
  const lines = [];
  const LIMIT = 80;
  let shown = 0, left = 0;
  for (const bucket of ["button", "link", "field", "other"]) {
    const list = groups[bucket];
    if (!list.length) continue;
    const room = Math.max(0, LIMIT - shown);
    const take = list.slice(0, room);
    shown += take.length;
    left += list.length - take.length;
    lines.push(bucket + ":\n" + take.join("\n"));
  }
  const body = String(text || "");
  const CAP = 9000;
  const cut = body.length > CAP;
  return "الرابط: " + (href || "") + "\nالعنوان: " + (title || "") +
    (scroll ? "\nالتمرير: " + scroll : "") +
    (cropped ? "\nالصورة: الصفحة أطول من آخر مدى التصوير، فالصورة مقطوعة من تحت" : "") +
    "\nنص الصفحة (" + body.length + " حرف)" + (cut ? " — أول " + CAP + " حرف، وفيه " + (body.length - CAP) + " حرف كمان مش مبعوتين" : "") +
    ":\n«" + body.slice(0, CAP) + "»" +
    "\nالعناصر (" + (shown + left) + ")" + (left ? " — أول " + shown + "، وفيه " + left + " كمان مش مبعوتين" : "") +
    ":\n" + (lines.length ? lines.join("\n") : "(مفيش عناصر ظاهرة)");
}

function agSay(line) {
  AG.on = false; clearTimeout(AG.timer);
  AG.said = { text: AG.goal, at: now() };
  try { sysSay(String(line || "").trim().slice(0, 200) || "خلصت اللي قدرت عليه."); } catch (e) {}
  try { diagAdd("agent", agHost(AG.url), AG.trace.join(" | ").slice(0, 600), String(line || "")); } catch (e) {}
  try { siteMemoryLearn(AG.label, AG.trace); } catch (e) {}
}

function agStop(why) {
  const last = AG.trace.length ? AG.trace[AG.trace.length - 1] : "";
  agSay(why || ("وقفت عند: " + (last || "أول خطوة")));
}

/* One action, one call. The backend answers a single JSON object and nothing else. */
async function agAsk() {
  const mem = siteMemoryLine(AG.label);
  const payload = { action: "act", goal: AG.goal, state: agState(AG.state.href, AG.state.title, AG.state.text, AG.state.els), trace: AG.trace.slice(-8) };
  if (mem) payload.memory = mem;
  if (AG.shot) payload.shot = AG.shot;
  try { if (S.user) payload.token = await S.user.getIdToken(); } catch (e) {}
  const r = await fetch("https://ayoub-ai-wa.vercel.app/api/appchat", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify(payload), signal: AbortSignal.timeout(30000)
  });
  if (!r.ok) return null;
  const j = await r.json().catch(() => null);
  const a = j && j.act;
  if (!a || typeof a !== "object" || AG_ACTS.indexOf(String(a.act)) < 0) return null;
  return a;
}

function agRun(act) {
  const seq = AG.seq;
  if (seq !== AG.seq || !AG.on) return;
  const a = String(act.act);
  if (a === "finish") { agSay(act.say || "خلصت."); return; }
  if (a === "click") return agCmd(seq, "click", String(act.label || ""));
  if (a === "type") return agCmd(seq, "type", JSON.stringify({ field: String(act.field || act.label || ""), value: String(act.value || "") }));
  if (a === "press") return agCmd(seq, "press", "");
  if (a === "scroll") return agCmd(seq, "scroll", String(act.dir || "down"));
  if (a === "open") return agCmd(seq, "open", String(act.url || ""));
  if (a === "back") return agCmd(seq, "back", "");
  if (a === "forward") return agCmd(seq, "forward", "");
  if (a === "wait") return agCmd(seq, "wait", String(act.word || ""));
  if (a === "find") return agCmd(seq, "find", String(act.word || act.label || ""));
  agStop("");
}

function agCmd(seq, cmd, arg) {
  if (seq !== AG.seq || !AG.on) return;
  AG.i++;
  if (AG.i > AG.budget) { agStop("وقفت بعد " + AG.budget + " خطوة. " + (AG.trace[AG.trace.length - 1] || "")); return; }
  try { window.Native.pageCmd(cmd, arg); }
  catch (e) { agStop("المتصفح مش جاهز."); }
}

async function agNext(seq) {
  if (seq !== AG.seq || !AG.on) return;
  const act = await agAsk();
  if (seq !== AG.seq || !AG.on) return;
  if (!act) { agStop("مش قادر أكمّل دلوقتي."); return; }
  if (act.why) AG.trace.push("[" + AG.i + "] " + String(act.act) + ": " + String(act.why).slice(0, 120));
  agRun(act);
}

function agentStart(text) {
  const N = window.Native;
  if (!N || !N.pageCmd) return false;
  const last = LAST_SITE || (S.meta && S.meta.lastSite) || "";
  const site = urlFromText(text) || (typeof siteFromText === "function" ? siteFromText(text) : "");
  const own = /hussam213\.github\.io/i;
  // A site he named wins over the last site; the app's own address is never a target unless he
  // typed it himself.
  const url = site ? (/^https?:\/\//.test(site) ? site : "https://" + site) : (own.test(last) && site ? "https://" + site : last);
  if (!url) { sysSay("أي موقع أشتغل عليه؟"); return true; }
  AG.on = true; AG.seq++; AG.goal = String(text || "").trim(); AG.url = url;
  AG.label = agHost(url); AG.trace = []; AG.i = 0; AG.state = null; AG.said = null;
  clearTimeout(AG.timer);
  const seq = AG.seq;
  AG.timer = setTimeout(function () { if (seq === AG.seq && AG.on) agStop("الوقت طال."); }, 180000);
  if (typeof recordUserMessage === "function") recordUserMessage(text);
  try { const box = $("inp"); if (box) { box.value = ""; box.dispatchEvent(new Event("input", { bubbles: true })); } } catch (e) {}
  try { rememberSite(AG.label); } catch (e) {}
  try { N.pageCmd("open", url); } catch (e) { agStop("معرفت أفتح الصفحة."); }
  return true;
}

/* Does this message want work done on a site? The fast path takes the simple ones first. */
function agentIntent(text) {
  const t = normIntent(text);
  if (!t) return false;
  const work = ["دوس", "اضغط", "دخل", "اكتب", "سجل", "روح", "افتح", "اختار", "اختر", "كمّل", "كمل", "ابعت", "قدم", "apply", "click", "type", "submit", "open", "fill", "go to", "login", "sign in"];
  const siteish = !!urlFromText(text) || !!(typeof siteFromText === "function" && siteFromText(text)) ||
    hasAnyOf(t, ["الموقع", "موقع", "الصفحه", "الصفحة", "اللينك", "لينك", "المنصه", "بورتال"]);
  return hasAnyOf(t, work) && siteish;
}

/* The loop's own results: routed before anyone else looks at them. */
const _onPageResult41 = window.onPageResult;
window.onPageResult = function (cmd, ok, why, href, title, text, els, shot) {
  try {
    if (AG.on && !PG.on && !PGE.on && !PGV.on) {
      if (title) AG.state && (AG.state.title = title);
      if (cmd === "open" || cmd === "click" || cmd === "press" || cmd === "back" || cmd === "forward" || cmd === "scroll" || cmd === "wait" || cmd === "type") {
        const before = AG.state ? agSignature(AG.state) : "";
        AG.state = { href: href || AG.url, title: title || "", text: text || "", els: els || "" };
        if (ok && before && before === agSignature(AG.state) && cmd !== "scroll") AG.trace.push("الصفحة مغيرتش بعد الخطوة دي، جرّب حاجة تانية.");
        const rows = String(els || "").split("\n").filter((x) => x.trim()).length;
        AG.trace.push("[" + AG.i + "] " + cmd + (ok ? " ✔" : " ✘ " + String(why || "")) + " — " + String(title || "").slice(0, 40) + " (" + rows + " عنصر)");
        if (shot) AG.shot = shot;
        if (!ok) {
          // A failed step is an observation for the loop, not a reply to him.
          AG.trace.push("الخطوة دي ماحصلتش، جرّب طريقة تانية.");
          if (cmd === "click" && !rows) { agStop("الصفحة مفتحتش فيها عناصر. ابعت تصدير المحادثة من الإعدادات وأنا أشوف السبب."); return; }
        }
        const seq = AG.seq;
        setTimeout(function () { agNext(seq); }, 0);
        return;
      }
    }
  } catch (e) {}
  return _onPageResult41.apply(this, arguments);
};

/* Started from the same place every other site action starts. */
const _maybePageActNow41 = maybePageActNow;
maybePageActNow = function (text) {
  try {
    const t = normIntent(text);
    // "سجل دخول على الموقع" with nothing named is the vault's job, not the browser's.
    if (typeof signInIntent === "function" && signInIntent(text) && !hasAnyOf(t, PG_V.click) && !hasAnyOf(t, PG_V.type)) {
      return _maybePageActNow41(text);
    }
    if (agentIntent(text)) {
      // Every clause already maps to a step? Then the fast path does it without a model round trip.
      // A clause that names no element, or a job that needs judgment (finish a sign-in, apply,
      // pick a course), goes to the loop.
      const clauses = pgClauses(text);
      const unresolved = clauses.some(function (c) { return !pgStepOf(c) && !hasAnyOf(normIntent(c), PG_V.shot); });
      const judgment = hasAnyOf(t, ["كمّل", "كمل", "قدم", "apply", "اختار الكورس", "اختار الدرس"]);
      if (unresolved || judgment) return agentStart(text);
    }
  } catch (e) {}
  return _maybePageActNow41(text);
};
