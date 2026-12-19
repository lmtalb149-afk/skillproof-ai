# إثبات | SkillProof AI

منصة التوظيف الذكية بالمهارات | Skill-Based AI Job Matching Platform

## النشر على Vercel (Vercel Deployment)

تم تجهيز المشروع للعمل كتطبيق React SPA على Vercel:

- **`vercel.json`**: يعيد توجيه جميع المسارات الداخلية (`/showcase`, `/faq`, `/auth`, `/admin`, `/u/:username`) إلى `/index.html` مع استثناء `/api/*` لتصل الطلبات مباشرة إلى دوال الخادم Serverless Functions.
- **`/api/`**: دوال Vercel Serverless Functions (`maxDuration = 60`) لتشغيل جميع خدمات الذكاء الاصطناعي (`/api/ai/assessment/generate`, `/api/ai/extract-skills`, `/api/ai/match`, `/api/ai/interview`) مع إعادة المحاولة التلقائية ومعالجة آمنة لأخطاء JSON.
- **`vite.config.ts`**: يحتوي على `base: '/'` ومجلد ناتج البناء `dist`.
- **`package.json`**: أمر البناء هو `vite build`.

## خطوة مطلوبة: إضافة النطاق في Firebase Authentication

لكي يعمل تسجيل الدخول (Google / البريد / اسم المستخدم) على نطاق Vercel دون خطأ `auth/unauthorized-domain`:

1. افتح **Firebase Console** واختر المشروع (`gen-lang-client-0840274864`).
2. انتقل إلى **Authentication → Settings → Authorized domains**.
3. اضغط **Add domain** وأضف النطاق التالي:
   ```
   skillproof-ai-peach.vercel.app
   ```
4. إذا ربطت نطاقاً مخصصاً لاحقاً (Custom Domain)، أضفه في نفس القائمة أيضاً.

## متغيرات البيئة (Environment Variables)

انسخ `.env.example` للاطلاع على أسماء المتغيرات المطلوبة:

- **متغيرات Firebase (للواجهة الأمامية على Vercel — اختيارية لأن هناك قيم احتياطية من `firebase-applet-config.json`):**
  - `VITE_FIREBASE_API_KEY`
  - `VITE_FIREBASE_AUTH_DOMAIN`
  - `VITE_FIREBASE_PROJECT_ID`
  - `VITE_FIREBASE_STORAGE_BUCKET`
  - `VITE_FIREBASE_MESSAGING_SENDER_ID`
  - `VITE_FIREBASE_APP_ID`
  - `VITE_FIREBASE_FIRESTORE_DATABASE_ID`
  - `VITE_FIREBASE_MEASUREMENT_ID`
- **مفتاح Gemini AI (`GEMINI_API_KEY`)**:
  - أضفه داخل **Vercel → Project Settings → Environment Variables** باسم `GEMINI_API_KEY` ثم أعد النشر (Redeploy).
  - يُستخدم **على الخادم فقط** داخل دوال `/api/ai/*` و`server.ts`. لا تقم أبداً بتسميته `VITE_GEMINI_API_KEY` أو وضعه في كود الواجهة الأمامية لحمايته من الانكشاف في المتصفح.

## خطوات نشر قواعد أمان Firestore (Firestore Rules)

لتجنّب خطأ `Missing or insufficient permissions` وضمان عمل جميع الميزات (إضافة المهارات، معرض الأعمال، الوظائف، الطلبات، رفع السندات، والشهادات العامة):

1. افتح ملف `firestore.rules` في جذر المشروع وانسخ محتواه بالكامل.
2. انتقل إلى **Firebase Console** واختر المشروع (`gen-lang-client-0840274864`).
3. من القائمة الجانبية افتح **Firestore Database** وتأكد من اختيار قاعدة البيانات **`ai-studio-e684a974-e35e-4fb9-8f07-e33f9824bcfd`**.
4. افتح تبويب **Rules**.
5. احذف المحتوى القديم والصق محتوى ملف `firestore.rules` بالكامل.
6. اضغط **Publish** وانتظر بضع ثوانٍ حتى يظهر تأكيد النشر، ثم حدّث صفحة الموقع.
