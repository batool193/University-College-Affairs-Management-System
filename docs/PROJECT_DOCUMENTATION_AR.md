# توثيق مشروع Next.js — نظام إدارة شؤون الكلية الجامعية

> **المشروع:** نظام إدارة أكاديمي متكامل — كلية هندسة المعلومات، جامعة حمص  
> **التقنية الأساسية:** Next.js 16 — React 19 — TypeScript — SQLite + Drizzle ORM  
> **تاريخ التوثيق:** 2026-06-14

---

## 1. نظرة عامة على المشروع

هذا المشروع هو **نظام إدارة أكاديمية متكامل** مبني باستخدام **Next.js** كإطار العمل الأساسي. يهدف النظام إلى أتمتة وتسهيل العمليات الأكاديمية داخل كلية هندسة المعلومات في جامعة حمص، ويتضمن إدارة المقررات، الجداول الدراسية، الواجبات، الطلبات الطلابية، الإشعارات، وصلاحيات المستخدمين المتعددة.

### المميزات الرئيسية للنظام:

- **نظام تسجيل دخول متعدد الأدوار:** طالب، دكتور، مشرف، مساعد تدريس، مدير النظام
- **إدارة المقررات الدراسية:** إنشاء مقررات، رفع المحاضرات، إضافة المراجع والمواد
- **نظام جدول دراسي ذكي:** توليد تلقائي للجداول مع كشف التعارضات
- **نظام الواجبات والتسليمات:** إنشاء الواجبات، التسليم الإلكتروني، التصحيح والتقييم
- **نظام الإعلانات:** موجّهة حسب السنة والشعبة والمقرر والفصل الدراسي
- **نظام طلبات الطلاب:** وثائق رسمية وطلبات أكاديمية
- **نظام الإشعارات:** إشعارات فورية لكل مستخدم
- **دعم اللغة العربية:** واجهة RTL كاملة

---

## 2. كيف تم الربط بين الباك إند والفرونت إند باستخدام Next.js

### المفهوم الأساسي

يعمل **Next.js** في هذا المشروع كإطار شامل يجمع بين الفرونت إند والباك إند داخل نفس المشروع دون الحاجة إلى خادم منفصل. هذا ممكن من خلال بنية **App Router** (المسار: `app/`) التي تتيح إنشاء صفحات واجهة المستخدم وصفحات API في نفس المكان.

### أين يوجد الفرونت إند؟

صفحات الواجهة الأمامية موجودة داخل مجلد `app/` مصنّفة حسب دور المستخدم:

```
app/
├── page.tsx                    ← الصفحة الرئيسية (Landing Page)
├── layout.tsx                  ← التخطيط الجذري للتطبيق
├── auth/                       ← صفحات تسجيل الدخول والتسجيل
│   ├── student/login/page.tsx
│   ├── teacher/login/page.tsx
│   └── ...
├── student/                    ← بوابة الطالب
│   ├── dashboard/page.tsx      ← لوحة تحكم الطالب
│   ├── schedule/page.tsx       ← جدول الطالب
│   ├── courses/page.tsx        ← مقررات الطالب
│   └── ...
├── teacher/                    ← بوابة الدكتور
│   ├── dashboard/page.tsx
│   ├── schedule/page.tsx
│   ├── availability/page.tsx   ← إدارة أوقات الفراغ
│   └── ...
├── admin/                      ← لوحة مدير النظام
│   ├── dashboard/page.tsx
│   └── schedule-generator/page.tsx ← مولّد الجداول
├── supervisor/                 ← بوابة المشرف
└── assistant/                  ← بوابة المساعد
```

المكونات المشتركة موجودة في مجلد `components/`:

```
components/
├── DailySchedule.tsx           ← عرض الجدول اليومي
├── WeeklySchedule.tsx          ← عرض الجدول الأسبوعي
├── RequestFields.tsx           ← نموذج الطلبات الديناميكي
├── role-badge.tsx              ← شارة دور المستخدم
├── student/
│   └── notification-bell.tsx   ← جرس الإشعارات
└── ui/                         ← مكونات shadcn/ui
```

