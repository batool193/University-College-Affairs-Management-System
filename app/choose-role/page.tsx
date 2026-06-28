export default function ChooseRole() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-blue-50 to-blue-100 text-center px-4">
      <h1 className="text-3xl md:text-4xl font-bold text-blue-900 mb-8">
        اختر نوع الحساب
      </h1>

      <div className="flex flex-col md:flex-row gap-6">
        <a
          href="/auth/student/login"
          className="bg-white shadow-md hover:shadow-lg px-10 py-4 rounded-xl text-xl font-semibold text-blue-700 border border-blue-300 transition"
        >
           طالب
        </a>

        <a
          href="/auth/student/login"
          className="bg-white shadow-md hover:shadow-lg px-10 py-4 rounded-xl text-xl font-semibold text-green-700 border border-green-300 transition"
        >
          دكتور / مشرف / إدارة
        </a>
      </div>
    </main>
  );
}