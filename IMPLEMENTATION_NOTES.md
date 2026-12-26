# رحلة الغلاف — تقرير التنفيذ

## ما تم تنفيذه في هذه النسخة
- واجهة ترحيب عربية RTL، شاشة الطالب، شاشة المعلم، كروت الأنشطة، شخصية غيمة، خلفية فضائية، ومؤشر المستوى.
- تسجيل الطالب بكود الفصل واسم مستعار ورمز PIN، وتسجيل المعلم عبر Lovable Auth.
- إنشاء الفصول وعرض الطلاب وملفاتهم، منح الجوائز والشارات والرسائل، تعديل النقاط، قفل/فتح الدروس، وتصدير تقرير CSV.
- محتوى وحدة الغلاف الجوي موجود في `src/data/content.json`، منفصل عن الواجهات: 4 دروس و21 سؤالًا و3 مسائل و4 ألغاز و4 تجارب و8 معلومات كنز.
- صفحة الدرس `/lesson/$lessonId`: عرض شرح الدرس، أسئلة اختيار من متعدد، تلميح وإعادة المحاولة، شرح الإجابة، النتيجة ونسبة النجاح.
- حساب النقاط على الخادم من مفتاح الإجابات الأصلي، وليس من مجموع يرسله المتصفح. أول إجابة صحيحة = 10، والإجابة بعد إعادة المحاولة = 5، ومكافأة 5 لكل 3 إجابات صحيحة متتالية، ومكافأة إكمال 50 مرة واحدة عند اجتياز نسبة 70%.
- حفظ أفضل نسبة وأعلى نقاط لكل درس في `lesson_progress`، ومنع تكرار مكافأة الإكمال أو إعادة احتساب النقاط القديمة.
- إضافة اختبارات وحدات لحساب نقاط الدرس في `src/test/lesson-scoring.test.ts`.
- فصل إعدادات النقاط والمستويات والحدود اليومية في `src/data/settings.json`.
- إزالة ملف `.env` من نسخة التسليم؛ لا ينبغي مشاركة مفاتيح البيئة أو رفعها إلى Git.

## ما لم يكتمل بعد
- العجلة، كنز المعلومات كتفاعل، البازل، المعمل التفاعلي، المسابقات والمؤقت، المراجعة الذكية، التحدي اليومي، والمتجر مع خصم/إضافة نقاط محفوظة على الخادم.
- ربط الأنشطة الجانبية بسجل محاولات وحدود يومية موثوقة على الخادم.
- استكمال لوحة المعلم بإحصاءات الأسئلة الأكثر خطأ، إنشاء مسابقات فصل، إعادة تعيين PIN، وإزالة الطالب من الواجهة.
- PWA والعمل دون اتصال بعد أول تحميل، واختبارات تجربة المستخدم على الهاتف.
- إخفاء مفاتيح الإجابات عن حزمة المتصفح؛ الإجابات حاليًا ضمن JSON الذي يحمّله التطبيق. حساب النقاط على الخادم يمنع تزوير مجموع النقاط لكنه لا يمنع قراءة مفتاح الإجابة من مطور أدوات المتصفح.

## إعدادات لازمة قبل التشغيل المتصل
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (سري للخادم فقط، لا تضفه إلى متغير يبدأ بـ `VITE_`)
- `STUDENT_SESSION_SECRET` (قيمة عشوائية طويلة وسرية)
- متغيرات Lovable Auth وSupabase العامة الموضحة في `.env.example`.

ملف `.env.example` قالب فقط ولا يحتوي مفاتيح فعلية. لا يمكن التحقق من تسجيل الدخول أو الحفظ السحابي دون إعداد هذه القيم وربط مشروع Supabase الصحيح.

## الاختبار
- تم التحقق من صحة ملفات JSON وعدد عناصر المحتوى في هذه النسخة.
- تعذر تشغيل `npm install` في بيئة إعداد الملف بسبب انتهاء مهلة الاتصال بمستودع الحزم؛ لذلك لم يمكن تشغيل Vite أو Vitest أو تأكيد نجاح build هنا. يجب تشغيل أوامر الاختبار والبناء في بيئة فيها اتصال بمستودع npm.

## Activity routes added (2026-12-26)
- Added `/activity/$activityId` and wired the activity cards on `/play` to open it.
- Implemented interactive study activities for the wheel, treasure facts, four puzzle prompts, four guided lab simulations, question practice/contest, and a shop catalogue preview.
- Important limitation: these activity prototypes currently run in the browser and do not award/persist account points, enforce daily limits, or process purchases. Wheel rewards are demonstrative only. Shop purchases remain disabled until server-side transactions and database tables are implemented.
- Contest/review currently draw from the unit question bank; timed weekly class contests and per-student wrong-answer review require persistent attempt records and teacher-side contest scheduling.
