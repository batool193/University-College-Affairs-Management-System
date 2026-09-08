# توثيق مشروع Next.js — نظام إدارة شؤون الكلية الجامعية

> **المشروع:** نظام إدارة أكاديمي متكامل — كلية هندسة المعلومات، جامعة حمص
> **التقنية الأساسية:** Next.js 16 — React 19 — TypeScript — SQLite (`node:sqlite`) + Drizzle ORM
> **تاريخ آخر تحديث للتوثيق:** 2026-07-26 (بعد المراجعة الأمنية وتدقيق الجودة النهائي)

---

## 1. نظرة عامة على المشروع

هذا المشروع هو **نظام إدارة أكاديمية متكامل** مبني باستخدام **Next.js** كإطار العمل الأساسي (واجهة أمامية وخلفية معاً). يؤتمت العمليات الأكاديمية داخل كلية هندسة المعلومات: إدارة المقررات، الجداول الدراسية، الواجبات، الطلبات الطلابية، الإشعارات، ورفع الملفات بشكل آمن، ضمن نظام صلاحيات متعدد الأدوار.

### المميزات الرئيسية:

- **نظام تسجيل دخول متعدد الأدوار:** طالب، أستاذ، مساعد تدريس، مشرف أكاديمي، مدير النظام
- **نموذج نطاق أكاديمي موحّد:** سنة دراسية (1-5)، شعبة (A/B/C)، تخصص (برمجيات/شبكات — للسنوات 3-5)
- **إدارة المقررات:** إنشاء مقررات، رفع المحاضرات، إضافة المراجع والمواد
- **نظام جدول دراسي:** توليد تلقائي للجداول مع كشف التعارضات
- **نظام الواجبات والتسليمات:** إنشاء، تسليم إلكتروني، تصحيح، إشعار الطالب بالنتيجة
- **نظام الإعلانات:** موجّهة حسب السنة والشعبة والمقرر والفصل الدراسي
- **نظام طلبات الطلاب:** موجَّهة تلقائياً للمشرف المطابق لسنة/تخصص الطالب
- **نظام رفع ملفات آمن:** فئات محدَّدة، فحص محتوى فعلي، تحقق ملكية
- **نظام الإشعارات:** إشعارات فورية لكل مستخدم
- **دعم اللغة العربية:** واجهة RTL كاملة

---

## 2. كيف تم الربط بين الباك إند والفرونت إند باستخدام Next.js

### المفهوم الأساسي

يعمل **Next.js** كإطار شامل يجمع الفرونت إند والباك إند داخل نفس المشروع، عبر بنية **App Router** (`app/`).

### أين يوجد الفرونت إند؟

```
app/
├── page.tsx                    ← الصفحة الرئيسية
├── layout.tsx                  ← التخطيط الجذري
├── choose-role/                ← اختيار الدور
├── auth/student/               ← تسجيل الدخول الموحّد + التسجيل (3 خطوات) + استعادة كلمة المرور
├── student/dashboard/          ← بوابة الطالب (courses, assignments, announcements, requests, schedule, notifications, profile, grades)
├── teacher/dashboard/          ← بوابة الأستاذ (courses/[id] بتبويبات: محاضرات، ملفات، مراجع، مساعدون)
├── assistant/dashboard/        ← بوابة المساعد (نفس بنية الأستاذ، مقيّدة بالمواد المسنَدة)
├── supervisor/dashboard/       ← بوابة المشرف (requests, announcements, schedule)
└── admin/dashboard/            ← لوحة المدير (supervisors, teachers, assistants, students, schedule, schedule-generator)
```

المكونات المشتركة في `components/`:

```
components/
├── ui/                          ← مكونات shadcn/ui
├── shared/                      ← PageHeader وDashboardCardLink وغيرها من العناصر المشتركة بين الأدوار
├── schedule/timetable.tsx        ← عارض الجدول الأسبوعي/اليومي الموحَّد (يُستخدم من قِبل كل الأدوار)
├── role-badge.tsx                ← شارة دور المستخدم
├── student/notification-bell.tsx ← جرس الإشعارات
└── RequestFields.tsx             ← نموذج الطلبات الديناميكي
```

