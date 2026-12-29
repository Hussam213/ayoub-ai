#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""مولّد صفحات فهمور للموقع: صفحات حقيقية لكل درس/وحدة/مادة/نية بحث + كلمات مفتاحية ضخمة."""
import json, io, os, re, html, itertools, random

ROOT = "/workspace/fahmoor-pages"
ASSETS = "/workspace/fahmoor/assets"
BASE = "https://hussam213.github.io/ayoub-ai/fahmoor/"
SITE = "فهمور"

cur = json.load(io.open(os.path.join(ASSETS, "curriculum.json"), encoding="utf-8"))
sums = json.load(io.open(os.path.join(ASSETS, "summaries.json"), encoding="utf-8"))
qs = json.load(io.open(os.path.join(ASSETS, "questions.json"), encoding="utf-8"))

SUBJECT_EN = {
    "prog": ("programming", "Programming", "computer science grade 10 Egypt"),
    "hist": ("history", "History", "history grade 10 Egypt"),
    "math": ("math", "Mathematics", "math grade 10 Egypt"),
    "isci": ("science", "Integrated Science", "integrated science grade 10 Egypt"),
    "deen": ("religion", "Islamic Religion", "islamic religion grade 10 Egypt"),
    "ara": ("arabic", "Arabic", "arabic grade 10 Egypt"),
    "eng": ("english", "English", "english grade 10 Egypt"),
    "fre": ("french", "French", "french grade 10 Egypt"),
    "phil": ("philosophy", "Philosophy and Logic", "philosophy logic grade 10 Egypt"),
}

SUBJECT_ALIASES = {
    "prog": ["البرمجة", "برمجة", "البرمجه", "كمبيوتر", "حاسب آلي", "البرمجة والذكاء الاصطناعي"],
    "hist": ["التاريخ", "تاريخ", "تاريخ مصر"],
    "math": ["الرياضيات", "رياضيات", "ماث", "الجبر والهندسة"],
    "isci": ["العلوم المتكاملة", "علوم", "علوم متكاملة", "ساينس"],
    "deen": ["التربية الدينية", "تربية دينية", "دين", "الدين الإسلامي"],
    "ara": ["اللغة العربية", "عربي", "لغة عربية", "العربية"],
    "eng": ["الإنجليزية", "انجليزي", "لغة إنجليزية", "English"],
    "fre": ["الفرنسية", "فرنساوي", "لغة فرنسية", "Français"],
    "phil": ["الفلسفة والمنطق", "فلسفة", "منطق", "فلسفة ومنطق"],
}

INTENTS = [
    ("summaries", "ملخصات", "ملخص", "summaries", "summary"),
    ("questions", "أسئلة", "أسئلة", "questions", "question bank"),
    ("exams", "امتحانات", "امتحان", "exams", "exam"),
    ("notes", "مذكرة", "مذكرة", "notes", "study notes"),
    ("explain", "شرح", "شرح", "explanation", "explained lessons"),
    ("review", "مراجعة", "مراجعة", "revision", "revision"),
]

GRADE = ["أولى ثانوي", "الصف الأول الثانوي", "اولى ثانوي", "1 ثانوي", "الأول الثانوي"]
TERM = ["الترم الأول", "الترم الاول", "الفصل الدراسي الأول", "first term"]
MODS = ["", "pdf", "تحميل", "مجانا", "مجاني", "2027", "2026 2027", "أونلاين", "بدون نت", "على الموبايل"]

def cap_links(html, limit=20):
    """أول limit لينك بس تفضل لينكات، الباقي نص عادي — مفيش حيطة لينكات."""
    head, sep, body = html.partition("<body")
    n = [0]
    def rep(m):
        n[0] += 1
        if n[0] <= limit:
            return m.group(0)
        return '<span class="lk">' + m.group(1) + '</span>'
    body = re.sub(r'<a\s[^>]*>(.*?)</a>', rep, body, flags=re.S)
    body = body.replace("**", "").replace("««", "«").replace("»»", "»")
    return head + sep + body


def slug(s):
    return re.sub(r"[^a-z0-9\-]+", "-", s.lower()).strip("-")

def esc(t):
    return html.escape(t, quote=True)

# ---------- بناء الكلمات المفتاحية ----------
def _clean(ph, intent_words):
    ph = " ".join(ph.split())
    for w in intent_words:
        if w and ph.count(w) > 1:
            return None
    return ph