### أين يوجد الباك إند (API Routes)؟

منطق الباك إند موجود داخل `app/api/` ويشمل **47 نقطة API** مصنّفة حسب الأدوار:

```
app/api/
├── auth/[...all]/route.ts          ← معالجة المصادقة (better-auth)
├── upload/route.ts                 ← رفع الملفات
├── admin/
│   ├── dashboard/route.ts
│   ├── schedule-generator/route.ts ← خوارزمية توليد الجداول
│   └── users/route.ts
├── student/
│   ├── dashboard/route.ts
│   ├── schedule/route.ts
│   ├── courses/route.ts
│   ├── assignments/route.ts
│   ├── announcements/route.ts
│   ├── requests/route.ts
│   └── notifications/route.ts
├── teacher/
│   ├── dashboard/route.ts
│   ├── schedule/route.ts
│   ├── availability/route.ts
│   ├── courses/route.ts
│   ├── assignments/route.ts
│   └── announcements/route.ts
├── supervisor/
│   ├── dashboard/route.ts
│   ├── schedule/route.ts
│   ├── requests/route.ts
│   └── announcements/route.ts
└── assistant/
    ├── schedule/route.ts
    ├── availability/route.ts
    └── ...
```

كل ملف `route.ts` يحتوي على دوال مثل `GET` و`POST` و`PUT` و`DELETE` تُعالَج على الخادم.

### كيف يتم إرسال الطلبات من الواجهة إلى الباك إند؟

يستخدم المشروع **Fetch API** لإرسال طلبات HTTP من مكونات React إلى API Routes. مثال فعلي من جدول الطالب:

```typescript
// في صفحة app/student/schedule/page.tsx
const response = await fetch('/api/student/schedule');
const data = await response.json();
```

ومثال على إنشاء طلب جديد:

```typescript
// في صفحة app/student/requests/page.tsx
const response = await fetch('/api/student/requests', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ type, details }),
});
```

### كيف يتم التعامل مع البيانات القادمة من الباك إند؟

البيانات تُستقبل بصيغة JSON وتُعرض مباشرة في واجهة React. مثال من ملف `app/api/student/schedule/route.ts`:

```typescript
// الباك إند يجلب البيانات من قاعدة البيانات ويرجعها JSON
export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  // جلب بيانات المستخدم والجدول من قاعدة البيانات
  const schedule = await db.select().from(scheduleEntry)
    .where(eq(scheduleEntry.academicYear, user.academicYear));
  return NextResponse.json({ schedule });
}
```

ثم في الواجهة يتم عرض البيانات داخل مكونات مثل `WeeklySchedule.tsx` و`DailySchedule.tsx`.

---

## 3. كيف يتم إنشاء المايغريشنز في المشروع

### التقنية المستخدمة: Drizzle ORM

يستخدم المشروع **Drizzle ORM** للتعامل مع قاعدة البيانات. Drizzle هو ORM خفيف وسريع يعمل مع TypeScript بشكل ممتاز.

### ملف إعداد Drizzle

**الملف:** `drizzle.config.ts` (في جذر المشروع)

```typescript
// drizzle.config.ts
export default {
  schema: './lib/db/schema.ts',      // مسار ملف الـ Schema
  out: './drizzle',                   // مجلد ملفات الـ migrations
  dialect: 'sqlite',                  // نوع قاعدة البيانات
  dbCredentials: {
    url: process.env.DATABASE_URL,    // مسار ملف SQLite
  },
};
```

### ملف الـ Schema (تعريف الجداول)

**الملف:** `lib/db/schema.ts`

هذا الملف يحتوي على تعريف كامل لكل جداول قاعدة البيانات باستخدام Drizzle:

