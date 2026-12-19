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