> ملاحظة: كانت هناك سابقاً مكوّنات منفصلة `WeeklySchedule.tsx` و`DailySchedule.tsx` — تم استبدالهما بمكوّن موحَّد واحد `components/schedule/timetable.tsx` يُعاد استخدامه من كل الأدوار، وحُذف الكود المكرر.

### أين يوجد الباك إند (API Routes)؟

منطق الباك إند داخل `app/api/`، مصنّف حسب الأدوار: `auth/[...all]` (كتالوج Better Auth)، `upload/` و`profile/avatar/` (رفع الملفات)، `student/`، `teacher/`، `assistant/`، `supervisor/`، `admin/` — كل ملف `route.ts` يحتوي دوال `GET`/`POST`/`PUT`/`DELETE` تُعالَج على الخادم فقط.

معظم المنطق التجاري الفعلي لا يعيش داخل ملفات `route.ts` نفسها، بل في طبقة خدمة منفصلة `lib/*-service.ts` (مثل `lib/requests-service.ts`, `lib/uploads-service.ts`, `lib/admin-users-service.ts`) لا تستورد أبداً `next/headers`، وبالتالي يمكن اختبارها مباشرة عبر `node --test` دون الحاجة لتشغيل خادم Next.js. ملف الـ `route.ts` يبقى غلافاً رقيقاً: يحلّ الجلسة، يستدعي دالة الخدمة، ويترجم نتيجتها (`{ ok, status, data }` أو `{ ok, status, error }`) إلى استجابة HTTP.

### كيف يتم إرسال الطلبات من الواجهة إلى الباك إند؟

```typescript
// مثال من app/student/dashboard/schedule/page.tsx
const response = await fetch('/api/student/schedule');
const data = await response.json();
```

```typescript
// مثال من app/student/dashboard/requests/page.tsx
const response = await fetch('/api/student/requests', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ type, details }),
});
```

### كيف يتم التعامل مع الجلسة وصلاحيات الوصول؟

كل نقطة API تتحقق من الجلسة عبر `auth.api.getSession({ headers })` (أو عبر الغلاف المشترك `requireApiRole()`/`requireApiSession()` في `lib/api-auth.ts` للمسارات الأحدث)، ثم تتحقق من تطابق الدور والملكية على الخادم — **لا تُقبل أبداً قيمة دور أو معرّف مستخدم قادمة من العميل كما هي**. مثال حقيقي مبسّط:

```typescript
// app/api/teacher/assignments/route.ts (POST) — مبسّط
const session = await auth.api.getSession({ headers: await headers() });
if (!session?.user || session.user.role !== "teacher") {
  return NextResponse.json({ error: "غير مصرح" }, { status: 403 });
}
// التحقق من ملكية المادة قبل إنشاء الوظيفة — وليس فقط التحقق من الدور
const [owned] = await db.select().from(course)
  .where(and(eq(course.id, courseId), eq(course.teacherId, session.user.id)));
if (!owned) return NextResponse.json({ error: "غير موجود" }, { status: 404 });
```

---

## 3. كيف يتم إنشاء المايغريشنز في المشروع

المشروع يعتمد أسلوبين متكاملين للمايغريشن:

### أ) سكريبتات مايغريشن يدوية عبر `node:sqlite` (الأسلوب الأساسي فعلياً)

عند تعديل `lib/db/schema.ts` بجدول أو عمود جديد، يُضاف سكريبت جديد `scripts/migrate-<اسم-الميزة>.mjs` يستخدم `node:sqlite` مباشرة (بدون Drizzle)، ويكون **قابلاً لإعادة التشغيل بأمان (idempotent)**: يتحقق من وجود الجدول/العمود قبل إنشائه (`CREATE TABLE IF NOT EXISTS`, فحص `PRAGMA table_info` قبل `ALTER TABLE ADD COLUMN`). يُستدعى هذا السكريبت في نهاية `scripts/setup-db.mjs`، بحيث يعمل نفس الأمر (`npm run db:setup`) بأمان سواء كانت قاعدة البيانات جديدة تماماً أو قديمة تحتوي بيانات فعلية — دون أي فقدان بيانات.

