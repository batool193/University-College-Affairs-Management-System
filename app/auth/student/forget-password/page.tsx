export default function StudentForgetPassword() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-gradient-to-b from-blue-50 to-blue-100 px-4">
      <div className="bg-white shadow-lg rounded-2xl p-8 w-full max-w-md text-center">
        <h1 className="text-2xl font-bold text-blue-900 mb-6">
          استعادة كلمة المرور
        </h1>

        <p className="text-gray-600 mb-4">
          أدخل بريدك الإلكتروني لإرسال رابط إعادة تعيين كلمة المرور
        </p>

        <form className="flex flex-col gap-4">
          <input
            type="email"
            placeholder="البريد الإلكتروني"
            className="border border-gray-300 rounded-lg px-4 py-2"
          />

          <button className="bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-lg font-semibold transition">
            إرسال رابط الاستعادة
          </button>
        </form>

        <p className="mt-4 text-gray-600">
          تذكرت كلمة المرور؟{" "}
          <a href="/auth/student/login" className="text-blue-700 font-semibold">
            تسجيل الدخول
          </a>
        </p>
      </div>
    </main>
  );
}