def build_keywords():
    words = set()
    for sid, sub in [(s["id"], s) for s in cur["subjects"]]:
        names = SUBJECT_ALIASES.get(sid, [sub["name"]])
        en_slug, en_name, en_phrase = SUBJECT_EN[sid]
        for nm in names:
            for g in GRADE:
                for t in TERM:
                    for key, ar, ar1, en, en1 in INTENTS:
                        for m in MODS:
                            for ph in ((" ".join(x for x in [ar, nm, g, t, m] if x)),
                                       (" ".join(x for x in [nm, g, t, ar, m] if x)),
                                       (" ".join(x for x in [ar1, nm, g, m] if x))):
                                c = _clean(ph, [ar, ar1])
                                if c:
                                    words.add(c)
            for g in GRADE:
                words.add(f"{nm} {g}")
                words.add(f"منهج {nm} {g}")
                words.add(f"كتاب {nm} {g}")
                words.add(f"دروس {nm} {g} الترم الأول")
                words.add(f"أسئلة {nm} {g} الترم الأول")
        for en_k, en_w in [(en1, en_name), ("summaries", en_name), ("questions", en_name), ("exam", en_name), ("revision", en_name)]:
            for g in ["grade 10", "first secondary", "1st secondary"]:
                for t in ["first term", "term 1", "egypt"]:
                    words.add(f"{en_k} {en_w} {g} {t}")
                    words.add(f"{en_w} {g} {t} {en_k}")
            words.add(en_phrase)
            words.add(f"free {en1} {en_name} egypt")
    global_terms = ["فهمور", "FAHMOOR", "تطبيق فهمور", "تحميل فهمور", "فهمور apk", "تطبيق تعليمي مجاني",
                    "ملخصات أولى ثانوي", "مذكرات أولى ثانوي", "أسئلة أولى ثانوي", "امتحانات أولى ثانوي",
                    "منهج أولى ثانوي 2027", "منهج أولى ثانوي الترم الأول", "اختبار شامل أولى ثانوي",
                    "ليلة الامتحان أولى ثانوي", "جدول مذاكرة أولى ثانوي", "مدرس ذكي أولى ثانوي",
                    "كتب الوزارة أولى ثانوي", "مراجعة نهائية أولى ثانوي", "تطبيق تعليمي مجاني مصر",
                    "Egyptian secondary school grade 10", "free study app Egypt", "grade 10 egypt first term"]
    for g in global_terms:
        words.add(g)
        for t in TERM:
            words.add(f"{g} {t}")
        for m in MODS:
            if m:
                words.add(f"{g} {m}")
    # توسيع: صيغ سؤال
    question_forms = ["إيه", "ايه", "ما هي", "ما هو", "كيف أذاكر", "ازاي أذاكر", "أفضل", "أقوى", "أسهل"]
    for sid, sub in [(s["id"], s) for s in cur["subjects"]]:
        nm = sub["name"]
        for qf in question_forms:
            for g in ["أولى ثانوي", "الصف الأول الثانوي"]:
                words.add(f"{qf} ملخصات {nm} {g}")
                words.add(f"{qf} مراجعة {nm} {g} الترم الأول")
                words.add(f"{qf} أسئلة {nm} {g} الترم الأول")
    return sorted(words)

KEYWORDS = build_keywords()
io.open(os.path.join(ROOT, "keywords-all.txt"), "w", encoding="utf-8").write("\n".join(KEYWORDS))