المايغريشنز الحالية:
- `migrate-performance-indexes.mjs` — فهارس أُضيفت أثناء مراجعة الأداء
- `migrate-upload-security.mjs` — ينشئ جدول `upload` وفهارسه لدعم نظام رفع الملفات الآمن

### ب) Drizzle Kit (أدوات مساعدة أثناء التطوير)

**الملف:** `drizzle.config.ts`

```typescript
export default {
  schema: './lib/db/schema.ts',
  out: './drizzle',
  dialect: 'sqlite',
  dbCredentials: { url: process.env.DATABASE_URL },
};
```

| الأمر | الوصف |
|-------|-------|
| `npm run db:generate` | توليد ملفات migration بناءً على `schema.ts` |
| `npm run db:migrate` | تطبيق ملفات migration المولّدة |
| `npm run db:push` | دفع التغييرات مباشرة (تطوير سريع) |
| `npm run db:studio` | واجهة بصرية لاستعراض قاعدة البيانات |
| `npm run db:setup` | **الأمر المعتمَد فعلياً** — ينشئ كل الجداول ثم يشغّل كل `migrate-*.mjs` |
| `npm run db:seed` | تعبئة بيانات اختبارية |

---

## 4. كيف نحقق الاتصال بقاعدة البيانات

### تعريف رابط قاعدة البيانات

```env
# .env.local
DATABASE_URL=sqlite.db
BETTER_AUTH_SECRET=<32+ حرف عشوائي>
BETTER_AUTH_URL=http://localhost:3000
NEXT_PUBLIC_APP_URL=http://localhost:3000
EMAIL_PROVIDER=console
RESEND_API_KEY=
EMAIL_FROM="University Portal <noreply@example.com>"
DEBUG_PERF=
```

### ملف إنشاء اتصال قاعدة البيانات

**الملف:** `lib/db/index.ts`

> **تصحيح مهم:** المشروع **لا يستخدم** `better-sqlite3` — بل يستخدم وحدة Node.js المدمجة `node:sqlite` (`DatabaseSync`)، عبر سائق (driver) مخصَّص من نوع `sqlite-proxy` الخاص بـ Drizzle. هذا يعني عدم الحاجة لأي حزمة SQLite خارجية على الإطلاق.

```typescript
// lib/db/index.ts (مبسّط)
import { DatabaseSync } from "node:sqlite";
import { drizzle } from "drizzle-orm/sqlite-proxy";

const sqlite = new DatabaseSync(process.env.DATABASE_URL ?? "sqlite.db");
sqlite.exec("PRAGMA journal_mode = WAL");
sqlite.exec("PRAGMA foreign_keys = ON");
sqlite.exec("PRAGMA busy_timeout = 5000");
sqlite.exec("PRAGMA synchronous = NORMAL");

export const db = drizzle(async (sql, params, method) => { /* ... تنفيذ عبر DatabaseSync ... */ });
```

الاتصال مخزَّن كنسخة وحيدة (singleton) على `globalThis` بحيث لا يُعاد إنشاؤه مع كل Hot-Module-Reload أثناء التطوير.

### كيف يستخدم الباك إند هذا الاتصال

```typescript
// مثال من app/api/student/dashboard/schedule/route.ts
import { db } from '@/lib/db';
import { scheduleEntry, course } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';

export async function GET() {
  const schedule = await db
    .select()
    .from(scheduleEntry)
    .innerJoin(course, eq(scheduleEntry.courseId, course.id))
    .where(and(
      eq(scheduleEntry.academicYear, user.academicYear),
      eq(scheduleEntry.classSection, user.classSection),
    ));
  return Response.json({ schedule });
}
```

### التحقق من نجاح الاتصال

```bash
npm run db:studio
```

---

## 5. أهم المكتبات المستخدمة في المشروع

