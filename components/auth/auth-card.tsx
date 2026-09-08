import Image from "next/image";

export function AuthCard({
  children,
  title,
  subtitle,
}: {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
}) {
  return (
    <main className="min-h-screen flex items-center justify-center bg-gradient-to-b from-blue-50 to-blue-100 px-4 py-10" dir="rtl">
      <div className="bg-white shadow-lg rounded-2xl p-6 sm:p-8 w-full max-w-md text-center">
        <div className="flex justify-center mb-4">
          <Image src="/images/logo.png" alt="" width={56} height={56} className="h-14 w-14 rounded-full object-cover" />
        </div>
        {title && (
          <h1 className={`text-2xl font-bold text-blue-900 ${subtitle ? "mb-1" : "mb-6"}`}>{title}</h1>
        )}
        {subtitle && <p className="text-gray-500 text-sm mb-6">{subtitle}</p>}
        {children}
      </div>
    </main>
  );
}
