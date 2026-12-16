// Behaviour cases, each one named after a real failure from this week. They read the shipped
// app.js and Page.java, so they fail the moment the prompt or the guard is quietly dropped —
// which is the only thing that keeps a prompt honest across model changes.
import fs from "node:fs";
import path from "node:path";

const app = fs.readFileSync(path.join(process.cwd(), "app", "app.js"), "utf8");
const page = fs.readFileSync(path.join(process.cwd(), "android", "page", "Page.java"), "utf8");
let pass = 0, fail = 0;
const t = (name, ok) => { if (ok) { pass++; console.log("PASS", name); } else { fail++; console.log("FAIL", name); } };

// 1. It invented a WhatsApp message that was never sent.
t("an action it did not take is never described as taken",
  app.includes("ماتوصفش فعل ما حصلش") && app.includes("PG.dead"));

// 2. It said «تم تسجيل الدخول بنجاح» with no verdict behind it.
t("a sign-in is only reported from the app's own verdict line",
  app.includes("ماتقولش أبدًا إن الدخول نجح"));

// 3. A click reported success while the page never changed.
t("a click is proven by the page changing",
  page.includes("click-same") && page.includes("SIG_JS"));

// 4. A hedge that told him nothing.
t("uncertainty is said plainly, not hedged around",
  app.includes("مش متأكد") && app.includes("بدل كلام يلف ويدور"));

// 5. It used to guess today's date, and once refused to know it at all.
t("the clock comes from the device, never from its own guess",
  app.includes("[الوقت دلوقتي") && app.includes("ماتخترعش تاريخ"));

// 6. It asked him for things it could have found itself.
t("it asks only for what it cannot find or decide",
  app.includes("اسأل بس عن حاجة مش موجودة"));

// 7. It explained how to do the work instead of doing it.
t("the work is done, not explained",
  app.includes("اتعمل الشغل نفسه بدل ما تشرح"));

// 8. It knew nothing about him between conversations.
t("the profile and the vault ride along as context, never as a bubble",
  app.includes("profileContext") && app.includes("vaultContext") && app.includes("ماتقتبسوش"));

// 9. A bubble of nothing was still drawn.
t("no empty bubble is ever drawn, and no caption for a missing picture",
  app.includes("function stripContext") && app.includes("A caption is never posted for a picture that is not there"));



// 10. The same failure kept coming back and nothing was learned from it.
t("a repeated failure becomes a proposal in his words, never a silent change",
  app.includes("function watchFailure") && app.includes("proposalLine") && app.includes("it proposes, he decides"));

// 10. The same failure kept coming back and nothing was learned from it.
t("a repeated failure becomes a proposal in his words, never a silent change",
  app.includes("function watchFailure") && app.includes("proposalLine") && app.includes("it proposes, he decides"));

// 11. It said «الدخول على Qureo نجح» while the chooser page was still on screen.
t("a sign-in is never called successful on the model's word alone",
  app.includes("a sign-in is only ever called successful by the app's own verdict".replace("a sign-in","A sign-in")) || app.includes("A sign-in is only ever called successful"));
t("a page still offering sign-in is never counted as signed in",
  app.includes("const chooser =") && app.includes("if (chooser) return \"unknown\";"));

console.log(fail ? `\n${fail} failed` : `\nall ${pass} behaviour cases passed`);
process.exit(fail ? 1 : 0);