| المكتبة | الاستخدام |
|--------|-----------|
| `next` (v16.2.3) | إطار العمل الأساسي — App Router، API Routes، Server Components |
| `react` / `react-dom` (v19.2.4) | بناء واجهات المستخدم التفاعلية |
| `typescript` | كتابة صارمة للأنواع — لا يوجد `ignoreBuildErrors`، البناء يفشل عند وجود أخطاء أنواع فعلية |
| `drizzle-orm` (v0.45.2) | ORM للتعامل مع قاعدة البيانات |
| `drizzle-kit` | أدوات CLI لتوليد/تطبيق المايغريشن (استخدام مساعد أثناء التطوير فقط) |
| `better-auth` (v1.6.13) | نظام المصادقة، الجلسات، تسجيل الدخول، استعادة كلمة المرور |
| `tailwindcss` (v4) + `shadcn/ui` | التصميم |
| `react-hook-form` | إدارة النماذج |
| `lucide-react` | أيقونات SVG |
| `class-variance-authority` / `clsx` / `tailwind-merge` | إدارة أنماط CSS الشرطية |
| `radix-ui` | مكوّنات UI أولية قابلة للوصول |

> **تصحيح:** لا تُستخدم `better-sqlite3` (المشروع يعتمد `node:sqlite` المدمجة في Node.js v22.5+) ولا `zod` — التحقق من صحة المدخلات يتم يدوياً في كل نقطة API/طبقة خدمة، وقد رُوجعت هذه التحققات بالكامل أثناء المراجعة الأمنية الأخيرة بدلاً من استبدالها بمكتبة تحقق مخططات.

---

## 6. النموذج الأكاديمي الموحَّد (السنة، الشعبة، التخصص)

**هذا هو التصحيح الأهم في هذا التوثيق مقارنة بالنسخة السابقة.** لا تُخزَّن أي نصوص عربية كقيم فعلية في قاعدة البيانات — النموذج القانوني معرَّف في `lib/academic.ts` ويُستخدم بشكل متطابق في كل مكان (تسجيل الطالب، إنشاء المواد، توليد الجدول، توجيه الطلبات، استهداف الإعلانات).

| الحقل | القيم الفعلية المخزَّنة | كيف تُعرَض بالعربية |
|---|---|---|
| `academicYear` | `"1"`, `"2"`, `"3"`, `"4"`, `"5"` | `getAcademicYearLabel(year)` → "السنة الأولى" … "السنة الخامسة" |
| `classSection` | `"A"`, `"B"`, `"C"` | تُعرض كما هي |
| `specialization` | `"software"`, `"networks"`, أو `null` | تُعرض "برمجيات"/"شبكات"؛ `null` دائماً للسنتين 1 و2 |
| `semester` | `"1"`, `"2"` | |

`requiresSpecialization(year)` تُرجع `true` للسنوات 3، 4، 5 فقط. المشرفون مرتبطون بسنة واحدة (وتخصص واحد للسنوات 3-5)؛ طلبات الطلاب تُوجَّه تلقائياً (`lib/requests-service.ts`) إلى المشرف المطابق تماماً لسنة/تخصص الطالب مقدّم الطلب. استهداف الإعلانات والوظائف يمرّ عبر نفس دوال الحل المركزية في `lib/audience.ts` (`resolveAudienceStudentIds`, `resolveStudentIdsForCourse`)، بحيث يوجد منطق مطابقة النطاق في مكان واحد فقط دون تكرار.

---

## 7. نظام رفع الملفات (جديد بالكامل — أُضيف أثناء المراجعة الأمنية)

كل رفع يمر عبر `POST /api/upload` مع حقل `category` إلزامي، ولا شيء يُوثَق من العميل عدا البايتات الفعلية للملف نفسه:

| الفئة | الأدوار المسموحة | الأنواع المسموحة | الحد الأقصى |
|---|---|---|---|
| `avatar` | الجميع | PNG, JPEG | 2 ميجابايت |
| `lecture` | أستاذ، مساعد | PDF, DOC/DOCX, ZIP, TXT | 20 ميجابايت |
| `material` | أستاذ، مساعد | نفسها | 20 ميجابايت |
| `assignment_prompt` | أستاذ، مساعد | نفسها | 20 ميجابايت |
| `assignment_submission` | طالب فقط | نفسها | 20 ميجابايت |

