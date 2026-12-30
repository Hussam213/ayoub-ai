# FAHMOOR — build & state notes (agent)

## الحالة الآن (آخر تحديث 29/12 2:02ص) — اقرأ هذا أولًا
- **المحتوى اكتمل بالكامل: 185 ملخصًا / 1572 سؤالًا، 185/185 درسًا في 9 مواد.** (برمجة 62، عربي 22، رياضيات 17، تاريخ 15، علوم 14، إنجليزي 30، فرنساوي 12، دين 9، فلسفة 4)
- المناهج مبنية كلها من كتب الوزارة الرسمية: إنجليزي 6 وحدات × 5 دروس، فرنساوي 4 وحدات × 3 دروس (Leçon 1–3).
- كل تغيير محتوى اتبنى واتمررت عليه **AppTest 15/15** واتزامن إلى /workspace/fahmoor/assets.
- جولة الجودة تمت: 28 مستمع نقر كلهم ينفذون فعلًا (لا أزرار ميتة)، صفحة المصادر فيها كارت أرقام المحتوى، اختيارات الاختبار تُخلط عشوائيًا (كانت الإجابة الصحيحة أول اختيار دائمًا)، اختبار AppTest جديد يضمن 5 حقول + 5 أسئلة لكل درس → **AppTest 15/15**.
- **APK النهائي جاهز وموقّع:** /workspace/fahmoor-build/fahmoor-1.0-final-v4.apk (versionCode 4، 1.4MB، SHA256 97d5d17bf559a3b3a4240c5a1e1cce881138a3d5260ff9bf1d5d1684deb4e7af) — اتسلّم للمنسّق 2:12ص وهو الملف النهائي.
- **المتبقي:** تجربة المستخدم على جهازه (مفيش جهاز/محاكي هنا — التحقق من الشاشات عبر Robolectric فقط)، وأي إصلاح يطلبه من ملاحظاته. تقرير الصبح اتسلّم للمنسّق 2:00ص.
- ملاحظات محتوى: دروس الاستماع في الإنجليزي/الفرنساوي مبنية من مفردات الكتاب وتدريباته لأن نص التسجيل الصوتي غير متاح في النسخة الرقمية (موسومة «غير متحقق» حيث يلزم).


## Build (workspace box)
- Toolchain lives in /tmp (re-download if the box was rebuilt):
  - Android build-tools 34: /tmp/android/android-14 (aapt2, d8, zipalign, apksigner)
  - Android platform jar: /tmp/android/android-35/android.jar
  - JDK 17: /tmp/jdk  (system java is a JRE only, no javac)
  - Maven: /tmp/maven (only needed for the Robolectric tests)
- `cd /tmp/fahmoor && ./build.sh` → build/app-aligned.apk (build.sh sets JAVA_HOME=/tmp/jdk)
- Sign: keystore at /workspace/fahmoor-build/fahmoor.jks, pass in /workspace/fahmoor-build/keystore-pass.txt
  `apksigner sign --ks ... --out build/fahmoor-1.0.apk build/app-aligned.apk`

## Tests (Robolectric, JVM)
- Project: /tmp/fahmoor-test (pom.xml + src/test/java/com/fahmoor/app/AppTest.java)
- `cd /tmp/fahmoor-test && mvn test` (JAVA_HOME=/tmp/jdk)
- Needs: android:android:34 installed in ~/.m2, androidx.annotation/monitor/espresso-idling-resource installed as jars,
  and /tmp/fahmoor/build/gen on the source path (build-helper plugin).
- Assets are NOT visible to Robolectric; Data.readAsset falls back to the test classpath, so copy
  assets/curriculum.json + summaries.json into /tmp/fahmoor-test/src/test/resources after every content change.
- Current: 7/7 tests green.

## Source of truth for content
- Official ministry books (2026/2027, Term 1) downloaded to /tmp/books (blob: elearnningcontent.blob.core.windows.net/elearnningcontent/2026_2027/Secondry/Secondry1/Term1/StudentBook/).
- Text-extractable: ICT, Philosophy, Integrated Science, English, French, story.
- Scanned (need visual reading at 105–200 dpi via pdftoppm + tools read): Arabic, Nahw, History, Math, Deen.
- Term 2 folder name unknown (Term2/StudentBook 404) — find it before phase 3 for term 2.

## Content status (T1)
- 9 subjects, 43 units, 93 lessons with page numbers; 8/9 subjects verified.
- Arabic: 3 unit names verified, lessons pending. Nahw + story pending.
- summaries.json is still empty: summaries are the next big block (phase 4).

## Next steps
1. Arabic index at high dpi → fill lessons; Nahw + story.
2. Write summaries (detail/medium/quick + terms + laws) grounded in the book text; add question bank after.
3. Then: AI teacher, Firebase accounts, admin panel, notifications.

## Progress ledger (updated 29/12 12:53ص)
- ملخصات جاهزة: 67 (isci 14، phil 4، hist 15، math 17، ara 17)
- أسئلة: 479 سؤالًا على 65 درسًا
- العربي: 17/22 (التالي ara-3-2 إعمال اسم المفعول ص60 = PDF 66)
- باقي: prog 34، deen 9، eng، fre
- الاختبارات: AppTest 11/11 بعد كل دفعة
- ٢٩/١٢ ١٢:٥٥ص: طلب خزنة لتوكن بوت تليجرام اتبعت للمين (request_JFDSNABJZXPOMCEEALQUGCLNQRICT3SN) — مستني إشعار التحفيظ.
- ٢٩/١٢ ١:٥٩ص: وسيط تليجرام خلص — Cloudflare Worker «fahmoor-suggest» منشور ومختبر (٥ اختبارات سلبية + إرسال فعلي وصل، message_id 328). التطبيق بيبعت للوسيط الأول (Relay.java + INTERNET permission) والاحتياطي زي ما هو. AppTest 11/11. التوكن secret على الـWorker بس.