```typescript
// lib/db/schema.ts - مثال على تعريف جدول الجدول الدراسي
import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';

export const scheduleEntry = sqliteTable('schedule_entry', {
  id:           text('id').primaryKey(),
  courseId:     text('course_id').references(() => course.id),
  teacherId:    text('teacher_id').references(() => user.id),
  assistantId:  text('assistant_id').references(() => user.id),
  dayOfWeek:    text('day_of_week'),      // 'sunday', 'monday', ...
  startTime:    text('start_time'),       // '08:00'
  endTime:      text('end_time'),         // '10:00'
  room:         text('room'),
  academicYear: text('academic_year'),    // '2024-2025'
  semester:     text('semester'),         // '1' أو '2'
  classSection: text('class_section'),    // 'A', 'B', ...
});
```

### أوامر الـ Migration المتاحة

هذه الأوامر معرّفة في `package.json` تحت `scripts`:

| الأمر | الوصف |
|-------|-------|
| `npm run db:generate` | توليد ملفات migration جديدة بناءً على التغييرات في schema.ts |
| `npm run db:migrate` | تطبيق ملفات migration المولّدة على قاعدة البيانات |
| `npm run db:push` | دفع التغييرات مباشرة إلى قاعدة البيانات دون توليد ملفات migration |
| `npm run db:studio` | فتح واجهة بصرية لاستعراض قاعدة البيانات |
| `npm run db:setup` | تهيئة قاعدة البيانات (يشغّل scripts/setup-db.mjs) |
| `npm run db:seed` | تعبئة قاعدة البيانات ببيانات اختبارية (يشغّل scripts/seed.mjs) |

### سير عمل إنشاء Migration جديد

عند إضافة جدول جديد أو تعديل جدول موجود في `lib/db/schema.ts`:

```bash
# الخطوة 1: توليد ملف migration
npm run db:generate

# الخطوة 2: تطبيق الـ migration على قاعدة البيانات
npm run db:migrate
```

أو عند التطوير السريع (بدون ملفات migration):

```bash
npm run db:push
```

---

## 4. كيف نحقق الاتصال بقاعدة البيانات

### تعريف رابط قاعدة البيانات

رابط قاعدة البيانات يُوضع في ملف البيئة **`.env.local`** في جذر المشروع:

```env
# .env.local
DATABASE_URL=sqlite.db
BETTER_AUTH_SECRET=GyEOvvGh8oUk2xfx0/2iU7FuTL3WC3dX0SdFp6K0S9E=
BETTER_AUTH_URL=http://localhost:3000
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

`DATABASE_URL=sqlite.db` يشير إلى ملف SQLite موجود في جذر المشروع باسم `sqlite.db`.

### ملف إنشاء Client قاعدة البيانات

**الملف:** `lib/db/index.ts`

هذا الملف هو نقطة الاتصال الرئيسية بقاعدة البيانات:

```typescript
// lib/db/index.ts
import { drizzle } from 'drizzle-orm/better-sqlite3';
import Database from 'better-sqlite3';

const sqlite = new Database(process.env.DATABASE_URL!);

export const db = drizzle(sqlite);
```

يُنشئ هذا الكود اتصالاً بملف SQLite ويُصدّر كائن `db` الذي يستخدمه كامل الباك إند.

### كيف يستخدم الباك إند هذا الاتصال

في كل ملف API Route يتم استيراد `db` من `lib/db/index.ts`:

```typescript
// مثال من app/api/student/schedule/route.ts
import { db } from '@/lib/db';
import { scheduleEntry, course, user } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';