آليات الحماية (`lib/uploads.ts`, `lib/uploads-service.ts`):

1. **فحص المحتوى الفعلي (magic bytes):** لا يُوثَق `file.type` المُعلَن ولا امتداد الاسم — تُفحص البايتات الأولى مقابل توقيعات معروفة (PNG، JPEG، `%PDF-`، ZIP، MZ/PE للتنفيذيات)، ويُرفض أي ملف بايتاته الفعلية لا تطابق نوعاً مسموحاً بالفئة.
2. **أسماء ملفات آمنة:** يُولَّد اسم عشوائي جديد مع امتداد مُشتق من النوع المُتحقَّق منه فعلياً — لا يُستخدم اسم الملف الأصلي إطلاقاً في بناء مسار الملف (لا ثغرة اجتياز مسار Path Traversal).
3. **تحقق الملكية عبر `claimUpload`:** رفع ملف يُسجَّله فقط في جدول `upload` بحالة "غير مرتبط" (`attachedAt = null`). لا يصبح الملف صالحاً للاستخدام إلا عندما **نفس الرافع** يربط رابطه بسجل حقيقي (محاضرة، ملف مادة، وظيفة، تسليم) **من نفس الفئة** بالضبط — عبر استدعاء `claimUpload(userId, url, category)` قبل الحفظ. هذا يمنع أي مستخدم من تعديل رابط/معرّف يدوياً لسرقة ملف مستخدم آخر، ويمنع إعادة استخدام ملف رُفع لفئة (مثلاً محاضرة) كفئة أخرى (مثلاً صورة شخصية).
4. **مسار مخصص للصور الشخصية:** `POST`/`DELETE /api/profile/avatar` بدلاً من `authClient.updateUser({ image })`، لأن نقطة التحديث العامة في Better Auth لا تتحقق من ملكية الملفات المرفوعة لحقول عشوائية مثل الصورة.
5. **منع تنفيذ محتوى فعّال:** رأس `X-Content-Type-Options: nosniff` على كل استجابات `/uploads/`، ولا يُسمح بأي نوع MIME قابل للتنفيذ (HTML، SVG، سكربتات) ضمن أي فئة.
6. **تنظيف الملفات المهجورة:** `npm run uploads:cleanup` يحذف الملفات/السجلات التي لم تُربَط بأي سجل خلال فترة زمنية معيَّنة (افتراضياً 24 ساعة).

---

## 8. نظام الجدول الدراسي

### الهدف من النظام

- توليد جداول دراسية أسبوعية تلقائياً بناءً على أوقات فراغ الأساتذة والمساعدين
- عرض الجدول لكل طرف حسب صلاحياته ونطاقه (سنة/شعبة/تخصص)
- كشف التعارضات الزمنية تلقائياً

### جداول قاعدة البيانات المرتبطة

**`schedule_entry`** — صفوف الجدول: `id`, `courseId`, `teacherId`, `assistantId` (اختياري), `dayOfWeek`, `startTime`, `endTime`, `room`, `academicYear`, `semester`, `classSection`.

**`availability`** — أوقات فراغ الأساتذة/المساعدين: `id`, `userId`, `dayOfWeek`, `startTime`, `endTime`.

### خوارزمية التوليد

**الملف:** `app/api/admin/schedule-generator/route.ts`

1. جلب أوقات فراغ الأساتذة والمساعدين من جدول `availability`
2. جلب المقررات المطلوب جدولتها (حسب السنة/الفصل/الشعبة المختارة، أو كل المواد النشطة)
3. محاولة تعيين كل مقرر في أول فترة زمنية متاحة للأستاذ المسؤول، مع كشف التعارض مع صفوف موجودة مسبقاً
4. محاولة تعيين مساعد تدريس (إن وُجد) لنفس الفترة
5. إرجاع الجدول المقترح مع قائمة المقررات التي تعذّر جدولتها وسبب ذلك
6. الحفظ الفعلي في `schedule_entry` يتم داخل معاملة قاعدة بيانات واحدة (`db.transaction`) بعد موافقة المدير

