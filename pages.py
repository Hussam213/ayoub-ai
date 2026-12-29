import json, io, os, html, re

ROOT = os.path.dirname(os.path.abspath(__file__))
BASE = "https://hussam213.github.io/ayoub-ai/fahmoor/"
cur = json.load(io.open("/workspace/fahmoor/assets/curriculum.json", encoding="utf-8"))

EN = {"prog": "programming", "hist": "history", "math": "math", "isci": "science",
      "deen": "religion", "ara": "arabic", "eng": "english", "fre": "french", "phil": "philosophy"}

CSS = """<style>
:root{--purple:#4A2B82;--gold:#C9A227;--cream:#FDF7EC;--ink:#221634;--muted:#6B5C82;--line:#E8DCC8}
*{box-sizing:border-box}body{margin:0;background:var(--cream);color:var(--ink);font-family:"Cairo","Segoe UI",Tahoma,Arial,sans-serif;font-size:16px;line-height:1.85}
header{background:linear-gradient(160deg,#563198,#2E1A54);color:#fff;text-align:center;padding:20px 16px 24px;border-bottom:4px solid var(--gold)}
header img{width:74px;height:74px;border-radius:18px;background:#fff;padding:5px}
header h1{margin:8px 0 2px;font-size:24px}header p{margin:0;color:#EADFC4;font-size:14px}
.wrap{max-width:640px;margin:0 auto;padding:14px 16px 32px}
.card{background:#fff;border:1px solid var(--line);border-radius:16px;padding:16px;margin:0 0 12px;box-shadow:0 5px 14px rgba(74,43,130,.06)}
h1.t{font-size:21px;margin:0 0 8px;color:var(--purple)}h2{font-size:18px;margin:0 0 6px;color:var(--purple)}
p{margin:0 0 8px}p:last-child{margin-bottom:0}
.btn{display:block;text-align:center;background:linear-gradient(180deg,#5A37A0,var(--purple));color:#fff;text-decoration:none;font-weight:800;font-size:18px;padding:15px;border-radius:13px;border-bottom:3px solid var(--gold)}
.meta{text-align:center;color:var(--muted);font-size:13px;font-weight:600;margin-top:8px}
ul.les{margin:6px 0 0;padding-inline-start:20px;font-size:15px}ul.les li{padding:3px 0}
footer{text-align:center;color:var(--muted);font-size:13px;line-height:1.9}
footer a{color:var(--purple);font-weight:700;text-decoration:none}
</style>"""

HEAD = """<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="keywords" content="{kw}">
<link rel="canonical" href="{canon}">
<meta property="og:type" content="article">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{canon}">
<meta property="og:image" content="{BASE}logo.png">
<meta property="og:locale" content="ar_EG">
<script type="application/ld+json">{ld}</script>
{CSS}
</head>
<body>
<header>
  <img src="logo.png" alt="شعار فهمور" width="74" height="74">
  <h1>فهمور</h1>
  <p>افهمها صح… وتفوّق بثقة</p>
</header>
<div class="wrap">
"""

FOOT = """  <footer>
    <a href="{BASE}">صفحة التحميل</a> · <a href="{BASE}">فهمور لأولى ثانوي</a><br>
    المحتوى من كتب وزارة التربية والتعليم، الترم الأول.
  </footer>
</div>
</body>
</html>
"""

DL = """  <div class="card">
    <a class="btn" href="{BASE}fahmoor.apk" download>حمّل التطبيق مجانًا</a>
    <p class="meta">الإصدار ٢٠ · ١٫٤ ميجا · أندرويد ٥ وأحدث</p>
  </div>
"""

e = html.escape


def write(fname, title, desc, kw, body):
    ld = {"@context": "https://schema.org", "@type": "EducationalOccupationalProgram",
          "name": title, "description": desc, "url": BASE + fname,
          "provider": {"@type": "Organization", "name": "فهمور"},
          "educationalLevel": "الصف الأول الثانوي", "inLanguage": "ar"}
    page = HEAD.format(title=e(title), desc=e(desc), kw=e(kw), canon=BASE + fname,
                       ld=json.dumps(ld, ensure_ascii=False), CSS=CSS, BASE=BASE)
    page += body + FOOT.format(BASE=BASE)
    io.open(os.path.join(ROOT, fname), "w", encoding="utf-8").write(page)


pages = ["index.html"]
for sub in cur["subjects"]:
    slug = EN[sub["id"]]
    fname = "subject-%s.html" % slug
    lessons = [l["name"] for u in sub["units"] for l in u["lessons"]]
    units = len(sub["units"])
    title = "%s أولى ثانوي الترم الأول — ملخصات وأسئلة" % sub["name"]
    desc = ("%s لأولى ثانوي الترم الأول: %d وحدات و%d درس، ملخص كل درس وأسئلته من كتاب الوزارة، "
            "جوه تطبيق فهمور المجاني." % (sub["name"], units, len(lessons)))
    kw = "%s أولى ثانوي, ملخصات %s, أسئلة %s, منهج أولى ثانوي الترم الأول, فهمور" % (
        sub["name"], sub["name"], sub["name"])
    body = '  <div class="card">\n    <h1 class="t">%s — الصف الأول الثانوي، الترم الأول</h1>\n' % e(sub["name"])
    body += "    <p>مادة %s فيها %d وحدات و%d درس في الترم الأول. كل درس ليه ملخص من كتاب الوزارة وأسئلة عليه جوه التطبيق.</p>\n  </div>\n" % (
        e(sub["name"]), units, len(lessons))
    body += DL.format(BASE=BASE)
    for u_i, unit in enumerate(sub["units"], start=1):
        body += '  <div class="card">\n    <h2>%s</h2>\n    <ul class="les">\n' % e(unit["name"])
        for lesson in unit["lessons"]:
            body += "      <li>%s</li>\n" % e(lesson["name"])
        body += "    </ul>\n  </div>\n"
    write(fname, title, desc, kw, body)
    pages.append(fname)

sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
for p in pages:
    sm.append("  <url><loc>%s%s</loc><changefreq>weekly</changefreq><priority>%s</priority></url>"
              % (BASE, "" if p == "index.html" else p, "1.0" if p == "index.html" else "0.8"))
sm.append("</urlset>")
io.open(os.path.join(ROOT, "sitemap.xml"), "w", encoding="utf-8").write("\n".join(sm) + "\n")
io.open(os.path.join(ROOT, "robots.txt"), "w", encoding="utf-8").write(
    "User-agent: *\nAllow: /\n\nSitemap: %ssitemap.xml\n" % BASE)
print("PAGES", len(pages), "| lessons listed:", "ok")
