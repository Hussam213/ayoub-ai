// The vault row's "last result" line, straight from the shipped app.js: a saved site should say
// what the app last saw there, and say nothing when it has never reported anything.
// Run with: node test/site-facts-test.mjs
import fs from "fs";

const src = fs.readFileSync(new URL("../app/app.js", import.meta.url), "utf8");
function grab(startMark, endMark) {
  const a = src.indexOf(startMark);
  if (a < 0) throw new Error("missing: " + startMark);
  const b = src.indexOf(endMark, a);
  if (b < 0) throw new Error("unterminated: " + startMark);
  return src.slice(a, b);
}
const code =
  grab("function siteHost(v) {", "const SITE_MARK") +
  grab("const SITE_MARK", "function siteFactLabel") +
  grab("function siteFactLabel(site) {", "\n}\n") + "\n}\n";

const S = { meta: {} };
const env = {
  S,
  now: () => Date.UTC(2026, 11, 15, 10, 40),
  LOC: () => "ar-EG",
  doc: () => ({}),
  setDoc: () => Promise.resolve(),
  msgPath: () => [],
};
const fn = new Function(...Object.keys(env), code + "\nreturn { siteHost, siteFactRemember, siteFactLabel };");
const { siteHost, siteFactRemember, siteFactLabel } = fn(...Object.keys(env).map((k) => env[k]));

let fails = 0;
const check = (name, ok, extra) => {
  console.log((ok ? "ok   " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra));
  if (!ok) fails++;
};

check("host normalisation", siteHost("https://www.qureo.education/course/x") === "qureo.education", siteHost("https://www.qureo.education/course/x"));
check("nothing saved yet -> no line", siteFactLabel("qureo.education") === "", siteFactLabel("qureo.education"));

siteFactRemember("https://me-portal.qureo.education/course/", "signedin", "فحصت ...");
check("signed in -> داخل ✓", siteFactLabel("me-portal.qureo.education").startsWith("داخل ✓"), siteFactLabel("me-portal.qureo.education"));
check("the label carries a time", /[\d\u0660-\u0669]/.test(siteFactLabel("me-portal.qureo.education")), siteFactLabel("me-portal.qureo.education"));

siteFactRemember("qureo.education", "needslogin", "x");
check("needs login -> محتاج دخول", siteFactLabel("https://qureo.education/login").startsWith("محتاج دخول"));

siteFactRemember("qureo.education", "unknown", "x");
check("unknown -> الفحص مش واضح", siteFactLabel("qureo.education").startsWith("الفحص مش واضح"));

siteFactRemember("qureo.education", "checkfail", "x");
check("a later fact replaces the earlier one", siteFactLabel("qureo.education").startsWith("الفحص فشل"), siteFactLabel("qureo.education"));

siteFactRemember("", "signedin", "x");
check("no host -> nothing stored", Object.keys(S.meta.siteFacts).length === 2, JSON.stringify(Object.keys(S.meta.siteFacts)));

console.log(fails ? fails + " failed" : "all passed");
process.exit(fails ? 1 : 0);
