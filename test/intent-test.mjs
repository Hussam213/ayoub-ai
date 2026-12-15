// The intent suite: reads the intent block straight out of the shipped app.js, so the test always
// exercises the code that is actually deployed. Run with: node test/intent-test.mjs
import fs from "fs";
const src = fs.readFileSync(new URL("../app/app.js", import.meta.url), "utf8");
const start = src.indexOf("/*INTENT-START*/");
const end = src.indexOf("/*INTENT-END*/");
if (start < 0 || end < 0) throw new Error("intent block not found in app/app.js");
// The closing-intent block lives further down, inside part34's section.
const closeStart = src.indexOf("const V_CLOSE = [");
const closeEnd = src.indexOf("/* Only this closes a session");
const block = src.slice(start + "/*INTENT-START*/".length, end) + "\n" + src.slice(closeStart, closeEnd);
const mod = new Function(block + "\nreturn { intentOf, signInIntent, addCredsIntent, signupIntent, closeSessionIntent, normIntent };")();

const cases = {
  signin: ["سجل دخول على الموقع ده", "سجّل دخولك على me-portal.qureo.education", "دخلني على حسابي في الموقع", "عايز ادخل على المنصه", "ادخل على حسابي", "سجلنى فى الموقع", "لوج ان على الموقع", "لوجين على البورتال", "sign in to my account on that site", "log me into the portal", "login to my account", "دخول على الموقع", "سجل دخوول على الموقع", "سجّل دخول على الموقع", "دخلنى على الاكاونت", "ادخل علي الحساب بتاعي"],
  add: ["ضيف بيانات الدخول للموقع", "احفظ الباسورد بتاع الموقع", "ضيف حساب في الخزنة", "خزن كلمة السر", "زود الباسوورد للموقع", "ضيف اليوزر والباسورد", "add the password to the vault", "save my login details", "ضف الباسورد", "احفظ بيانات الدخول", "ضيف بيانات الدخول بتاعة الموقع", "خزن الباسورد", "اضف الباسوورد", "سجل بيانات الدخول"],
  signup: ["انشئ حساب جديد على الموقع", "اعمل حساب جديد", "عايز اسجل حساب جديد", "create a new account on the site", "افتح حساب جديد في الموقع", "سجل حساب نيو", "انشاء حساب جديد على المنصة", "اعمل اكونت جديد", "register a new account", "sign up for a new account", "اعمل حساب نيو على الموقع", "انشي اكونت جديد"],
  close: ["اقفل الجلسة", "اقفل السيشن بتاع الموقع", "اقفل جلستي", "سجل خروج من الموقع", "تسجيل خروج", "اخرج من الحساب", "اطلع من الحساب بتاعي", "انهي الجلسة", "اقفل الحساب", "log out", "sign out of the site", "close the session", "end the session please", "logout"],
  none: ["ازيك", "ايه الاخبار", "ساعدني في المذاكرة", "اكتبلي ايميل", "فكرني بكرة الصبح", "الموقع ده حلو", "عايز اشتري موبايل", "hello", "لخصلي اللينك ده", "كيف حالك", "ايه احسن مطعم في القاهرة", "ذاكرلي الدرس ده"]
};

let total = 0; const bad = [];
for (const [want, list] of Object.entries(cases)) {
  for (const text of list) {
    total++;
    const got = mod.intentOf(text);
    if (got !== want) bad.push({ want, got, text });
  }
}
console.log("total", total, "pass", total - bad.length, "fail", bad.length);
for (const b of bad) console.log("FAIL want=" + b.want + " got=" + b.got + " :: " + b.text);
process.exit(bad.length ? 1 : 0);