### عرض الجدول

**المكوّن المسؤول:** `components/schedule/timetable.tsx` — مكوّن موحَّد واحد (وليس مكوّنين منفصلين كما في نسخة سابقة من هذا التوثيق) يُستخدم من كل الأدوار، بوضعي عرض أسبوعي ويومي.

| العملية | الملف المسؤول | الطرف |
|---------|--------------|-------|
| توليد/نشر الجدول | `app/api/admin/schedule-generator/route.ts`, `app/api/admin/schedule/route.ts` | المدير |
| عرض الجدول | `app/api/student/schedule/route.ts` | الطالب |
| عرض الجدول | `app/api/teacher/schedule/route.ts` | الأستاذ |
| عرض الجدول | `app/api/assistant/schedule/route.ts` | المساعد |
| عرض الجدول | `app/api/supervisor/schedule/route.ts` | المشرف (ضمن نطاق سنته) |
| إدارة الفراغ | `app/api/teacher/availability/route.ts`, `app/api/assistant/availability/route.ts` | الأستاذ/المساعد |

---

## 9. مخطط مبسّط لتدفق البيانات

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        USER INTERFACE (React)                            │
│  app/student/dashboard/schedule/page.tsx | components/schedule/timetable │
└───────────────────────────────┬───────────────────────────────────────────┘
                                │  fetch('/api/student/schedule')
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                   API ROUTES (Next.js) — غلاف رقيق                        │
│  app/api/student/schedule/route.ts                                       │
│  • حلّ الجلسة عبر auth.api.getSession()                                    │
│  • تفويض الدور والنطاق (سنة/شعبة/تخصص) — من الجلسة، ليس من العميل        │
└───────────────────────────────┬───────────────────────────────────────────┘
                                │  استدعاء دالة من طبقة الخدمة (lib/*-service.ts)
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                 طبقة الخدمة + Drizzle ORM (lib/db/index.ts)                │
│  • منطق تجاري قابل للاختبار مباشرة (node --test) دون تشغيل خادم           │
│  • تحويل الاستعلام إلى SQL عبر سائق sqlite-proxy                          │
└───────────────────────────────┬───────────────────────────────────────────┘
                                │  SQL عبر node:sqlite (DatabaseSync)
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                        DATABASE (SQLite)                                  │
│  sqlite.db  (WAL mode, foreign_keys=ON)                                   │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 10. التوثيق الكامل للتثبيت، حسابات الاختبار، والاختبارات

انظر [`README.md`](../README.md) (القسم العربي في نهاية الملف) للتفاصيل الكاملة والمُحدَّثة حول: خطوات التثبيت، متغيرات البيئة، أوامر المايغريشن، حسابات الاختبار المولَّدة من `db:seed` (بما فيها حسابا السنة الخامسة `student5@test.com`/`supervisor5@test.com`)، إعداد استعادة كلمة المرور في بيئة التطوير، قيود رفع الملفات، وأوامر تشغيل الاختبارات (`npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build`).

---

## 11. خلاصة

يُمثّل هذا المشروع نموذجاً متكاملاً لتطبيق ويب حديث يجمع الفرونت إند والباك إند وقاعدة البيانات ضمن بنية Next.js موحَّدة، مع نموذج نطاق أكاديمي مركزي (سنة/شعبة/تخصص) لا يُخزَّن كنص عربي أبداً، وطبقة خدمة (`lib/*-service.ts`) قابلة للاختبار مستقلة عن سياق طلب Next.js، ونظام رفع ملفات مبني على فحص محتوى فعلي وتحقق ملكية صريح بدلاً من الثقة بأي بيانات قادمة من العميل. تمت مراجعة كامل المشروع أمنياً (المصادقة، الصلاحيات، سلامة البيانات، البناء والأنواع) ويوثّق `README.md` النتائج والقيود المتبقية بالتفصيل.