# ---------- قوالب ----------
def head(title, desc, canonical, keywords, jsonld, extra=""):
    return f"""<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<meta name="keywords" content="{esc(keywords)}">
<meta name="robots" content="index,follow,max-snippet:-1,max-image-preview:large">
<link rel="canonical" href="{esc(canonical)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="فهمور">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{esc(canonical)}">
<meta property="og:image" content="{BASE}logo.png">
<meta property="og:locale" content="ar_EG">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{esc(title)}">
<meta name="twitter:description" content="{esc(desc)}">
<meta name="twitter:image" content="{BASE}logo.png">
<meta name="theme-color" content="#4A2B82">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap" rel="stylesheet">
<script type="application/ld+json">{json.dumps(jsonld, ensure_ascii=False)}</script>
<style>
:root{{--purple:#4A2B82;--purple-deep:#341D5E;--gold:#C9A227;--gold-soft:#EBD79A;--cream:#FDF5EA;--ink:#241736;--muted:#6C5B84;--line:#E7DAC6}}
*{{box-sizing:border-box}}html,body{{margin:0;padding:0}}
body{{background:var(--cream);color:var(--ink);font-family:"Cairo","Segoe UI",Tahoma,Arial,sans-serif;line-height:1.8;-webkit-text-size-adjust:100%}}
.wrap{{max-width:720px;margin:0 auto;padding:0 20px 48px}}
header{{background:linear-gradient(160deg,var(--purple) 0%,var(--purple-deep) 100%);color:#fff;padding:28px 20px 22px;text-align:center;border-bottom:4px solid var(--gold)}}
header img{{width:84px;height:84px;border-radius:20px;display:block;margin:0 auto 10px;background:var(--cream)}}
header h1{{margin:0;font-size:24px;font-weight:800}}
header p{{margin:4px 0 0;font-size:13.5px;color:var(--gold-soft);font-weight:600}}
.card{{background:#fff;border:1px solid var(--line);border-radius:18px;padding:20px 18px;margin-top:18px;box-shadow:0 6px 18px rgba(74,43,130,.06)}}
h2{{font-size:19px;color:var(--purple);margin:18px 0 10px;font-weight:800}}
h3{{font-size:15.5px;margin:14px 0 6px;color:var(--purple)}}
p{{margin:8px 0;font-size:15px}}
ul,ol{{margin:8px 0;padding-inline-start:22px;font-size:15px}}
li{{margin:5px 0}}
a{{color:var(--purple);text-decoration:none;font-weight:600}}
a:hover{{text-decoration:underline}}
.btn{{display:block;text-align:center;text-decoration:none;background:var(--purple);color:#fff;font-weight:800;font-size:18px;padding:14px 16px;border-radius:14px;border:2px solid var(--gold);margin:14px 0}}
.meta{{text-align:center;color:var(--muted);font-size:13px;font-weight:600}}
.links{{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}}
.links a{{background:#F1EAFB;color:var(--purple);padding:7px 11px;border-radius:999px;font-size:13px;font-weight:700}}
.q{{background:#FDF7EE;border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:8px 0;font-size:14px}}
.q b{{color:var(--purple)}}
.kw{{font-size:12.5px;color:var(--muted);line-height:2}}
footer{{text-align:center;color:var(--muted);font-size:12.5px;padding:24px 14px 30px;font-weight:600}}
</style>
{extra}
</head>
<body>
<header>
  <img src="{BASE}logo.png" alt="شعار فهمور" width="84" height="84">
  <h1>{SITE}</h1>
  <p>افهمها صح… وتفوّق بثقة</p>
</header>
<div class="wrap">
"""

FOOT = f"""  <footer>
    <strong>فهمور</strong> — الصف الأول الثانوي العام · 2026/2027<br>
    المحتوى من كتب وزارة التربية والتعليم، الترم الأول.<br>
    <a href="{BASE}">صفحة التحميل</a>
  </footer>
</div>
</body>
</html>
"""

def dl_card():
    return f"""  <a class="btn" href="{BASE}fahmoor.apk" download>حمّل التطبيق مجانًا</a>
  <p class="meta">الإصدار ٢٠ · ١٫٤ ميجا · أندرويد ٥ وأحدث · مجاني بالكامل</p>
"""

def app_jsonld(name, desc, url):
    return {
        "@context": "https://schema.org",
        "@type": "MobileApplication",
        "name": name,
        "description": desc,
        "url": url,
        "applicationCategory": "EducationalApplication",
        "operatingSystem": "Android 5.0+",
        "inLanguage": "ar",
        "isAccessibleForFree": True,
        "offers": {"@type": "Offer", "price": "0", "priceCurrency": "EGP"},
        "publisher": {"@type": "Organization", "name": "فهمور"},
        "downloadUrl": BASE + "fahmoor.apk",
    }

def pick_keywords(seed_terms, limit=110):
    picked = [k for k in KEYWORDS if all(t in k for t in seed_terms)]
    if len(picked) < limit:
        extra = [k for k in KEYWORDS if any(t in k for t in seed_terms) and k not in picked]
        picked = picked + extra
    return ", ".join(picked[:limit])

def lesson_title(l, sub):
    return f"ملخص درس {l['name']} — {sub['name']} أولى ثانوي الترم الأول"

def summary_text(lid):
    s = sums.get(lid, {})
    return (s.get("detail") or s.get("medium") or "").strip()

def lesson_questions(lid, limit=4):
    return qs.get(lid, [])[:limit]

