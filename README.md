# 🍽️ مطعم اليمن السعيد — Fullstack Kiosk

نظام طلبات مطعم: باك إند Node/Express + PostgreSQL (Supabase) + Redis،
وفرونت إند عربي RTL. المرحلة 1 (الطلبات) شغالة فعليًا. المرحلة 2
(حسابات/محفظة) مبنية بالكامل لكنها مقفلة بـ Feature Flags.

> ⚠️ **قبل ما تبدأ:** هذا الكود كُتب وفُحص syntax فقط (لا يوجد إنترنت في
> بيئة التطوير التي بنيت فيها المشروع، فلم أشغّله فعليًا على Supabase/Render
> حقيقيين). راجع كل خطوة بنفسك وجرّبها — لا تفترض أنها "تعمل مضمونة 100%"
> بدون تجربة حقيقية.

---

## 1️⃣ إنشاء قاعدة بيانات Supabase وتشغيل schema.sql

1. 🌐 افتح [supabase.com](https://supabase.com) وأنشئ حساب/مشروع جديد
2. ⏳ انتظر حتى يجهز المشروع (يأخذ دقيقة أو دقيقتين)
3. 🔑 اذهب إلى **Project Settings → Database → Connection string** واختر
   وضع **Connection pooling** (وليس direct connection) — هذا هو الرابط
   الذي تحتاجه لمتغيّر `DATABASE_URL`
4. 🧩 اذهب إلى **SQL Editor** في لوحة Supabase
5. 📋 افتح ملف `schema.sql` من هذا المشروع، انسخ محتواه بالكامل، والصقه
   في SQL Editor
6. ▶️ اضغط **Run** — سينشئ 6 جداول (`users`, `categories`, `products`,
   `orders`, `wallet`, `transactions`) ويزرع 3 أقسام + 15 صنف تلقائيًا
7. ✅ تحقق من ظهور الجداول في **Table Editor**

---

## 2️⃣ رفع الكود على GitHub

1. 📦 فك ضغط `fullstack-kiosk.zip` في مجلد على جهازك
2. 🧑‍💻 داخل المجلد، شغّل:
   ```bash
   git init
   git add .
   git commit -m "Initial commit - Yemen Al-Saeed kiosk"
   ```
3. 🐙 أنشئ مستودع جديد فاضي على GitHub (بدون README حتى لا يتعارض)
4. 🔗 اربطه وارفع الكود:
   ```bash
   git remote add origin https://github.com/USERNAME/REPO_NAME.git
   git branch -M main
   git push -u origin main
   ```
5. 🔒 تأكد أن `.env` (وليس `.env.example`) **غير موجود** في المستودع —
   إذا أنشأت `.env` محليًا للتجربة، أضفه إلى `.gitignore` أولًا

---

## 3️⃣ الربط مع Render باستخدام render.yaml

1. 🖥️ افتح [dashboard.render.com](https://dashboard.render.com)
2. ➕ اضغط **New +** → **Blueprint**
3. 🔗 اختر مستودع GitHub الذي رفعت الكود فيه
4. 🔍 Render يقرأ `render.yaml` تلقائيًا من جذر المستودع ويعرض عليك
   خدمتين:
   - `kiosk-backend` (Web Service — Node)
   - `kiosk-frontend` (Static Site)
5. 👀 راجع الخدمتين، ثم اضغط **Apply** لبدء أول نشر

---

## 4️⃣ إضافة Environment Variables في Render

بعد أول نشر، Render يطلب منك تعبئة أي متغيّر وُضع بـ `sync: false` في
`render.yaml`. اذهب إلى خدمة **kiosk-backend → Environment** وأضف:

| المتغيّر | من وين تجيبه |
|---|---|
| 🗄️ `DATABASE_URL` | من Supabase (الخطوة 1، رقم 3) — رابط Connection pooling كامل مع كلمة السر الحقيقية |
| 🔴 `REDIS_URL` | من Render (أنشئ Key Value instance جديدة من **New + → Key Value**) أو من Upstash — انسخ رابط الاتصال الكامل |
| 📱 `WA_NUMBER` | رقم واتساب المطعم الحقيقي، أرقام فقط، بالصيغة الدولية (مثال: `967771234567`) |
| 🔐 `JWT_SECRET` | ولّد قيمة عشوائية طويلة (مثلاً بتشغيل `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` محليًا) — ضعها حتى لو `FEATURE_ACCOUNTS=false` الآن، حتى تكون جاهزة لاحقًا |

باقي المتغيرات (`PORT`, `NODE_ENV`, `FEATURE_ACCOUNTS`, `FEATURE_WALLET`,
`ALLOWED_ORIGINS`) موجودة بالفعل بقيم افتراضية داخل `render.yaml` ولا
تحتاج تعديل الآن.

---

## 5️⃣ تشغيل المشروع

1. 🚀 بعد حفظ المتغيرات، Render يعيد نشر `kiosk-backend` تلقائيًا
2. 🩺 تأكد أن الصحة تمام بزيارة: `https://kiosk-backend.onrender.com/health`
   يجب أن يرجع `{"ok":true,...}`
3. 🌍 افتح رابط `kiosk-frontend` (يظهر في لوحة Render، شكله عادة
   `https://kiosk-frontend.onrender.com`)
4. 🍔 يجب أن تظهر القائمة (شعبي/بحري/مشروبات) — إذا ظهرت رسالة "تعذر
   تحميل القائمة"، راجع سجلات (Logs) خدمة `kiosk-backend` أولًا
5. 🛒 جرّب طلبًا كاملًا: أضف صنفًا، افتح السلة، اختر نوع الطلب، وأرسل —
   يجب أن يفتح واتساب برسالة منسّقة، ويجب أن يُحفظ الطلب في جدول
   `orders` على Supabase (تحقق من **Table Editor**)

---

## 🔓 تفعيل المرحلة 2 لاحقًا (اختياري)

كل هذا مبني وجاهز، فقط مقفل بمتغيرات بيئة:

- **الحسابات (تسجيل/دخول):** غيّر `FEATURE_ACCOUNTS` إلى `true` في
  Render بعد التأكد من `JWT_SECRET` حقيقي
- **لوحة الإدارة:** تحتاج `FEATURE_ACCOUNTS=true` + تعيين مستخدم كـ
  admin مباشرة في قاعدة البيانات:
  ```sql
  UPDATE users SET role = 'admin' WHERE phone = 'رقم_جوالك';
  ```
- **المحفظة/التحويلات:** غيّر `FEATURE_WALLET` إلى `true` (يتطلب
  `FEATURE_ACCOUNTS=true` أيضًا)
- **الدفع (PayTabs/Tap/Stripe):** **يبقى دائمًا 501 عمدًا** — يحتاج مفاتيح
  حقيقية من المزوّد + مراجعة أمنية منفصلة قبل ربطه، لا يكفي تغيير متغيّر

---

## 📁 هيكل المشروع
```
/fullstack-kiosk
  /backend
    server.js               نقطة البداية - Helmet, CORS, Rate Limit, Routes
    config/env.js             القارئ الوحيد لـ process.env
    config/db.js               PostgreSQL + Prepared Statements
    config/redis.js             عميل Redis (لتحديد معدل الطلبات)
    config/migrate.js           تشغيل schema.sql عبر: npm run db:migrate
    middleware/auth.js           JWT (Phase 2)
    middleware/errorHandler.js    إخفاء أخطاء السيرفر عن العميل
    routes/products.js           القائمة العامة (أقسام/أصناف)
    routes/orders.js              إنشاء الطلبات + التسعير من DB + واتساب
    routes/auth.js                 تسجيل/دخول (Phase 2)
    routes/admin.js                 لوحة الإدارة (Phase 2)
    routes/wallet.js                 محفظة/تحويلات (Phase 2)
    routes/payment.js                 دائمًا 501 (بوابات الدفع)
    utils/validator.js                تحقق مزدوج من السيرفر
    utils/sanitize.js                  تعقيم فعلي من السيرفر
    package.json
    .env.example
  /frontend
    index.html                هيكل الصفحة فقط
    style.css                   كل التنسيق
    script.js                    منطق السلة والطلب (يثق بالسيرفر فقط)
  schema.sql                 كل الجداول + بيانات القائمة الأولية
  render.yaml                 Blueprint لخدمتين على Render
  README.md
```

---

**تم اصلاح كل نقاط OWASP + الكود جاهز للدفع والحسابات** — بالتوضيح
المعتاد: "جاهز للدفع" يعني البنية فقط (مسارات 501 صريحة)، وليس ربطًا
فعليًا بأي بوابة دفع؛ و"جاهز للحسابات/المحفظة" يعني تفعيلًا فوريًا
بمجرد ضبط متغير بيئة واحد، بعد أن تتحقق منه بنفسك على نشر حقيقي.
