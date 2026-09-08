"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { ROLE_DASHBOARD_MAP, UserRole } from "@/lib/roles";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { PasswordInput } from "@/components/auth/password-input";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl");
  const { data: session } = authClient.useSession();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Redirect already-logged-in users to their dashboard
  useEffect(() => {
    if (session?.user) {
      const role = (session.user as { role?: string }).role as UserRole | undefined;
      const destination = (role ? ROLE_DASHBOARD_MAP[role] : null) ?? "/student/dashboard";
      router.push(destination);
    }
  }, [session, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");

    const { data, error: authError } = await authClient.signIn.email({
      email: email.trim(),
      password,
    });

    if (authError || !data) {
      const code = (authError as { code?: string } | null)?.code ?? "";
      const message = (authError as { message?: string } | null)?.message ?? "";
      if (code === "FORBIDDEN" || message.includes("غير مُفعّل")) {
        setError("هذا الحساب غير مُفعّل، يرجى التواصل مع إدارة الكلية");
      } else {
        setError("البريد الإلكتروني أو كلمة المرور غير صحيحة");
      }
      setLoading(false);
      return;
    }

    const role = (data.user as { role?: string }).role as UserRole | undefined;
    const destination =
      callbackUrl ??
      (role ? ROLE_DASHBOARD_MAP[role] : null) ??
      "/student/dashboard";

    router.push(destination);
    router.refresh();
  }

  return (
    <AuthCard title="تسجيل الدخول" subtitle="جامعة حمص — كلية الهندسة المعلوماتية">
      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <input
          type="email"
          placeholder="البريد الإلكتروني"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          dir="rtl"
          className="border border-gray-300 rounded-lg px-4 py-2 w-full focus:outline-none focus:ring-2 focus:ring-blue-400"
        />

        <PasswordInput value={password} onChange={setPassword} placeholder="كلمة المرور" required />

        {error && (
          <p role="alert" className="text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg px-4 py-2">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white py-2 rounded-lg font-semibold transition"
        >
          {loading ? "جارٍ تسجيل الدخول..." : "تسجيل الدخول"}
        </button>

        <Link href="/auth/student/forget-password" className="text-blue-700 font-semibold block mt-1 hover:underline">
          هل نسيت كلمة المرور؟
        </Link>
      </form>

      <p className="mt-4 text-gray-600">
        ليس لديك حساب؟{" "}
        <Link href="/auth/student/register/step1" className="text-blue-700 font-semibold hover:underline">
          إنشاء حساب جديد
        </Link>
      </p>
    </AuthCard>
  );
}

export default function StudentLoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
