"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { ROLE_DASHBOARD_MAP, UserRole } from "@/lib/roles";
import Link from "next/link";
import { Suspense } from "react";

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
    setLoading(true);
    setError("");

    const { data, error: authError } = await authClient.signIn.email({
      email: email.trim(),
      password,
    });

    if (authError || !data) {
      setError("البريد الإلكتروني أو كلمة المرور غير صحيحة");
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
    <main className="min-h-screen flex items-center justify-center bg-gradient-to-b from-blue-50 to-blue-100 px-4">
      <div className="bg-white shadow-lg rounded-2xl p-8 w-full max-w-md text-center">
        <h1 className="text-2xl font-bold text-blue-900 mb-2">
          تسجيل الدخول
        </h1>
        <p className="text-gray-500 text-sm mb-6">
          جامعة حمص — كلية الهندسة المعلوماتية
        </p>

        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          <input
            type="email"
            placeholder="البريد الإلكتروني"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            dir="rtl"
            className="border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400"
          />

          <input
            type="password"
            placeholder="كلمة المرور"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            dir="rtl"
            className="border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400"
          />

          {error && (
            <p className="text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg px-4 py-2">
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

          <Link
            href="/auth/student/forget-password"
            className="text-blue-700 font-semibold block mt-2"
          >
            هل نسيت كلمة المرور؟
          </Link>
        </form>

        <p className="mt-4 text-gray-600">
          ليس لديك حساب؟{" "}
          <Link
            href="/auth/student/register/step1"
            className="text-blue-700 font-semibold"
          >
            إنشاء حساب جديد
          </Link>
        </p>
      </div>
    </main>
  );
}

export default function StudentLoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
