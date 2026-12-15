// The route verdict and the "could not tell" line, straight from the shipped app.js, tested on the
// exact path his phone reported: /course/javascript_ar/ with 516 characters of real text and no
// password field is a signed-in course page. Run with: node test/route-verdict-test.mjs
import fs from "fs";

const src = fs.readFileSync(new URL("../app/app.js", import.meta.url), "utf8");
const cut = (a, b) => {
  const i = src.indexOf(a);
  const j = src.indexOf(b, i);
  if (i < 0 || j < 0) throw new Error("cannot slice " + a);
  return src.slice(i, j);
};
const code =
  cut("function factParts(d) {", "/* The check sends host|pw=..") +
  cut("function evidence(d) {", "const AUTH_TOKENS") +
  cut("const AUTH_TOKENS", "/* A fact from the app is not the assistant talking") + "\n";

const env = {};
const fn = new Function(...Object.keys(env), code + "\nreturn { routeVerdict, SITE_FACTS };");
const { routeVerdict, SITE_FACTS } = fn();

let fails = 0;
const check = (name, ok, extra) => {
  console.log((ok ? "ok   " : "FAIL ") + name + (ok || !extra ? "" : "  -> " + extra));
  if (!ok) fails++;
};

const cases = [
  ["/course/javascript_ar/", "course", false],
  ["/ar/dashboard/", "dashboard", false],
  ["/student/profile", "student", false],
  ["/portal/home/", "portal", false],
  ["/my/learn/lesson-3", "learn", false],
  ["/login", "", true],
  ["/course/login", "course", true],
  ["/auth/signin", "", true],
  ["/authentication", "", true],
  ["/author/ahmed", "", false],
  ["/", "", false],
  ["/javascript_ar/", "", false],
  ["/courses/42", "courses", false],
];
for (const [url, auth, login] of cases) {
  const r = routeVerdict(url);
  check(url + " -> auth=" + (auth || "none") + " login=" + login, r.auth === auth && r.login === login, JSON.stringify(r));
}

// the line his phone produced, verbatim in shape: host|pw=0;out=0;otp=0;len=516;ilen=..;rs=..;url=..;title=..
const hisLine = "me-portal.qureo.education|pw=0;out=0;otp=0;len=516;ilen=0;rs=complete;url=/course/javascript_ar/;title=QUREO";
const said = SITE_FACTS.unknown(hisLine);
check("his course page now reads as signed in", said.indexOf("الدخول شغال") > 0, said);
check("it names the segment that decided", said.indexOf("«course»") > 0, said);
check("it still carries the evidence", said.indexOf("516") > 0 && said.indexOf("خانة كلمة سر: لأ") > 0, said);

const loginPage = "site.example|pw=0;out=0;otp=0;len=800;ilen=800;rs=complete;url=/login;title=Sign in";
const saidLogin = SITE_FACTS.unknown(loginPage);
check("a login route with no password field says not signed in", saidLogin.indexOf("مسار دخول") > 0, saidLogin);

const rootPage = "site.example|pw=0;out=0;otp=0;len=800;ilen=800;rs=complete;url=/;title=Home";
const saidRoot = SITE_FACTS.unknown(rootPage);
check("an unknown route stays honest", saidRoot.indexOf("مش قادر أقول") > 0, saidRoot);
check("the honest line is one clause, not a paragraph", saidRoot.length < 400, saidRoot.length + " chars");

const emptyPage = "site.example|pw=0;out=0;otp=0;len=0;ilen=0;rs=complete;url=/;title=QUREO";
check("an empty page still says the page brought nothing", SITE_FACTS.unknown(emptyPage).indexOf("0 حرف") > 0, SITE_FACTS.unknown(emptyPage));

const pwPage = "site.example|pw=1;out=0;otp=0;len=900;ilen=900;rs=complete;url=/course/x;title=T";
check("a password field on a course route is not called signed in", SITE_FACTS.unknown(pwPage).indexOf("الدخول شغال") < 0, SITE_FACTS.unknown(pwPage));

console.log(fails ? fails + " failed" : "all passed");
process.exit(fails ? 1 : 0);