- ara-3-2 «إعمال اسم المفعول» (كتاب ص60-61) — ملخص + 8 أسئلة — 68 ملخصًا / 487 سؤالًا (28/12 12:07ص)- ara-3-3 «ابدأ بنفسك — أبو الأسود الدؤلي» (كتاب ص62-66) — ملخص كامل + 9 أسئلة — 69 ملخصًا / 496 سؤالًا (29/12 12:12ص)
- ara-3-4 «الشعر في العصر الأموي» (كتاب ص66-69) — ملخص + 8 أسئلة — 70 ملخصًا / 504 أسئلة (29/12 12:13ص)
- ara-3-5 «آداب صناعة الكتاب» (كتاب ص71-75) — ملخص كامل + 8 أسئلة + تصحيح عنوان الدرس في المنهج — 71 ملخصًا / 512 سؤالًا (29/12 12:14ص)
- ara-3-6 «النثر في العصر الأموي» (كتاب ص76-78) — ملخص + 7 أسئلة — **العربي خلص 22/22** — 72 ملخصًا / 519 سؤالًا (29/12 12:16ص)
- prog-1-1 «المعلومات والوسائط» (كتاب ICT ص7-8) + عناوين وحدة 1 — 73 ملخصًا / 528 سؤالًا (29/12 12:17ص)
- prog-1-2 «أخلاقيات المعلومات» (كتاب ICT ص11) — 74 ملخصًا / 536 سؤالًا (29/12 12:18ص)
- prog-1-3 «المشاكل مع الهواتف الذكية ووسائل التواصل» (ص11-12) — **وحدة البرمجة 1 خلصت** — 75 ملخصًا / 544 سؤالًا (29/12 12:19ص)

### التالي فورًا (بعد 1:15ص)
- **التقدم: 125 ملخصًا / 1010 سؤالًا.** المكتمل: العلوم المتكاملة 14/14، الرياضيات 17/17، التاريخ 15/15، الفلسفة 4/4، العربي 22/22، **البرمجة 41/62** (وحدات 1-12 كاملة + prog-13-1/2/3).
- **البرمجة المتبقي (21 درسًا):** وحدة 13 من prog-13-4 إلى prog-13-12 = «إنشاء صفحة ويب ثابتة» (ص198)، «إنشاء صفحات ويب تفاعلية»، «عرض تقديمي لموقع الويب»، «تطوير تطبيق اختبارات»، «مراجعة تطبيق الاختبارات»، «تطوير لعبة تكسير القوالب (١) و(٢)»، «ملخص لعبة تكسير القوالب»، «عرض تقديمي — قيد التأكد».
  - ملف ICT: صفحات 197-219 في `ict_full.txt` (صفحة الملف = صفحة الكتاب − 1 تقريبًا).