# ---------- صفحات الدروس ----------
pages = []
for sub in cur["subjects"]:
    sid = sub["id"]
    key = SUBJECT_EN[sid][0]
    for u_i, unit in enumerate(sub["units"], start=1):
        for l_i, lesson in enumerate(unit["lessons"]):
            lid = lesson["id"]
            body = summary_text(lid)
            if not body:
                continue
            fname = f"lesson-{slug(lid)}.html"
            canonical = BASE + fname
            title = lesson_title(lesson, sub)
            desc = f"ملخص درس {lesson['name']} من مادة {sub['name']} لأولى ثانوي الترم الأول، من كتاب الوزارة، مع أهم النقاط والأسئلة. مجاني على تطبيق فهمور."
            parts = [head(title, desc, canonical, pick_keywords([sub["name"], "ملخص"]), app_jsonld(title, desc, canonical))]
            parts.append(f"""  <div class="card">
    <h2>{esc(lesson['name'])} — {esc(sub['name'])}</h2>
    <p class="meta">{esc(unit['name'])} · صفحة {lesson.get('page','—')} في كتاب الوزارة · الصف الأول الثانوي الترم الأول</p>
    <p>{esc(body[:900])}</p>
""")
            s = sums.get(lid, {})
            if s.get("terms"):
                parts.append("    <h3>مصطلحات الدرس</h3>\n    <ul>" + "".join(f"<li>{esc(t)}</li>" for t in s["terms"][:8]) + "</ul>\n")
            if s.get("laws"):
                parts.append("    <h3>القوانين والقواعد</h3>\n    <ul>" + "".join(f"<li>{esc(t)}</li>" for t in s["laws"][:8]) + "</ul>\n")
            qlist = lesson_questions(lid)
            if qlist:
                parts.append("    <h3>أسئلة على الدرس</h3>\n")
                for q in qlist:
                    parts.append(f'    <div class="q"><b>{esc(q["q"])}</b><br>الإجابة: {esc(q["options"][q["answer"]])}'
                                 + (f'<br><span class="meta">{esc(q.get("explain",""))[:200]}</span>' if q.get("explain") else "") + "</div>\n")
            parts.append("  </div>\n")
            parts.append(dl_card())
            # روابط داخلية: الدرس السابق/التالي + المادة + نيات البحث
            nav = []
            if l_i > 0:
                prev = unit["lessons"][l_i - 1]
                nav.append(f'<a href="{BASE}lesson-{slug(prev["id"])}.html">الدرس السابق: {esc(prev["name"])}</a>')
            if l_i + 1 < len(unit["lessons"]):
                nxt = unit["lessons"][l_i + 1]
                nav.append(f'<a href="{BASE}lesson-{slug(nxt["id"])}.html">الدرس التالي: {esc(nxt["name"])}</a>')
            nav.append(f'<a href="{BASE}subject-{key}.html">كل دروس {esc(sub["name"])}</a>')
            parts.append('  <div class="card"><h2>كمان من ' + esc(sub["name"]) + '</h2><div class="links">' + "".join(nav) + "</div></div>\n")
            parts.append(FOOT)
            io.open(os.path.join(ROOT, fname), "w", encoding="utf-8").write(cap_links("".join(parts)))
            pages.append(fname)

