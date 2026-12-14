# دليل النشر: Vercel + Supabase (بدون شراء دومين)

> تنبيه صادق: لم يُبنَ المشروع بـ `next build` ولم يُشغَّل قبل تسليمه (بيئة التطوير بلا شبكة). نفّذ خطوة «البناء المحلي» أدناه قبل النشر، وأرسل لي أي خطأ يظهر لأصلحه.

## 0) المتطلبات
- حساب GitHub، حساب Vercel (خطة Hobby مجانية)، مشروع Supabase (لديك مشروع بالفعل).
- Node.js 20 أو أحدث على جهازك.

## 1) المفاتيح (أهم نقطة أمان)
- **لا ترفع أي مفتاح إلى GitHub.** ملف `.gitignore` يستثني `.env*` عدا `.env.example`.
- من Supabase ← Project Settings ← API Keys انسخ:
  - المفتاح العام (publishable/anon) ← `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - المفتاح السري (secret/service_role) ← `SUPABASE_SERVICE_ROLE_KEY` (للخادم فقط)
- المفاتيح التي لصقتها في المحادثة سابقًا: تأكد أنك **أنشأت بدائل** وأن القديمة ملغاة.

## 2) إعداد قاعدة البيانات
في Supabase ← SQL Editor، شغّل الملفات **بالترتيب** (كل ملف يمكن إعادة تشغيله بأمان):
1. `supabase/migrations/0001_schema.sql`
2. `0002_security.sql`
3. `0003_rls_and_rpc.sql`
4. `0004_storage.sql`
5. `0005_question_bank.sql`
6. `0006_admin_ops.sql`
7. `0007_notifications_support_reports.sql`
8. `0008_course_covers.sql` (مخزن صور أغلفة الكورسات)

ثم اختياريًا للتجربة فقط: `supabase/seed.sql` (بيانات تجريبية معلّمة `is_demo`، ويمكن حذفها لاحقًا بـ `select purge_demo_data();`). لا تشغّله على نسخة الإنتاج الحقيقية إن لم ترد بيانات تجريبية.

## 3) إعدادات Auth
Supabase ← Authentication:
- Providers ← Email: **عطّل «Confirm email»** (الدخول بالهاتف يعتمد على بريد اصطناعي `رقم@phone.almoalem.app` لا يستقبل رسائل).
- URL Configuration ← Site URL: ضع رابط Vercel بعد إنشائه (مثل `https://almoalem.vercel.app`) وأضفه في Redirect URLs.

## 4) Storage
`0004_storage.sql` ينشئ الدلو الخاص `course-files` (PDF فقط، 50MB). تأكد من ظهوره في Storage وأنه **Private**. لا تضف سياسات عامة عليه؛ الوصول عبر روابط موقّعة من الخادم.

## 5) البناء المحلي (مهم قبل النشر)
```bash
cp .env.example .env.local     # ثم املأ المفاتيح
npm install
npm run typecheck              # يجب أن ينتهي بلا أخطاء
npm test
npm run build
npm run dev                    # جرّب http://localhost:3000
```
أصلح أي خطأ (أو أرسله لي) قبل المتابعة.

## 6) GitHub
```bash
git init && git add . && git commit -m "المُعَلِّم"
git branch -M main
git remote add origin https://github.com/<حسابك>/almoalem.git
git push -u origin main
```
قبل الدفع نفّذ `git status` وتأكد أنه لا يوجد `.env.local`.

## 7) Vercel
1. Add New ← Project ← اختر المستودع.
2. Environment Variables (لكل البيئات):
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://xrhenqyrkikaltedoxzs.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (لا تضع علامة NEXT_PUBLIC عليه أبدًا)
   - `NEXT_PUBLIC_SITE_URL` = رابط Vercel النهائي
3. Deploy. ثم عدّل Site URL في Supabase (خطوة 3) وأعد النشر إن تغيّر الرابط.

الرابط المجاني `*.vercel.app` يكفي؛ لا حاجة لدومين.

## 8) إنشاء أول مدير عام
1. افتح الموقع وسجّل حسابًا عاديًا برقم هاتفك.
2. في SQL Editor:
```sql
update profiles set role = 'super_admin' where phone = '01XXXXXXXXX';
```
3. سجّل الخروج والدخول: ستُحوَّل إلى `/admin`. من هناك أنشئ المدرسين، ومن «الاشتراكات» افتح الكورسات للطلاب يدويًا.
لا توجد حسابات افتراضية ولا كلمات مرور مدمجة.

## 9) الإشعارات المجدولة
زر «تشغيل التنبيهات المجدولة» في `/admin/notifications`، أو جدولة `select run_scheduled_notifications();` كل ساعة عبر امتداد pg_cron في Supabase.

## 10) قائمة الفحص بعد النشر
- [ ] الصفحة الرئيسية تفتح وتعرض الاسم والألوان.
- [ ] تسجيل طالب جديد ثم دخوله، ويظهر في «المستخدمون».
- [ ] الطالب لا يفتح `/admin` ولا `/teacher` (يُحوَّل).
- [ ] إنشاء مرحلة/صف/مادة/كورس ودرس (فيديو YouTube) من الأدمن.
- [ ] الطالب لا يرى كورسًا مدفوعًا قبل التفعيل، ويراه بعد «فتح كورس لطالب».
- [ ] رفع PDF وتنزيله من حساب طالب مفعّل فقط.
- [ ] امتحان: بدء، حل، تسليم، ظهور النتيجة، وعدم ظهور الإجابات قبل السماح.
- [ ] تذكرة دعم وردّ، وإعلان يصل كإشعار.
- [ ] `/admin/reports` تعرض الأرقام وتصدير CSV يعمل.
- [ ] تغيير ألوان المنصة من الإعدادات (مدير عام) ينعكس على الموقع.
- [ ] فحص أمان: افتح أدوات المطوّر وتأكد أن `SUPABASE_SERVICE_ROLE_KEY` لا يظهر في أي ملف JS.

## 11) استكشاف الأخطاء
- «غير مسموح/permission denied»: تأكد أن الترحيلات شُغّلت كلها بالترتيب.
- لا يمكن تسجيل الدخول بعد التسجيل: «Confirm email» ما زال مفعّلًا.
- فشل رفع الملفات: تأكد من `SUPABASE_SERVICE_ROLE_KEY` ومن وجود الدلو `course-files`.