- **ثم الدين 9 دروس** (deen-1-1…deen-3-3) من `deen_islamy_1sec_t1_t2.pdf` (كتاب مطبوع — يحتاج قراءة صور).
- **الإنجليزي والفرنساوي: وحدات بلا دروس في curriculum.json (0 lessons)** — لازم استخراج دروسهما من `English_1sec_t1.pdf` و`Une_deuxieme_langue_francaise_Sec1_Tr1.pdf` وبناء curriculum قبل المحتوى.
- كل درس: /tmp/wk/<id>_detail.txt + <id>_rest.py → build → AppTest 11/11 → نسخ إلى /workspace/fahmoor/assets → سطر في STATE.
- نص ICT: لام-ألف تظهر معكوسة — اكتب العربي الصحيح يدويًا.
- prog-13-4 «إنشاء صفحة ويب ثابتة» (ص201) — 126 ملخصًا / 1018 سؤالًا (29/12 1:13ص)
- prog-13-5 «إنشاء صفحات ويب تفاعلية» (ص205) — 127 ملخصًا / 1026 سؤالًا (29/12 1:14ص)
- prog-13-6 «عرض تقديمي لموقع الويب» (ص207) — 128 ملخصًا / 1034 سؤالًا (29/12 1:15ص)
- prog-13-7 «تطوير تطبيق اختبارات» (ص208-209) — 129 ملخصًا / 1042 سؤالًا (29/12 1:16ص)
- prog-13-8 «مراجعة تطبيق الاختبارات» (ص210) — 130 ملخصًا / 1050 سؤالًا (29/12 1:17ص)
- prog-13-9 «تطوير لعبة تكسير القوالب (١)» (ص211-212) — 131 ملخصًا / 1058 سؤالًا (29/12 1:18ص)
- prog-13-10 «تطوير لعبة تكسير القوالب (٢)» (ص213-214) — 132 ملخصًا / 1067 سؤالًا (29/12 1:17ص)
- prog-13-11 «ملخص لعبة تكسير القوالب» (ص215-216) — 133 ملخصًا / 1075 سؤالًا (29/12 1:18ص)
- prog-13-12 «عرض تقديمي للعبة تكسير القوالب المطورة» (ص217) — البرمجة اكتملت 62/62 — 134 ملخصًا / 1083 سؤالًا (29/12 1:19ص)
- deen-1-1 «الإيمان بالله الواحد الأحد» (ص6-10) + deen-1-2 «النظافة من الإيمان» (ص11-16) — 136 ملخصًا / 1100 سؤالًا (29/12 1:22ص)
- deen-1-3 «حكمة الرسول ﷺ ورحمته» (ص17-25) — الوحدة الأولى اكتملت — 137 ملخصًا / 1110 سؤالًا (29/12 1:23ص)
- deen-2-1 «الزواج في الإسلام» (ص26-31) — 138 ملخصًا / 1119 سؤالًا (29/12 1:25ص)
- deen-2-2 «الرسول ﷺ زوجًا» (ص32-38) — 139 ملخصًا / 1129 سؤالًا (29/12 1:26ص)
- deen-2-3 «الزوجة المجادلة» (ص39-49) — الوحدة الثانية اكتملت — 140 ملخصًا / 1138 سؤالًا (29/12 1:28ص)
- deen-3-1 «الاستعداد ليوم القيامة بالعمل الصالح» (ص50-54) — 141 ملخصًا / 1147 سؤالًا (29/12 1:29ص)
- deen-3-2 «الدعاء ودوام الصلة بالله تعالى» (ص55-58) — 142 ملخصًا / 1156 سؤالًا (29/12 1:30ص)
- deen-3-3 «الرسول ﷺ صاحبًا» (ص59-62) — 143 ملخصًا / 1166 سؤالًا — الدين 9/9 كامل (29/12 1:35ص)
- الإنجليزي: منهج 6 وحدات × 5 دروس (30 درسًا) بأسماء وصفحات من الكتاب الرسمي — المحتوى لم يُكتب بعد (29/12 1:34ص)
- إنجليزي eng-1-1..eng-1-3 (قراءة الوحدة 1 + الاستماع + Past Simple/Continuous) — 146 ملخصًا / 1192 سؤالًا (29/12 1:37ص)
- إنجليزي eng-1-4 + eng-1-5 (الوحدة 1 كاملة 5/5: Where Pride Begins + Essay Structure) — 148 ملخصًا / 1209 سؤالًا (29/12 1:37ص)
- إنجليزي eng-2-1 + eng-2-2 (The Warm Bread + Planting Trees) — 150 ملخصًا / 1226 سؤالًا (29/12 1:39ص)
- إنجليزي eng-2-3..eng-2-5 (Voluntary Work + Serving the Community + Descriptive Essay) — الوحدة 2 كاملة 10/30 — 153 ملخصًا / 1252 سؤالًا (29/12 1:41ص)
- إنجليزي eng-3-1..eng-3-3 (When Appearances Lie + Wise Choices + Conditionals) — 156 ملخصًا / 1278 سؤالًا (29/12 1:41ص)
- إنجليزي eng-3-4 + eng-3-5 (The Truth Trap + Essay Plan) — الوحدة 3 كاملة 15/30 — 158 ملخصًا / 1295 سؤالًا (29/12 1:42ص)
- إنجليزي eng-4-1..eng-4-3 (Go Green + One Bag at a Time + Gerund/Infinitive) — 161 ملخصًا / 1322 سؤالًا (29/12 1:43ص)
- إنجليزي eng-4-4 + eng-4-5 (Helping Our Community + Formal Email) — الوحدة 4 كاملة 20/30 — 163 ملخصًا / 1338 سؤالًا (29/12 1:44ص)
- إنجليزي eng-5-1..eng-5-3 (Why Learning a Foreign Language + My Journey + Countable/Uncountable) — 166 ملخصًا / 1365 سؤالًا (29/12 1:45ص)
- إنجليزي eng-5-4 + eng-5-5 (Ramy's Journey + Informal Email) — الوحدة 5 كاملة 25/30 — 168 ملخصًا / 1381 سؤالًا (29/12 1:46ص)
- إنجليزي eng-6-1..eng-6-3 (The Modern Job Hunt + Job Interview/STAR + Articles) — 171 ملخصًا / 1409 سؤالًا (29/12 1:47ص)
- إنجليزي eng-6-4 + eng-6-5 (My Resume + CV Structure) — الإنجليزية 30/30 كاملة — 173 ملخصًا / 1427 سؤالًا (29/12 1:48ص)
- الفرنسية: منهج مبني من الكتاب الرسمي = 4 وحدات × 3 دروس (fre-1-1…fre-4-3، وعنوان الوحدة 4 «Le Club des athlètes») + محتوى fre-1-1..fre-1-3 — 176 ملخصًا / 1452 سؤالًا (29/12 1:50ص)
- الفرنسية fre-2-1..fre-2-3 (الوحدة 2 كاملة) — 179 ملخصًا / 1476 سؤالًا (29/12 1:52ص)
- الفرنسية fre-3-1..fre-3-3 (الوحدة 3 كاملة) — 182 ملخصًا / 1500 سؤال (29/12 1:53ص)
- الفرنسية fre-4-1..fre-4-3 — الفرنسية 12/12 كاملة — 185 ملخصًا / 1572 سؤالًا — المحتوى 185/185 درسًا في 9 مواد (29/12 1:54ص)
- جولة جودة: كل درس أصبح 5+ أسئلة (1572 سؤالًا) و3+ قواعد؛ hist-1-1 وhist-1-2 كانا بلا أسئلة فأُضيف لهما (29/12 1:56ص)
- تحسين اختيارات الاختبار: ترتيب الاختيارات عشوائي ثابت لكل سؤال (كانت الإجابة الصحيحة أول اختيار دائمًا) — توزيعها الآن 22% أول (29/12 1:57ص)
- صفحة المصادر: أضفنا كارت أرقام المحتوى (185 درسًا/9 مواد/185 ملخصًا/1572 سؤالًا) وسطر «غير متحقق» لدروس الاستماع (29/12 1:58ص)
- اختبار جودة جديد في AppTest: كل درس له 5 حقول ملخص + 5 أسئلة على الأقل — AppTest 12/12 أخضر (29/12 1:58ص)
- بناء APK النهائي الموقّع: /workspace/fahmoor-build/fahmoor-1.0-final.apk — versionCode 2، 1.4MB، التحقق من التوقيع ناجح، الأصول (curriculum/summaries/questions + خط Cairo) مضمّنة (29/12 1:59ص). لم يُرسل.
- 29/12 2:00ص: APK نهائي (versionCode 2) اتسلّم للمنسّق كمرفق مع SHA256 وتقرير الصبح، بناءً على طلبه الصريح. قبل كده كان ممنوع إرسال أي APK.
- مراجعة عيّنة prog-1-2 مقابل كتاب ICT: المحتوى مطابق للكتاب؛ صحّحنا عنوانًا داخليًا كان مكتوب «الدرس ١-٣» والمحتوى في الحقيقة داخل الدرس ١-٢ (29/12 2:01ص)
- 29/12 2:02ص: أُرسل بناء 3 (fahmoor-1.0-final-v3.apk، SHA256 28ae77…) بدل بناء 2 بعد تصحيح عنوان داخلي في prog-1-2. AppTest 15/15. مراجعة عيّنات أسئلة (18 سؤالًا عشوائيًا في 5 مواد) كلها صحيحة.
- مراجعة عيّنة deen-2-3 مقابل ص39-41 من كتاب الدين: العنوان والأهداف والمقدمة وكفارة الظهار مطابقة؛ صحّحنا صياغة الأهداف (29/12 2:11ص)
- 29/12 2:12ص: بناء 4 (SHA256 97d5d17b…) هو النهائي المُسلّم، فيه تصحيحا العيّنات. AppTest 15/15.
- 29/12 2:12ص: المنسّق قفل البناء على v4. وقفنا الشغل. قلّلنا المتابعة الدورية لـ12 ساعة بشرط «عيب حرج فقط» وشيلنا تنبيه 7ص.
- 29/12 12:53م: عيب حرج اتصلح — build.sh كان بيحط classes.dex جوّه مجلد dex/ فكل النسخ قبل v5 كانت مش هتتثبت. اتصلح + اتضاف حماية في build.sh تفشل البناء لو classes.dex مش في الجذر. v5 اتسلّم (SHA ceee8404…).
- 29/12 12:53م: اتأكدنا إن حماية build.sh بتفشل فعلًا لو رجع الغلط القديم (جرّبنا النسخة الغلط → BUILD_FAIL ثم رجعنا الصح → BUILD_OK).
- 29/12 1:04م: ملاحظات المستخدم ١+٢ اتعملوا: رندر ماركداون بسيط (Md.java) يخفي ** و # ويحوّل العريض لعناوين، وتكبير خط الملخصات 12.5→13.5 مع مسافة سطور أوسع. اختبار جديد يضمن عدم ظهور الماركداون. AppTest 16/16. البناء جاهز ولم يُرسل (في انتظار باقي الملاحظات).
- 29/12 1:06م: ملاحظة ٢ اتنفذت: عارض PDF جوه التطبيق (PdfScreen بـ PdfRenderer: HEAD يعرض الحجم، تحميل بمؤشر نسبة، تخزين في cacheDir، عرض صفحة بصفحة مع تكبير/تصغير ورقم صفحة، أخطاء واضحة + أعد المحاولة، حماية ذاكرة 6MP). تاب خامس «كتب الوزارة» في الشريط السفلي (٥ تابات). أزرار المصادر والمواد بقت تفتح العارض جوه التطبيق. AppTest 18/18.
- 29/12 1:15م: سبع ملاحظات المستخدم اتنفذت في التطبيق: (1) ماركداون+خط، (2) عارض PDF جوه التطبيق + تاب كتب الوزارة، (3) صفحة اقتراحات جديدة بزر واحد وصورة مضغوطة وإخفاء الطريقة، (4) مدرس فهمور (شاشة + /ask في الWorker)، (5) إشعارات محلية بإعداداتها، (6) تحديث ذاتي (dialog + شريط + تنزيل + تحقق SHA + مثبت + FileProvider)، (7) دعوة صديق برابط واحد في Links.java. AppTest 21/21. بناء 6 جاهز: /workspace/fahmoor-build/fahmoor-1.0-final.apk (SHA d42dfb51…)، وversion.json في /workspace/fahmoor-pages.
- عطل مؤقت: CHAT_ID في الWorker اتحول لـ"PENDING" وقت النشر فالتليجرام واقف لحد ما نرجّع رقم المحادثة (محتاج المستخدم يبعت رسالة للبوت مرة).
- 29/12 1:16م: /ask متأكد إنه بيرجع 503 لما مفيش مفتاح (والتطبيق بيوري «مش قادر أرد دلوقتي»). الـWorker منشور (version acba87ca) وفيه /diag مؤقت لقراءة رقم محادثة البوت. مستني: (أ) المستخدم يبعت رسالة للبوت، (ب) موافقة توكن GitHub، (ج) مفتاح Gemini في الخزنة.
- 29/12 1:22م: طلب «المدرس يعرف المنهج كله» اتنفذ: Search.java (بحث محلي أوفلاين: توحيد الحروف العربية + شيل التشكيل + كلمات حشو + IDF على ١٨٥ درس) بيختار أفضل ٤ مقاطع + الدرس المفتوح (حد ٦٠٠٠ حرف) وبيبعتهم للمدرس كمرجع، والتطبيق بيكتب تحت الرد «من: …» بأسماء الدروس. برومبت الـWorker بقى: جاوب من المقاطع بس + اذكر اسم الدرس + «مش في منهج الترم الأول اللي عندي» لو مش موجود. الموديل بقى gemini-3.1-flash-lite (2.0/2.5 مقفولين للحسابات الجديدة، 3.8 مشغول). AppTest 26/26 (٥ اختبارات جديدة للبحث). بناء 8: SHA 1745d0d8…، 1,427,880 بايت.
- 29/12 1:22م: الـWorker منشور (version 26c223e4). مفتاح Gemini محتاج موافقة الخزنة (sandbox_not_allowed) — اللينك اتبعت للمنسّق.
- 29/12 1:19م: اتأكدنا إن Pages بقى شغال: version.json بيرجّع JSON صح وfahmoor.apk بيرجّع 200 بحجم مطابق (بناء 7 وقتها). سبب التأخير كان build لسه شغال.
- 29/12 1:28م: بناء 9 منشور: تحسين ترتيب البحث (كثافة + تغطية + دفعة لاسم الدرس + فلتر نتايج ضعيفة) و٦ مقاطع بحد ٧٠٠٠ حرف. AppTest 28/28. SHA 4cd96eba…، 1,427,880 بايت. version.json بيرجّع versionCode 9 من Pages.
- 29/12 1:26م: مفتاح Gemini اتحفظ كـsecret GEMINI_KEY، والمدرس ردّ فعليًا: جواب من درس «الخواص الكيميائية للماء»، ورفض صريح «مش في منهج الترم الأول اللي عندي» لسؤال بره المقاطع (٣/٣). ضفت fallback على ٣ موديلات.
- 29/12 1:29م: بوت جديد للفهمور @FahmoorApp_bot، التوكن secret باسم BOT_TOKEN، مفيش webhook. مستني المستخدم يبعتله رسالة عشان نقرأ CHAT_ID ونختبر نص + صورة. /diag لسه موجود مؤقتًا (بيرجّع ids بس) ولازم يتشال بعد ضبط CHAT_ID.
- 29/12 1:33م: CHAT_ID اتظبط = 6976413396 (HUSSAM). الدرس: `--keep-vars` مش بياخد [vars] من wrangler.toml — الحل إن CHAT_ID وBOT_TOKEN يتحطوا كـsecrets. اختبار التوصيل: نص `{"ok":true,"kind":"text","id":13}`، صورة `{"ok":true,"kind":"photo","id":14}`. /diag اتشال (404 دلوقتي). /ask شغال بعد النشر. الـWorker بيرجّع message_id وسبب الفشل في الردود.
- 29/12 1:53م: بناء 10: (١) فهرس المنهج كامل (٨٤٤٥ حرف) بيتبعت مع كل سؤال + ٤–٦ مقاطع، (٢) تعليمات فهمور: شخصية مصرية + استدلال خطوة بخطوة + قايمة من الفهرس/محتوى من المقاطع/«مش لاقي الدرس ده»/اعتذار لو بره المنهج، (٣) تاب المدرس في الشريط السادس (٦ تابات، ٥٩–٦٠dp للتاب على ٣٦٠dp)، (٤) رد محلي على أسئلة الفهرس كاختصار، (٥) منع سطر «من:» عند الرفض، (٦) دفعة اسم المادة ×١.٨ + كلمات عامة في الستوب. AppTest 36/36. SHA cec388c8…، 1,427,880 بايت، متحقق من Pages.
- 29/12 1:53م: اختبرت ٨ أسئلة حقيقية على /ask بالسياق الفعلي (فهرس+مقاطع): دروس التاريخ، فهرس العربي، وحدات العلوم، كام درس في الرياضيات، الوحدة الأولى، شرح الخواص الكيميائية للماء، بشاميل (رفض), انت مين (شخصية). كلها ردت صح.
- 29/12 2:18م: صفحة التنزيل اتنشرت: https://hussam213.github.io/ayoub-ai/fahmoor/ (index.html 5,519 بايت + logo.png 60 كيلو). عربي RTL، بنفسجي/ذهبي/أوف وايت، خط Cairo، زرار تحميل مباشر + الإصدار والحجم، ٦ مميزات، ٣ خطوات تثبيت بأرقام عربية. متحققة بصريًا في متصفح على 390×844 (سكرين شوتين). version.json وfahmoor.apk لسه 200.
- 29/12 2:33م: بناء 11: إصلاح شارة المادة (كانت أول حرف «ا» = يتقري 1) → بقت عدد الوحدات + سطر «X وحدة · Y درس» في HomeScreen وSubjectsScreen. AppTest 36/36. SHA d8d9ff8b…، متحقق من Pages.
- 29/12 2:33م: صفحة التنزيل: قسم «شوف التطبيق من جوه» بقى كاروسيل أفقي بـ١٤ صورة (webp ٣٦٠ عرض، جودة ٦٦، إجمالي ٢٠٦ كيلو، lazy-load، scroll-snap). الصور من بناء 10 (فيها الشارة القديمة) — هتتبدل لما يجي صور من 11.
- 29/12 2:39م: بناء 13: فحص التحديث مع كل فتح (onCreate + onResume) بدون throttle، حماية من فحصين متزامنين في نفس الفتح، والشريط الأصفر بيظهر أول ما يلاقي نسخة أحدث (الديالوج مش إجباري). AppTest 38/38. SHA 402cc2c3…، متحقق من Pages (versionCode 13). بناء 12 (throttle ساعة) اتجاوزه المستخدم قبل التسليم.
- 29/12 2:53م: بناء 14: (١) الاختبار الشامل — ExamBuilder (توزيع دور بدور على الوحدات + shuffle + بدون تكرار) + FullExamScreen (اختيار متعدد/كل المواد/١٠-٢٠-٣٠-الكل + عدّاد المتاح + رسالة لو مش كفاية) + كارت «راجع اللي غلط» في نتيجة ExamScreen + زرار على الرئيسية. (٢) ليلة الامتحان — /night في الـWorker (نفس مفتاح Gemini، تعليمات تمنع التنبؤ بالامتحان) + Night.material (٢٣,٩٢٧ حرف) + تخزين مرة واحدة لكل مادة في Store + NightScreen (حالات: اختيار مادة/تجهيز/فشل+إعادة/مخزن) + اختبار سريع ١٠ أسئلة + زرار على الرئيسية. AppTest 48/48. SHA bc7631eb…، 1,436,072 بايت، متحقق من Pages.
- 29/12 3:15م: بناء 16: (١) شاشة النتيجة: درجة «X من Y» + نسبة + تقدير مصري + «صح/غلط/مساب» + قسم «مراجعة الاختبار» بكل الأسئلة وفلتر (الكل/غلط/صح) وعدّادات، وتتبّع إجابات الطالب في ExamScreen (picks). (٢) جدول المذاكرة: Sched.java (أولوية بالمواد الأقل تقدمًا + دروس أقل من ٦٠٪، perDay مقيّد بالساعات، المتأخر بينزل على النهاردة بدون إعادة بناء، adherence) + Store plan* + ScheduleScreen (سؤالين: ساعات/تاريخ امتحان) + مهام النهاردة في PlanScreen + زرار على الرئيسية. AppTest 58/58. SHA 4074edc3…، 1,444,264 بايت، متحقق من Pages.
- ملاحظة معلّقة: الأرقام في التطبيق إنجليزي (2 من 3)؛ لو المستخدم عايز عربي لازم تحويل شامل.

## build 20 (2026-12-29)
- Analytics.java: SHA-256(ANDROID_ID|fahmoor-v1)[:16] hex → POST /hit type=install, once per install (SharedPreferences fahmoor_stats.sent). Wired in MainActivity.onCreate in try/catch.
- Tests: 64/64 green (added analyticsDeviceIdIsStableAndHashed, analyticsSendsOnceOnly).
- APK sha256 d9643af514407969a092290f0d8faa9f5befb131530acaebdc02551471825965, 1,444,264 bytes, versionCode 20. Live on Pages + version.json=20.
- index.html rebuilt from scratch (had lost its <style> entirely — that was the broken layout): centered 640px container, 6 cropped screenshots (shot-c01/02/04/06/09/10.webp, crop 360x716+0+34 removes status+nav bars) in CSS phone frames, horizontal scroll-snap carousel, keyword wall removed (kept in meta/JSON-LD/sitemap).
- stats.html dashboard live at /fahmoor/stats.html, key-protected via /stats?key=.
- KV fahmoor-stats counters reset to 0/0 after test hits removed.

## Search Console (2026-12-29)
- Property verified: URL prefix https://hussam213.github.io/ayoub-ai/fahmoor/ on Google account ayoub.ai.info@gmail.com (Ayoub Ai).
- Verification method: HTML file. **FILE MUST NEVER BE DELETED**: fahmoor/google5e08082e2b775ca5.html (content: "google-site-verification: google5e08082e2b775ca5.html"). Add to any deploy/cleanup allowlist; never delete root files.
- sitemap.xml submitted (11 URLs); status "Couldn't fetch" right after submit — normal, Google retries.
- Request indexing failed twice ("We had a problem submitting your indexing request") — retry in a later run once sitemap is read.
- Site now: index.html + 9 subject-*.html + free-app.html + stats.html; sitemap has 11 locs. All 257 generated SEO pages deleted (404 live).

## build 21 (2026-12-29) — الاسم الظاهر «فهمور ثانوي»
- App label strings.xml، Data.appName، curriculum meta.app، splash/header، about، developer info، invite message، update dialog. لم يُغيَّر: package، البوت، اللوجو.
- SHA256 800ff6e47cb000728f61f08b61ac551e6e6930ed032a3817cd9a42b775e0e76a, versionCode 21. Tests 64/64.
- الموقع: 11 صفحة بقت «فهمور ثانوي» (title/h1/meta/OG/JSON-LD/footer).
- IndexNow: key 37af99a148c005ff235e632dfcd0ce6e.txt في الجذر، ping api.indexnow.org → 202 Accepted (11 URL).
- Bing Webmaster Tools: الموقع مضاف عن طريق Import from GSC بحساب ayoub.ai.info@gmail.com، والsitemap مستورد.
- backlink من https://hussam213.github.io/ayoub-ai/ لايف. portfolio/click: التوكن مالوش صلاحية كتابة (403).
- Request indexing في GSC لسه بيرجع "Oops" — retry في wake كل 3 ساعات.

## build 22 (2026-12-29) — حماية من النسخ والتعديل (طبقة داخلية، بدون تغيير ظاهر)
- Sec.java: فحص توقيع SHA-256 للشهادة (088d06f1…), فك تشفير AES-256-GCM في الذاكرة، فحص بصمة classes.dex، كشف root/emulator.
- المفتاح بيتجمّع وقت التشغيل: XOR لـ3 أجزاء + (i*31) + بصمة الشهادة. مش مخزّن كنص.
- tools/protect.py: gzip ثم AES-GCM لـ curriculum/questions/summaries + بصمة الـdex → assets/data/content.enc. مفيش JSON صريح في الـAPK.
- build.sh: R8 (--release, proguard-rules.pro) بدل d8، ولو فشل يرجع لـd8. dex 160KB → 124KB.
- الحجم النهائي 1,431,867 بايت (أصغر من build 21). SHA256 f5abb7b32408535aaed4860eb9e6240f5c950b4396e7ba709245ae57f07fdc7b، versionCode 22.
- الاختبارات 66/66 (زدت: crypto round-trip + مفتاح غلط يفشل + Sec مايكسرش).
- الـUI متطابق مع build 21 (رندر Robolectric للمقارنة).

## build 23 (2026-12-29) — إصلاح كراش 22
- سبب الكراش المرجّح: R8 (تصغير/تعتيم) — اتشال خالص، رجعنا d8. dex 168KB.
- المفتاح مبقى معتمد على بصمة التوقيع (كان ممكن يفشل فك التشفير) — دلوقتي من الأجزاء بس؛ التوقيع بيتحقق في طبقة تانية.
- فحص التوقيع/السلامة warn-only دلوقتي (Sec.strict=false) — مش بيرفض الفتح.
- Crash.java + ErrorScreen.java: uncaught handler يبعت نوع crash بالـversionCode ويفتح شاشة «حصل خطأ، افتح الموقع».
- worker: /hit يقبل type=crash (v=versionCode) و/stats بيرجع crashes{} — اتحقق: counted:true ثم false، و{'22':1}.
- SHA256 440d1e882fbf48dff94f66773cccc72e82b7d610e06a4a46c60384a59685c0ee, versionCode 23. Tests 67/67.
- إموليتور/adb غير متاحين في البيئة — الاختبار الفعلي على الجهاز عند المستخدم.

## build 24 (2026-12-29) — إزالة الحماية كاملة (خطة احتياطية)
- اتشال: التشفير (رجعت JSON عادية في assets)، R8 (d8)، فحص التوقيع/السلامة (مفيش بوابة في MainActivity).
- اتساب: شاشة الخطأ Crash/ErrorScreen + تبليغ crash (مش بتمنع أي حاجة).
- **باگ اتكشف واتصلح**: نسخ 21–23 كانت بتشيل curriculum.json قديم من /tmp/fahmoor/assets (meta.app = «فهمور»)، فالهيدر جوه التطبيق كان بيعرض الاسم القديم. دلوقتي meta.app = «فهمور ثانوي» ومتأكد من الـAPK اللايف.
- SHA256 78bfc45c539a9455cdce7fb3e39ae1a633b0e6a4c4d02512a0e89f74758afba5, versionCode 24, 1,438,161 بايت.
- الـAPK اللايف: 9 مواد / 185 درس / 185 ملخص / 185 مجموعة أسئلة، مفيش .enc، classes.dex في الجذر.
- **درس**: أي تعديل في assets لازم يتزامن لـ/tmp/fahmoor/assets قبل البناء (مصدر البناء هو /tmp/fahmoor).

## build 25 (2026-12-29) — المراجعة السريعة والبطاقات
- مراجعة المحتوى: 185/185 درس عندهم ملخص (detail+medium+quick) + terms + laws، و1572 سؤال. مفيش دروس ناقصة.
- Cards.java: يبني بطاقات من المصطلحات (وش=المصطلح، ضهر=التعريف بعد ":") والقوانين (وش=اسم الدرس). إجمالي ~2181 بطاقة.
- ReviewScreen.java: اختيار مادة → تاب «ملخص سريع» (quick لكل درس) + تاب «بطاقات» (flip + «أعرفها»/«راجعها تاني» + عدّاد + شاشة خلاص).
- Store: cards:<subjectId> set + isKnownCard/markKnownCard/unmarkKnownCard/knownCount/resetCards (+2 XP لكل بطاقة).
- زرار «المراجعة السريعة والبطاقات» على الرئيسية. الموقع: الميزة اتضافت في index + free-app.
- AppTest 70/70 (3 اختبارات جديدة: بناء البطاقات، شاشة المراجعة، حفظ التقدم + التاب).
- SHA256 06214df0c4c5489d22d6dbac96427999baaf744fad799a79a6210feff4bb5fc4, versionCode 25، متحقق من الـAPK اللايف (9/185/185/185).

## بناء 27–28 — التقييمات الأسبوعية (2026-12-29 ~22:27 EET)
- شاشة جديدة `AssessScreen` + محرك `Assess` + بيانات `assets/assessments.json`.
- الرئيسية فيها زرار «التقييمات الأسبوعية (أوراق الوزارة)».
- التدفق: مادة ← أسبوع ← أسئلة ← تصحيح ذاتي (درجة + الصح + الشرح) + «سؤال مقالي» مع الإجابة النموذجية لو موجودة.
- المفتاح في الشاشة: «الإجابات والشرح من إعداد فهمور — أوراق الوزارة مش بتحتوي على نموذج إجابة.»
- المحتوى الحالي: عربي الأسبوع الأول (11 MCQ + 4 مقالي) من `Arabic_Sec1_TR1_C_W1.pdf`، إنجليزي الأسبوع الأول (10 MCQ) من `English_Sec1_TR1_W1.pdf`.
- اختبارات: 74/74. بناء 27 SHA 2eec0287…، بناء 28 SHA dd2adffa…
- عربي: أسابيع 1–6 خلصوا (بناءات 30–33).
- الباقي: 7 أسابيع عربي + 8 مواد (رياضيات عربي/لغات، برمجة، علوم، تاريخ، فلسفة، فرنساوي، دين) — كلها قراءة بصرية للـPDF.

## بناء 29–41 — عربي كامل (2026-12-29 ~22:49 EET)
- عربي: **14 أسبوع كامل** جوه `assessments.json` (C_W1 + W2…W14) — كل أسبوع فيه MCQ بتصحيح وشرح + أسئلة مقالية مفتوحة.
- بناءات 29–41 (آخر SHA aa21432551c55de4e01b079f9432555d6b63d8ae5932396415d7cd432ba8fddd)، versionCode 41 لايف ومتحقق.
- الاختبارات 74/74 طول الوقت (اختبار التكامل بيمنع أي أسبوع بأقل من 3 عناصر أو MCQ ناقص).
- ملاحظة منهجية: أوراق العربي أغلبها مقالي/ورقة عمل، فبيدخل منها MCQ اللي إجابته واضحة بس، والباقي «سؤال مقالي».
- الباقي: رياضيات (عربي + لغات)، برمجة/AI، علوم متكاملة، تاريخ، فلسفة، فرنساوي، دين إسلامي.
- build 46: math weeks 1-5 assessments live (15 items W5).

## بناء 104 — التربية الدينية الإسلامية (14 أسبوعًا) ✅
- `deen` في assessments.json: 14 أسبوعًا، 98 عنصرًا (اختيار من متعدد + مقالي).
- المصدر: Islamic_AR_Sec1_TR1_W1..W14.pdf (كلها متاحة من الوزارة، لا 404).
- أوراق الدين لا تحمل إجابات نموذجية مطبوعة، فالعناصر المقالية (آيات/أحاديث تُكمل، وأسئلة «أجب») بلا إجابة نموذجية إلا ما ورد نصه في الورقة نفسها.
- أسئلة الورقة التي أعطت 3 بدائل أو بديلين فقط (اختيار) حُوّلت إلى «سؤال مقالي» بنص البدائل، لأن الاختيار من متعدد في التطبيق يحتاج 4 بدائل.
- اختبارات: 74/74. versionCode 104، SHA256 373c6e273892439f663ecc71b36fd4481cc15ad6c1a5771315832b2e3e0a4fe3.
## build 107 (2026-12-30 01:54)
- ara W10 + W11: passage + passageTitle + 14 + 13 model answers (by:fahmoor). Tests 75/75.
- SHA256 113663d406afb30216fdd1750de08d9fcf6f71c43dee209447ba483b01ee15be, size 1636845.
- Remaining ara: W12 (22 open), W13 (20), W14 (10). Then deen 69 open items.
## build 108 (2026-12-30 02:01)
- ara W12 + W13 + W14: passages + 22 + 20 + 10 model answers. Arabic COMPLETE (14/14 weeks passage + all 148 open answered). Tests 75/75.
- SHA256 24d24deb...3c23.
## build 109 (2026-12-30 02:04)
- deen W1-W7: 35 model answers (by:fahmoor). Tests 75/75. SHA256 ee8a7b48...2eb5.
## build 110 (2026-12-30 02:07)
- deen W8-W14: 34 model answers (by:fahmoor). Deen COMPLETE (74/74 open answered).
- Fix: W11 stem was "للزكاة ... أركان" — paper reads "للنكاح ... أركان: (أربع - خمس - ست - سبع)" -> answer four (إيجاب وقبول، ولي، شهود، مهر).
- Model answers now 775/775 across all nine subjects (ara 148, eng 70, math 47, prog 188, isci 69, hist 73, phil 65, fre 41, deen 74).
- Tests 75/75. versionCode 110, SHA256 7002d0c7a99e0f498e25162220930b70b84313390d0e08079af34c6c1a972bfe, size 1649133.
- Open: figure-dependent items (math 31 reference a drawing, isci 2 a graph, phil 19 "complete the diagram") — all answerable from the text givens; awaiting parent decision on embedding Ministry figure images.
- Missing Ministry papers (404): isci W6/W14, hist W1/W4, fre W14.
## build 111 (2026-12-30 12:50) — علوم W14 اتضافت، البناء جاهز محليًا ومش مرفوع
- ورقة الوزارة Integrated_science_ARABIC_Sec1_TR1_W14.pdf بقت متاحة (كانت 404) — اتضافت: 8 اختيار من متعدد + 8 مقالي = 16 عنصر، بإجابات وشرح و"by":"fahmoor" للمقالي.
- إجمالي العناصر 1775، فحص مخطط JSON: 0 أخطاء.
- versionCode 111، SHA256 7cc34c6b4ef24346be4d1bfbad28899130a9919e37e3cd966a7ddad507879639، الحجم 1,653,229.
- **البناء اتبني واتوقّع محليًا بس ما اترفعش**: البيئة اتبنت من جديد (30 ديسمبر) وضاع توكن GitHub من /home/sandbox/.vault، فـ git push مستحيل لحد ما التوكن يرجع. /tmp/site معمول clone وجاهز للدفع.
- كمان JDK وMaven و~/.m2 ضاعوا في إعادة البناء؛ نزّلت JDK 11 وMaven 3.9.6 تاني وثبّت android:android:34، بس اختبارات Robolectric محتاجة androidx aar (monitor/annotation-experimental/tracing/espresso-idling) مش متاحة كـjar من مستودع جوجل — الاختبارات مش شغالة لحد ما دي تتحل.
- لسه 404: isci W6، hist W1/W4، fre W14.
## 30/12 2:30 م — صور الأشكال (الخيار ب) — شغال
- دعم الصور اتضاف: `Item.img` في Assess.java + كارت صورة في AssessScreen فوق السؤال بعنوان «الشكل من ورقة الوزارة».
- الصور في `assets/figs/*.jpg` (مقصوصة من أوراق الوزارة، JPEG، ~10-35 كيلو للصورة).
- خلص: فلسفة 11 صورة (أسابيع 5، 8، 10، 11، 13، 14) + علوم 2 (W3: الرسم البياني للكثافة + منحنى التسخين A/B/C). اتأكدت بصريًا إنها كاملة.
- الباقي: رياضيات 30 سؤالًا (أسابيع 1،2،3،4،5،8،9،10،11،13،14). أوراق الرياضيات نصّها مختلف عن نص أسئلتنا فمفيش مطابقة نصية — لازم أتفرّج على الصفحات وأقص بنفسي.
- ملاحظة: تصحيح للعدد — الإجمالي 44 سؤالًا مش 52 (رياضيات 30، فلسفة 11، علوم 3؛ 8 «إيجابيات كاذبة» من كلمة «مشكلة» في المسح القديم).
- أدوات القص: /tmp/figs/crop2.py <page.png> <x1,y1,x2,y2> <out.jpg> [maxw] [prevW] — إحداثيات على الصورة الكاملة لو prevW = عرضها.
- البناء شغال مع الصور (BUILD_OK). لسه ماتنشرش: مستني موافقة الخزنة على توكن GitHub عشان أدفع بناء واحد فيه علوم W14 + الأشكال.
- 30/12 2:39 م: رياضيات W1 صورة (math-w1-a) اتضافت. الباقي 29 صورة رياضيات (أسابيع 2،3،4،5،8،9،10،11،13،14).
- 30/12 2:40 م: رياضيات W2 صورتين (math-w2-a للمضلعين، math-w2-b للمثلث). الإجمالي 16 صورة مربوطة. الباقي 28.