# ---------- صفحات المواد ----------
for sub in cur["subjects"]:
    sid = sub["id"]; key = SUBJECT_EN[sid][0]
    fname = f"subject-{key}.html"
    canonical = BASE + fname
    title = f"{sub['name']} أولى ثانوي الترم الأول — ملخصات وأسئلة وامتحانات"
    desc = f"كل دروس {sub['name']} لأولى ثانوي الترم الأول: ملخصات من كتاب الوزارة، أسئلة وامتحانات، مراجعة، ومذكرة. مجاني على تطبيق فهمور."
    parts = [head(title, desc, canonical, pick_keywords([sub["name"]]), app_jsonld(title, desc, canonical))]
    parts.append(f'  <div class="card"><h2>{esc(sub["name"])} — الصف الأول الثانوي، الترم الأول</h2>')
    total = sum(len(u["lessons"]) for u in sub["units"])
    parts.append(f"<p>مادة {esc(sub['name'])} فيها {len(sub['units'])} وحدات و{total} درس في الترم الأول. الملخصات والأسئلة هنا كلها من كتاب الوزارة، وكل درس ليه صفحته بالملخص والأسئلة.</p></div>\n")
    for u_i, unit in enumerate(sub["units"], start=1):
        parts.append(f'  <div class="card"><h2>{esc(unit["name"])}</h2><div class="links">')
        for lesson in unit["lessons"]:
            parts.append(f'<a href="{BASE}lesson-{slug(lesson["id"])}.html">{esc(lesson["name"])}</a>')
        parts.append("</div></div>\n")
    parts.append(dl_card())
    parts.append('  <div class="card"><h2>صفحات ' + esc(sub["name"]) + ' حسب اللي بتدور عليه</h2><div class="links">')
    for ikey, ar, ar1, en, en1 in INTENTS:
        parts.append(f'<a href="{BASE}{key}-{ikey}.html">{esc(ar)} {esc(sub["name"])} أولى ثانوي</a>')
    parts.append("</div></div>\n")
    parts.append('  <div class="card"><h2>مواد تانية</h2><div class="links">')
    for other in cur["subjects"]:
        if other["id"] == sid: continue
        parts.append(f'<a href="{BASE}subject-{SUBJECT_EN[other["id"]][0]}.html">{esc(other["name"])}</a>')
    parts.append("</div></div>\n")
    parts.append(FOOT)
    io.open(os.path.join(ROOT, fname), "w", encoding="utf-8").write(cap_links("".join(parts)))
    pages.append(fname)

# ---------- صفحات المادة × النية ----------
for sub in cur["subjects"]:
    sid = sub["id"]; key = SUBJECT_EN[sid][0]
    for ikey, ar, ar1, en, en1 in INTENTS:
        fname = f"{key}-{ikey}.html"
        canonical = BASE + fname
        title = f"{ar} {sub['name']} أولى ثانوي الترم الأول"
        desc = f"{ar} {sub['name']} للصف الأول الثانوي الترم الأول من كتاب الوزارة: " + \
               ("ملخصات كل الدروس وأهم النقاط." if ikey == "summaries" else
                "أسئلة على كل درس مع الإجابات والتفسير." if ikey == "questions" else
                "امتحانات على كل درس واختبار شامل من بنك الأسئلة." if ikey == "exams" else
                "مذكرة مختصرة تلم المادة كلها في نقاط." if ikey == "notes" else
                "شرح مبسط لكل درس خطوة بخطوة." if ikey == "explain" else
                "مراجعة سريعة قبل الامتحان.") + " مجاني على تطبيق فهمور."
        parts = [head(title, desc, canonical, pick_keywords([sub["name"], ar]), app_jsonld(title, desc, canonical))]
        parts.append(f'  <div class="card"><h2>{esc(title)}</h2><p>{esc(desc)}</p></div>\n')
        parts.append('  <div class="card"><h2>دروس المادة</h2><ul>')
        for unit in sub["units"]:
            for lesson in unit["lessons"]:
                parts.append(f'<li><a href="{BASE}lesson-{slug(lesson["id"])}.html">{esc(lesson["name"])}</a> — صفحة {lesson.get("page","—")}</li>')
        parts.append("</ul></div>\n")
        # عيّنة أسئلة حقيقية
        samples = []
        for unit in sub["units"]:
            for lesson in unit["lessons"]:
                for q in qs.get(lesson["id"], [])[:1]:
                    samples.append((lesson["name"], q))
        if samples:
            parts.append('  <div class="card"><h2>نماذج أسئلة من المادة</h2>')
            for name, q in samples[:8]:
                parts.append(f'    <div class="q"><b>{esc(q["q"])}</b><br>الإجابة: {esc(q["options"][q["answer"]])}</div>\n')
            parts.append("  </div>\n")
        parts.append(dl_card())
        parts.append('  <div class="card"><h2>صفحات تانية لنفس المادة</h2><div class="links">')
        for k2, a2, _, _, _ in INTENTS:
            if k2 == ikey: continue
            parts.append(f'<a href="{BASE}{key}-{k2}.html">{esc(a2)} {esc(sub["name"])}</a>')
        parts.append(f'<a href="{BASE}subject-{key}.html">كل {esc(sub["name"])}</a>')
        parts.append("</div></div>\n")
        parts.append(FOOT)
        io.open(os.path.join(ROOT, fname), "w", encoding="utf-8").write(cap_links("".join(parts)))
        pages.append(fname)

