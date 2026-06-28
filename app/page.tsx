"use client";
import { useEffect, useState, useRef } from "react";
import Link from "next/link";

export default function Home() {
  const [isOverHero, setIsOverHero] = useState(true);
  const heroRef = useRef<HTMLDivElement | null>(null);
  const sectionsRef = useRef<HTMLDivElement[]>([]);

  // Switch navbar colour once sections start sliding over the hero
  useEffect(() => {
    const handleScroll = () => {
      if (!heroRef.current) return;
      const heroHeight = heroRef.current.offsetHeight;
      setIsOverHero(window.scrollY < heroHeight - 80);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Animate sections on scroll
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("opacity-100", "translate-x-0", "translate-y-0");
          }
        });
      },
      { threshold: 0.2 }
    );
    sectionsRef.current.forEach((sec) => sec && observer.observe(sec));
  }, []);

  return (
    <main className="w-full" dir="rtl">

      {/* FIXED BACKGROUND — stays behind everything while scrolling */}
      <div className="fixed inset-0 z-0">
        <img
          src="/images/bg1.jpg"
          className="w-full h-full object-cover object-center"
          alt=""
        />
        <div className="absolute inset-0 bg-black/50" />
      </div>

      {/* NAVBAR */}
      <nav className="fixed top-0 w-full z-30 py-4 px-8 flex justify-between items-center bg-transparent">
        <div className="flex flex-col text-lg font-semibold text-white">
          <span>جامعة حمص</span>
          <span>كلية الهندسة المعلوماتية</span>
        </div>

        <div className="flex gap-6 text-lg text-white">
          <span className="cursor-pointer">الرئيسية</span>
          <span className="cursor-pointer">الأقسام</span>
          <span className="cursor-pointer">عن الكلية</span>
          <span className="cursor-pointer">تواصل معنا</span>
          <Link
            href="/auth/student/login"
            className="hover:opacity-80 transition"
          >
            تسجيل الدخول
          </Link>
        </div>
      </nav>

      {/* All page content sits above the fixed background */}
      <div className="relative z-10">

        {/* HERO */}
        <section
          ref={heroRef}
          className="min-h-screen flex flex-col items-center justify-center text-center text-white px-4"
        >
          <h1 className="text-5xl md:text-6xl font-bold mb-4 drop-shadow-lg">
            كلية الهندسة المعلوماتية
          </h1>
        </section>

        {/* SECTIONS */}
        <section className="w-full py-20">
          <div className="max-w-4xl mx-auto px-6">
            <div
              ref={(el) => { if (el) sectionsRef.current[0] = el; }}
              className="opacity-0 translate-y-10 transition-all duration-700 bg-white/20 backdrop-blur-sm rounded-xl shadow-lg p-8 text-white"
            >
              <h2 className="text-3xl font-bold mb-4">عنوان الفقرة</h2>
              <p className="leading-relaxed text-lg">
                نص الفقرة يوضع هنا… هذا مجرد مثال، استبدليه بالنص الحقيقي.
              </p>
            </div>
          </div>
        </section>

        <section className="w-full py-20">
          <div className="max-w-4xl mx-auto px-6">
            <div
              ref={(el) => { if (el) sectionsRef.current[1] = el; }}
              className="opacity-0 translate-y-10 transition-all duration-700 bg-white/20 backdrop-blur-sm rounded-xl shadow-lg p-8 text-white"
            >
              <h2 className="text-3xl font-bold mb-4">عنوان الفقرة</h2>
              <p className="leading-relaxed text-lg">
                نص الفقرة يوضع هنا… هذا مجرد مثال، استبدليه بالنص الحقيقي.
              </p>
            </div>
          </div>
        </section>

        {/* FOOTER */}
        <footer className="bg-black/40 backdrop-blur-sm text-white py-14 px-8">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-10">
          <div>
            <h3 className="text-xl font-semibold mb-4">كلية الهندسة المعلوماتية</h3>
            <p className="text-white/80 text-sm leading-relaxed">
              مؤسسة تعليمية تهدف إلى إعداد مهندسين متميزين في مجالات التكنولوجيا والمعلومات.
            </p>
          </div>
          <div>
            <h3 className="text-xl font-semibold mb-4">روابط مهمة</h3>
            <ul className="space-y-2 text-white/80 text-sm">
              <li>الرئيسية</li>
              <li>الأقسام</li>
              <li>عن الكلية</li>
              <li>تواصل معنا</li>
            </ul>
          </div>
          <div>
            <h3 className="text-xl font-semibold mb-4">تواصل معنا</h3>
            <p className="text-white/80 text-sm">البريد الإلكتروني: info@university.edu</p>
            <p className="text-white/80 text-sm">الهاتف: 0000-000-000</p>
            <p className="text-white/80 text-sm">العنوان: حمص – سوريا</p>
          </div>
        </div>
        <div className="text-center text-white/60 text-sm mt-10">
          © 2026 جميع الحقوق محفوظة - كلية الهندسة المعلوماتية
        </div>
      </footer>

      </div>{/* end z-10 wrapper */}
    </main>
  );
}
