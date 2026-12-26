# Lesson Spark Points

تطبيق تعليمي تفاعلي لوحدة الغلاف الجوي — علوم متكاملة أولى ثانوي.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://lesson-spark-points.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/0cf85500-7cdb-438c-b790-769dac0bdf57).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## إعداد البيئة

انسخ `.env.example` إلى `.env` واملأ القيم من إعدادات مشروع Supabase/Lovable. يحتاج الخادم إلى `SUPABASE_SERVICE_ROLE_KEY` و`STUDENT_SESSION_SECRET` بالإضافة إلى قيم الاتصال. لا تضع مفاتيح الخادم في متغيرات تبدأ بـ `VITE_`، ولا ترفع ملف `.env` إلى GitHub.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Smart review updates

- Wrong lesson answers are recorded per lesson in the student's existing `lesson_progress` JSON field (`review:<lessonId>`).
- The review activity loads only the signed-in student's recorded question IDs from the server-backed student home data.
- When a student later answers a previously missed question correctly in a new attempt, that question is removed from that lesson's review queue.
- This uses the existing student session and database record; no additional migration is required.

Note: review progress is persisted in Supabase through the existing server-side lesson submission flow. Run the project's normal checks (`npm test`, `npm run lint`, `npm run build`) after installing dependencies and configuring the environment.

## تحديث اقتصاد الطالب (المتجر والعجلة والتحدي اليومي)
- أُضيفت migration باسم `0002_student_economy.sql`. يجب تطبيقها على قاعدة بيانات Supabase قبل استخدام هذه الوظائف.
- عجلة الحظ تحفظ نتيجة اللفة يوميًا على حساب الطالب، وتسمح بلفة إضافية بعد إكمال التحدي اليومي.
- التحدي اليومي يمنح 30 نقطة مرة واحدة يوميًا.
- الشراء يتحقق من الرصيد ويخصم النقاط ويمنع شراء العنصر نفسه مرتين. عمليات الرصيد تنفذ ذريًا داخل PostgreSQL عبر دالة لا يملك صلاحية استدعائها إلا `service_role`.
- العناصر الرقمية التي لا يقابلها نظام عرض/تخصيص مكتمل (الإطار واللقب والخلفية) تُسجّل كملكية داخل بيانات الطالب؛ يلزم استكمال واجهات تجهيز هذه العناصر لإظهارها في الملف الشخصي.