# ---------- صفحات عامة ----------
GLOBAL = [
    ("first-secondary.html", "أولى ثانوي — ملخصات وأسئلة وامتحانات الترم الأول لكل المواد",
     "كل اللي طالب أولى ثانوي محتاجه في الترم الأول: ملخصات الدروس في ٩ مواد، بنك أسئلة وامتحانات، اختبار شامل، ليلة الامتحان، وجدول مذاكرة — تطبيق مجاني شغال أوفلاين."),
    ("term-one.html", "الترم الأول أولى ثانوي — كل المواد والملخصات والأسئلة",
     "منهج الترم الأول لأولى ثانوي في ٩ مواد: ملخصات من كتاب الوزارة، أسئلة على كل درس، امتحانات ومراجعة، واختبار شامل مجاني."),
    ("exam-all.html", "اختبار شامل أولى ثانوي — اختبر نفسك في كل المواد",
     "اختبار شامل لأولى ثانوي الترم الأول: تختار المواد وعدد الأسئلة والتطبيق يبني اختبار عشوائي من بنك الأسئلة مع تصحيح وتفسير ومراجعة."),
    ("night-exam.html", "ليلة الامتحان أولى ثانوي — أهم النقاط اللي بتتكرر",
     "ليلة الامتحان لأولى ثانوي: تلخيص مكثف لكل مادة من ملخصات المنهج وأسئلته — أهم التعريفات والقوانين والنقاط اللي بتتكرر."),
    ("study-plan.html", "جدول مذاكرة أولى ثانوي — جدول مخصص ليك",
     "جدول مذاكرة تلقائي لأولى ثانوي: التطبيق يوزّع الدروس المتبقية على أيامك حسب وقتك وتاريخ أول امتحان، مع متابعة التزامك."),
    ("summaries-first-secondary.html", "ملخصات أولى ثانوي الترم الأول — كل المواد",
     "ملخصات كل دروس أولى ثانوي الترم الأول في ٩ مواد، من كتاب الوزارة، مع أهم النقاط والمصطلحات والقوانين."),
    ("questions-first-secondary.html", "أسئلة وامتحانات أولى ثانوي الترم الأول",
     "بنك أسئلة أولى ثانوي الترم الأول: أسئلة على كل درس مع الإجابة والتفسير، واختبار شامل من كل المواد."),
    ("free-app.html", "تطبيق تعليمي مجاني لأولى ثانوي — فهمور",
     "تطبيق فهمور: ملخصات وأسئلة وامتحانات ومراجعة لأولى ثانوي الترم الأول، شغال أوفلاين، ومجاني بالكامل بدون أي دفع أو اشتراك."),
]
for fname, title, desc in GLOBAL:
    canonical = BASE + fname
    parts = [head(title, desc, canonical, pick_keywords(["أولى ثانوي"]), app_jsonld(title, desc, canonical))]
    parts.append(f'  <div class="card"><h2>{esc(title)}</h2><p>{esc(desc)}</p></div>\n')
    parts.append('  <div class="card"><h2>المواد التسعة</h2><div class="links">')
    for sub in cur["subjects"]:
        parts.append(f'<a href="{BASE}subject-{SUBJECT_EN[sub["id"]][0]}.html">{esc(sub["name"])}</a>')
    parts.append("</div></div>\n")
    parts.append(dl_card())
    parts.append('  <div class="card"><h2>صفحات تانية</h2><div class="links">')
    for f2, t2, _ in GLOBAL:
        if f2 == fname: continue
        parts.append(f'<a href="{BASE}{f2}">{esc(t2)}</a>')
    parts.append(f'<a href="{BASE}">صفحة التحميل</a></div></div>\n')
    parts.append(FOOT)
    io.open(os.path.join(ROOT, fname), "w", encoding="utf-8").write(cap_links("".join(parts)))
    pages.append(fname)

# ---------- sitemap + robots ----------
urls = [BASE] + [BASE + p for p in pages]
sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
for u in urls:
    sm.append(f"  <url><loc>{u}</loc><changefreq>weekly</changefreq><priority>{'1.0' if u==BASE else '0.7'}</priority></url>")
sm.append("</urlset>")
io.open(os.path.join(ROOT, "sitemap.xml"), "w", encoding="utf-8").write("\n".join(sm))
io.open(os.path.join(ROOT, "robots.txt"), "w", encoding="utf-8").write(
    "User-agent: *\nAllow: /\n\nSitemap: " + BASE + "sitemap.xml\n")

print("KEYWORDS", len(KEYWORDS))
print("PAGES", len(pages) + 1)
