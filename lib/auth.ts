import { betterAuth, APIError } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { user, session, account, verification } from "@/lib/db/schema";
import { sendEmail } from "@/lib/email";
import {
  isAcademicYear,
  isClassSection,
  isSpecialization,
  requiresSpecialization,
} from "@/lib/academic";

export const auth = betterAuth({
  secret: process.env.BETTER_AUTH_SECRET!,
  baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",

  database: drizzleAdapter(db, {
    provider: "sqlite",
    schema: {
      user,
      session,
      account,
      verification,
    },
  }),

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    minPasswordLength: 8,
    // 30 minutes — short enough to limit the exposure window of a leaked
    // reset link, long enough that a real user reading their email won't
    // reasonably miss it.
    resetPasswordTokenExpiresIn: 30 * 60,
    // A compromised/expired password shouldn't leave old sessions valid.
    revokeSessionsOnPasswordReset: true,
    async sendResetPassword({ user: targetUser, url }) {
      await sendEmail({
        to: targetUser.email,
        subject: "إعادة تعيين كلمة المرور",
        text: `مرحباً ${targetUser.name}،\n\nلقد طلبت إعادة تعيين كلمة المرور. اضغط على الرابط التالي لتعيين كلمة مرور جديدة (صالح لمدة 30 دقيقة):\n\n${url}\n\nإذا لم تطلب ذلك، يمكنك تجاهل هذه الرسالة بأمان.`,
        html: `<p>مرحباً ${targetUser.name}،</p><p>لقد طلبت إعادة تعيين كلمة المرور. اضغط على الرابط التالي لتعيين كلمة مرور جديدة (صالح لمدة 30 دقيقة):</p><p><a href="${url}">${url}</a></p><p>إذا لم تطلب ذلك، يمكنك تجاهل هذه الرسالة بأمان.</p>`,
      });
    },
  },

  databaseHooks: {
    user: {
      create: {
        // Defense in depth: even if a caller bypasses the dedicated
        // /api/auth/student/register route and hits Better Auth's native
        // sign-up endpoint directly, academic-scope fields are validated
        // against the canonical model here. `role` is never accepted from
        // client input at all (see additionalFields.role.input below), so
        // there is no path by which a public sign-up can create anything
        // other than a student account.
        before: async (data) => {
          const academicYear = (data as { academicYear?: unknown }).academicYear;
          const classSection = (data as { classSection?: unknown }).classSection;
          const specialization = (data as { specialization?: unknown }).specialization;

          if (academicYear != null && academicYear !== "" && !isAcademicYear(academicYear as string)) {
            throw new APIError("BAD_REQUEST", { message: "السنة الدراسية غير صالحة" });
          }
          if (classSection != null && classSection !== "" && !isClassSection(classSection as string)) {
            throw new APIError("BAD_REQUEST", { message: "الشعبة غير صالحة" });
          }
          if (specialization != null && specialization !== "" && !isSpecialization(specialization as string)) {
            throw new APIError("BAD_REQUEST", { message: "التخصص غير صالح" });
          }
          if (
            typeof academicYear === "string" &&
            requiresSpecialization(academicYear) &&
            !isSpecialization(specialization as string | undefined)
          ) {
            throw new APIError("BAD_REQUEST", { message: "التخصص مطلوب لهذه السنة الدراسية" });
          }
        },
      },
    },
    session: {
      create: {
        before: async (sessionData) => {
          const [existingUser] = await db
            .select({ isActive: user.isActive })
            .from(user)
            .where(eq(user.id, sessionData.userId));
          if (existingUser && !existingUser.isActive) {
            throw new APIError("FORBIDDEN", {
              message: "هذا الحساب غير مُفعّل، يرجى التواصل مع إدارة الكلية",
            });
          }
        },
      },
    },
  },

  user: {
    additionalFields: {
      role: {
        type: "string",
        defaultValue: "student",
        input: false,
      },
      studentId: {
        type: "string",
        required: false,
        input: true,
      },
      academicYear: {
        type: "string",
        required: false,
        input: true,
      },
      classSection: {
        type: "string",
        required: false,
        input: true,
      },
      specialization: {
        type: "string",
        required: false,
        input: true,
      },
      department: {
        type: "string",
        required: false,
        input: true,
      },
    },
  },

  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refresh every 24h
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5, // cache for 5 min
    },
  },

  rateLimit: {
    // Enabled unconditionally (Better Auth otherwise only rate-limits in
    // production) — abuse of auth endpoints matters in every environment.
    enabled: true,
    window: 60,
    max: 100,
    customRules: {
      // Password-reset requests are the most abuse-prone endpoint here
      // (email bombing, account enumeration timing). Cap it hard.
      "/request-password-reset": { window: 300, max: 3 },
      "/sign-in/email": { window: 60, max: 10 },
    },
  },
});

export type Session = typeof auth.$Infer.Session;
export type User = Session["user"];