export async function GET(request: Request) {
  // استعلام من قاعدة البيانات
  const schedule = await db
    .select()
    .from(scheduleEntry)
    .innerJoin(course, eq(scheduleEntry.courseId, course.id))
    .where(
      and(
        eq(scheduleEntry.academicYear, '2024-2025'),
        eq(scheduleEntry.classSection, 'A')
      )
    );

  return Response.json({ schedule });
}
```

### الملفات التي يتم فيها الاتصال بقاعدة البيانات

| الملف | الاستخدام |
|-------|-----------|
| `lib/db/index.ts` | إنشاء اتصال Drizzle الرئيسي |
| `lib/auth.ts` | اتصال better-auth بقاعدة البيانات |
| `app/api/admin/schedule-generator/route.ts` | توليد الجداول |
| `app/api/student/dashboard/route.ts` | لوحة تحكم الطالب |
| `app/api/teacher/availability/route.ts` | إدارة أوقات الفراغ |
| `app/api/*/route.ts` (جميع ملفات API) | كل عملية CRUD |

### التحقق من نجاح الاتصال

عند تشغيل الخادم، إذا كان ملف `sqlite.db` موجوداً وصحيحاً، يبدأ الاتصال تلقائياً. يمكن التحقق من الاتصال عبر:

```bash
npm run db:studio
```

الذي يفتح واجهة بصرية (Drizzle Studio) تُظهر كل الجداول والبيانات الموجودة.

---

## 5. أهم المكتبات المستخدمة في المشروع

| المكتبة | الاستخدام |
|--------|-----------|
| `next` (v16.2.3) | إطار العمل الأساسي — App Router، API Routes، Server Components |
| `react` (v19.2.4) | بناء واجهات المستخدم التفاعلية |
| `react-dom` (v19.2.4) | ربط React بشجرة DOM المتصفح |
| `typescript` | الكتابة الصارمة للأنواع لتجنب الأخطاء في وقت التطوير |
| `drizzle-orm` (v0.45.2) | ORM للتعامل مع قاعدة البيانات بطريقة آمنة وسريعة |
| `drizzle-kit` | أدوات CLI لتوليد وتطبيق الـ migrations |
| `better-sqlite3` | مشغّل SQLite سريع لـ Node.js |
| `better-auth` (v1.6.13) | نظام المصادقة وإدارة الجلسات وتسجيل الدخول |
| `tailwindcss` (v4) | إطار CSS مرن لتصميم الواجهات |
| `react-hook-form` (v7.75.0) | إدارة نماذج الإدخال والتحقق منها |
| `shadcn/ui` | مكونات UI جاهزة مبنية على Radix UI |
| `lucide-react` | مكتبة أيقونات SVG لـ React |
| `zod` | التحقق من صحة البيانات وتعريف الـ schemas |
| `@radix-ui/*` | مكونات واجهة أولية قابلة للوصول (Accessibility) |
| `class-variance-authority` | إدارة تنوعات أنماط CSS |
| `clsx` | دمج أسماء CSS classes بشكل مشروط |

---

## 6. نظام الجدول الدراسي

### الهدف من النظام

نظام الجدول الدراسي هو **القلب المحوري** للمشروع. يهدف إلى:
- توليد جداول دراسية أسبوعية تلقائياً بناءً على أوقات فراغ الأساتذة
- عرض الجدول لكل طرف (طالب، دكتور، مشرف، مساعد) حسب صلاحياته
- كشف التعارضات الزمنية تلقائياً

### جداول قاعدة البيانات المرتبطة بالجدول الدراسي

**الجدول الأول: `schedule_entry`** — تخزين حصص الجدول

```typescript
// lib/db/schema.ts
export const scheduleEntry = sqliteTable('schedule_entry', {
  id:           text('id').primaryKey(),
  courseId:     text('course_id').references(() => course.id),
  teacherId:    text('teacher_id').references(() => user.id),
  assistantId:  text('assistant_id'),           // اختياري
  dayOfWeek:    text('day_of_week'),             // 'sunday' إلى 'thursday'
  startTime:    text('start_time'),              // '08:00'
  endTime:      text('end_time'),                // '10:00'
  room:         text('room'),                    // رقم القاعة
  academicYear: text('academic_year'),           // '2024-2025'
  semester:     text('semester'),               // '1' أو '2'
  classSection: text('class_section'),           // 'A', 'B', 'C'
});
```

**الجدول الثاني: `availability`** — تخزين أوقات فراغ الأساتذة

```typescript
export const availability = sqliteTable('availability', {
  id:        text('id').primaryKey(),
  userId:    text('user_id').references(() => user.id),
  dayOfWeek: text('day_of_week'),
  startTime: text('start_time'),
  endTime:   text('end_time'),
});
```

### خوارزمية توليد الجدول التلقائي

**الملف:** `app/api/admin/schedule-generator/route.ts`

تعمل الخوارزمية على النحو التالي:

1. **جلب أوقات فراغ الأساتذة** من جدول `availability`
2. **جلب قائمة المقررات** المراد جدولتها مع معلومات أساتذتها
3. **محاولة تعيين كل مقرر** في أول slot زمني متاح للأستاذ المسؤول
4. **كشف التعارضات:** التحقق من عدم تعارض الـ slot مع حصص موجودة مسبقاً
5. **محاولة تعيين مساعد تدريس** (إن وُجد) في نفس الـ slot
6. **إرجاع الجدول المقترح** مع قائمة المقررات التي لم يمكن جدولتها وسبب ذلك
7. **الحفظ الاختياري** في قاعدة البيانات عند موافقة المدير

### عرض الجدول في الواجهة

**المكونات المسؤولة:**

| المكون | الملف | الوظيفة |
|--------|-------|---------|
| `WeeklySchedule` | `components/WeeklySchedule.tsx` | عرض الجدول كاملاً (الأحد–الخميس) |
| `DailySchedule` | `components/DailySchedule.tsx` | عرض حصص يوم محدد |

**عرض الأيام:** الأحد، الاثنين، الثلاثاء، الأربعاء، الخميس (أسبوع العمل الإسلامي)

### عمليات CRUD على الجدول الدراسي

| العملية | الملف المسؤول | الطرف |
|---------|--------------|-------|
| **إنشاء الجدول** | `app/api/admin/schedule-generator/route.ts` (POST) | المدير |
| **عرض الجدول** | `app/api/student/schedule/route.ts` (GET) | الطالب |
| **عرض الجدول** | `app/api/teacher/schedule/route.ts` (GET) | الدكتور |
| **عرض الجدول** | `app/api/supervisor/schedule/route.ts` (GET) | المشرف |
| **عرض الجدول** | `app/api/assistant/schedule/route.ts` (GET) | المساعد |
| **إدارة الفراغ** | `app/api/teacher/availability/route.ts` (GET/POST/DELETE) | الدكتور |
| **إدارة الفراغ** | `app/api/assistant/availability/route.ts` (GET/POST/DELETE) | المساعد |

### تدفق بيانات الجدول الدراسي

```
1. الدكتور يُضيف أوقات فراغه عبر /teacher/availability
        ↓
2. الطلب يُرسَل إلى POST /api/teacher/availability
        ↓
3. يُحفظ في جدول availability في SQLite
        ↓
4. المدير يطلب توليد الجدول من /admin/schedule-generator
        ↓
5. الخوارزمية تجلب availability لكل أستاذ وتولّد الجدول
        ↓
6. الجدول المقترح يُعرض للمدير للمراجعة والموافقة
        ↓
7. عند الحفظ، تُكتب السجلات في جدول schedule_entry
        ↓
8. الطالب يفتح /student/schedule ← يُرسَل GET /api/student/schedule
        ↓
9. الباك إند يقرأ schedule_entry ويُرجع الجدول مُرتّباً
        ↓
10. الواجهة تعرضه في مكون WeeklySchedule.tsx
```

---

## 7. مخطط مبسط لتدفق البيانات

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        USER INTERFACE (React)                           │
│  app/student/schedule/page.tsx  |  components/WeeklySchedule.tsx       │
│                                                                         │
│  • صفحات Next.js (Server/Client Components)                             │
│  • المستخدم يتفاعل مع الواجهة (نقر، إدخال بيانات، إرسال نماذج)        │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │  fetch('/api/student/schedule')
                                │  HTTP Request (GET / POST / PUT / DELETE)
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                   API ROUTES / SERVER ACTIONS (Next.js)                  │
│  app/api/student/schedule/route.ts                                      │
│                                                                         │
│  • استقبال الطلب والتحقق من هوية المستخدم (better-auth)                 │
│  • التحقق من صلاحيات الوصول (Role-Based)                                │
│  • التحقق من صحة البيانات المُدخلة (zod)                                │
│  • بناء الاستعلام المناسب لقاعدة البيانات                               │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │  db.select().from(scheduleEntry).where(...)
                                │  Drizzle ORM Query
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    DATABASE CLIENT (Drizzle ORM)                        │
│  lib/db/index.ts                                                        │
│                                                                         │
│  • تحويل استعلام Drizzle إلى SQL خام                                    │
│  • إرسال الاستعلام إلى قاعدة البيانات                                   │
│  • استقبال النتائج وإعادة تحويلها إلى كائنات TypeScript                │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │  SQL Query
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                        DATABASE (SQLite)                                │
│  sqlite.db  |  lib/db/dev.db                                            │
│                                                                         │
│  • تخزين كل بيانات التطبيق (مستخدمون، جداول، مقررات، إلخ)             │
│  • تنفيذ استعلامات SQL وإرجاع النتائج                                   │
└─────────────────────────────────────────────────────────────────────────┘

التدفق العكسي (استجابة البيانات):
Database → Drizzle Client → JSON Response → React Component → عرض للمستخدم
```

### شرح كل خطوة:

1. **User Interface:** المستخدم يفتح صفحة الجدول؛ React ترسل طلب `fetch` إلى `/api/student/schedule`.
2. **API Route:** ملف `route.ts` يستقبل الطلب، يتحقق من الجلسة، يبني الاستعلام.
3. **Database Client:** Drizzle يحوّل الاستعلام إلى SQL ويرسله لقاعدة البيانات.
4. **Database:** SQLite تُنفّذ الاستعلام وترجع الصفوف المطلوبة.
5. **الاستجابة:** تسير البيانات بالعكس حتى تصل واجهة React وتعرضها.

---

## 8. خلاصة

يُمثّل هذا المشروع نموذجاً متكاملاً لتطبيق ويب حديث يجمع بسلاسة بين الفرونت إند والباك إند وقاعدة البيانات ضمن بنية موحّدة.

**على صعيد الفرونت إند**، يستخدم المشروع React 19 مع Next.js App Router لبناء واجهات تفاعلية سريعة تدعم اللغة العربية واتجاه RTL، مع مكتبة shadcn/ui وTailwind CSS لتصميم احترافي ومتسق.

**على صعيد الباك إند**، تُوفّر API Routes في Next.js نقاطَ نهاية خادم قابلة للتوسع، تتحقق من هوية المستخدم عبر مكتبة better-auth، وتُطبّق نظام صلاحيات متعدد الأدوار يحمي كل مسار حسب دور المستخدم.

**على صعيد قاعدة البيانات**، يوفّر Drizzle ORM مع SQLite حلاً خفيفاً وسريعاً يتيح تعريف الجداول بلغة TypeScript وتوليد الـ migrations تلقائياً، مما يُقلّل الأخطاء ويُسرّع التطوير.

**على صعيد نظام الجدول الدراسي**، يُجسّد المشروع خوارزمية ذكية لتوليد الجداول تلقائياً بناءً على أوقات فراغ الأساتذة والمساعدين مع كشف التعارضات، ويعرضها لكل طرف معني بصلاحياته الخاصة — من الطالب الذي يرى جدوله الأسبوعي إلى المدير الذي يُدير دورة حياة الجدول كاملاً.

---
