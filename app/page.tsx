"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ClipboardList,
  BookOpen,
  CalendarDays,
  Bell,
  FileText,
  MessageCircle,
  Menu,
  X,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { SectionHeading } from "@/components/shared/section-heading";
import { ServiceCard } from "@/components/shared/service-card";

const NAV_LINKS = [
  { id: "hero", label: "الرئيسية" },
  { id: "about", label: "عن الكلية" },
  { id: "announcements", label: "الإعلانات" },
  { id: "schedule", label: "الجدول الدراسي" },
  { id: "services", label: "الخدمات" },
  { id: "contact", label: "تواصل معنا" },
] as const;

const SERVICES = [
  {
    icon: BookOpen,
    title: "المحاضرات",
    description: "الوصول إلى محاضرات كل مادة مسجلة وملفاتها ومراجعها، مباشرة من حساب الطالب في أي وقت.",
  },
  {
    icon: MessageCircle,
    title: "التواصل مع الدكتور",
    description: "متابعة إعلانات الأستاذ الخاصة بالمادة، ومعرفة أوقات تفرغه للتواصل الأكاديمي.",
  },
  {
    icon: ClipboardList,
    title: "الوظائف",
    description: "تسليم الواجبات إلكترونياً، ومتابعة حالة التسليم والدرجة وملاحظات التصحيح.",
  },
  {
    icon: Bell,
    title: "الإعلانات",
    description: "استقبال إعلانات الأساتذة والمشرفين المستهدفة لسنتك وشعبتك فور نشرها.",
  },
  {
    icon: CalendarDays,
    title: "الجدول الدراسي",
    description: "عرض الجدول الأسبوعي للمحاضرات حسب السنة والشعبة والتخصص، مع تحديثات فورية.",
  },
  {
    icon: FileText,
    title: "تقديم الطلبات",
    description: "تقديم الطلبات الأكاديمية والوثائق الرسمية إلكترونياً، ومتابعة حالتها أولاً بأول.",
  },
];

const ANNOUNCEMENT_TYPES = [
  "إعلانات من الأساتذة خاصة بمواد بعينها",
  "إعلانات من المشرفين الأكاديميين لكل سنة دراسية",
  "تنبيهات فورية داخل النظام عند نشر أي إعلان جديد",
];

const WEEK_DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس"];

export default function Home() {
  const [activeSection, setActiveSection] = useState<string>("hero");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActiveSection(entry.target.id);
        }
      },
      { rootMargin: "-45% 0px -45% 0px" }
    );
    for (const link of NAV_LINKS) {
      const el = sectionRefs.current[link.id];
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  return (
    <main className="w-full scroll-smooth" dir="rtl">
      {/* NAVBAR */}
      <nav
        className={`fixed top-0 inset-x-0 z-40 transition-colors duration-300 ${
          scrolled ? "bg-white/95 shadow-sm backdrop-blur-sm" : "bg-transparent"
        }`}
      >
        <div className="max-w-6xl mx-auto flex items-center justify-between px-4 sm:px-8 py-3">
          <a
            href="#hero"
            className={`flex items-center gap-2 font-semibold rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy ${
              scrolled ? "text-brand-navy" : "text-white"
            }`}
          >
            <Image src="/images/logo.png" alt="" width={36} height={36} className="h-9 w-9 rounded-full object-cover" />
            <span className="hidden sm:flex flex-col leading-tight text-sm">
              <span>جامعة حمص</span>
              <span>كلية الهندسة المعلوماتية</span>
            </span>
          </a>

          <div className="hidden md:flex items-center gap-6">
            {NAV_LINKS.map((link) => (
              <a
                key={link.id}
                href={`#${link.id}`}
                aria-current={activeSection === link.id ? "true" : undefined}
                className={`text-sm font-medium pb-1 border-b-2 transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy ${
                  activeSection === link.id
                    ? scrolled ? "border-brand-brown text-brand-navy" : "border-white text-white"
                    : "border-transparent"
                } ${scrolled ? "text-gray-600 hover:text-brand-brown" : "text-white/80 hover:text-white"}`}
              >
                {link.label}
              </a>
            ))}
            <Link
              href="/auth/student/login"
              className={`text-sm font-medium px-4 py-1.5 rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy ${
                scrolled
                  ? "border-brand-navy text-brand-navy hover:bg-brand-brown hover:text-white hover:border-brand-brown"
                  : "border-white text-white hover:bg-white/10"
              }`}
            >
              تسجيل الدخول
            </Link>
            <Link
              href="/auth/student/register/step1"
              className="text-sm font-semibold px-4 py-1.5 rounded-lg bg-brand-navy text-white hover:bg-brand-brown transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy"
            >
              إنشاء حساب
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "إغلاق القائمة" : "فتح القائمة"}
            className={`md:hidden p-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy ${
              scrolled ? "text-brand-navy" : "text-white"
            }`}
          >
            {mobileOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden bg-white shadow-lg border-t px-4 py-4 flex flex-col gap-3">
            {NAV_LINKS.map((link) => (
              <a
                key={link.id}
                href={`#${link.id}`}
                onClick={() => setMobileOpen(false)}
                className="text-gray-700 hover:text-brand-brown font-medium py-1.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy"
              >
                {link.label}
              </a>
            ))}
            <div className="flex gap-2 pt-2 border-t">
              <Link
                href="/auth/student/login"
                className="flex-1 text-center text-sm font-medium px-4 py-2 rounded-lg border border-brand-navy text-brand-navy hover:bg-brand-brown hover:text-white hover:border-brand-brown"
              >
                تسجيل الدخول
              </Link>
              <Link
                href="/auth/student/register/step1"
                className="flex-1 text-center text-sm font-semibold px-4 py-2 rounded-lg bg-brand-navy text-white hover:bg-brand-brown"
              >
                إنشاء حساب
              </Link>
            </div>
          </div>
        )}
      </nav>

      {/* HERO */}
      <section
        id="hero"
        ref={(el) => { sectionRefs.current.hero = el; }}
        className="relative min-h-screen flex flex-col items-center justify-center text-center text-white px-4 scroll-mt-16"
      >
        <div className="absolute inset-0 -z-10">
          <img
            src="/images/bg1.jpg"
            className="w-full h-full object-cover object-center"
            alt=""
          />
          <div className="absolute inset-0 bg-brand-navy/70" />
        </div>

        <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold mb-3 drop-shadow-lg max-w-3xl">
          كلية الهندسة المعلوماتية
        </h1>
        <p className="text-xl sm:text-2xl text-brand-beige font-medium mb-6">
          منصة ذكية لإدارة الكلية
        </p>
        <p className="text-lg text-white/90 max-w-2xl mb-8 leading-relaxed">
          منصة إلكترونية موحّدة لإدارة الطلبات والمواد الدراسية والجداول والإعلانات، تجمع الطلاب والأساتذة والمشرفين وإدارة الكلية في مكان واحد.
        </p>
        <div className="flex flex-wrap gap-3 justify-center">
          <Button variant="brand" size="lg" asChild className="px-6 py-5 h-auto text-base">
            <a href="#services">استكشاف الخدمات</a>
          </Button>
          <Button variant="brand-outline" size="lg" asChild className="px-6 py-5 h-auto text-base">
            <Link href="/auth/student/login">تسجيل الدخول</Link>
          </Button>
        </div>
      </section>

      {/* ABOUT */}
      <section
        id="about"
        ref={(el) => { sectionRefs.current.about = el; }}
        className="w-full py-20 bg-white scroll-mt-16"
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <SectionHeading title="عن الكلية والمنصة" />
          <div className="space-y-4 text-gray-700 leading-relaxed text-right">
            <p>
              كلية الهندسة المعلوماتية في جامعة حمص مؤسسة تعليمية تهدف إلى إعداد مهندسين متميزين في مجالات البرمجيات والشبكات، من خلال برامج أكاديمية حديثة وكادر تدريسي متخصص.
            </p>
            <p>
              هذه المنصة هي البوابة الرسمية لإدارة العلاقة بين الطلاب والكادر التدريسي والإدارة، وتتيح للطلاب متابعة موادهم ومحاضراتهم وجدولهم وتقديم طلباتهم الأكاديمية إلكترونياً، كما توفر للأساتذة والمعيدين والمشرفين أدوات متكاملة لإدارة المحتوى والطلبات ضمن نطاق كل منهم.
            </p>
          </div>
        </div>
      </section>

      {/* ANNOUNCEMENTS */}
      <section
        id="announcements"
        ref={(el) => { sectionRefs.current.announcements = el; }}
        className="w-full py-20 bg-brand-beige/50 scroll-mt-16"
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="bg-white rounded-2xl shadow-sm border border-brand-gray/60 p-8 sm:p-10 flex flex-col md:flex-row-reverse items-center gap-8">
            <div className="w-20 h-20 shrink-0 rounded-2xl bg-brand-navy text-brand-beige flex items-center justify-center">
              <Bell size={36} />
            </div>
            <div className="text-right">
              <h2 className="text-2xl font-bold text-brand-navy mb-2">الإعلانات والإشعارات</h2>
              <p className="text-gray-600 leading-relaxed mb-4">
                يبقيك النظام على اطّلاع دائم بكل ما يخص مسارك الدراسي عبر إعلانات موجَّهة مباشرة لسنتك وشعبتك ومقرراتك:
              </p>
              <ul className="space-y-2">
                {ANNOUNCEMENT_TYPES.map((item) => (
                  <li key={item} className="flex flex-row-reverse items-start gap-2 text-gray-700 text-sm">
                    <CheckCircle2 size={18} className="text-brand-brown shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* SCHEDULE */}
      <section
        id="schedule"
        ref={(el) => { sectionRefs.current.schedule = el; }}
        className="w-full py-20 bg-white scroll-mt-16"
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="bg-brand-navy rounded-2xl shadow-sm p-8 sm:p-10 flex flex-col md:flex-row-reverse items-center gap-8">
            <div className="w-20 h-20 shrink-0 rounded-2xl bg-brand-beige text-brand-navy flex items-center justify-center">
              <CalendarDays size={36} />
            </div>
            <div className="text-right flex-1">
              <h2 className="text-2xl font-bold text-white mb-2">الجدول الدراسي</h2>
              <p className="text-white/80 leading-relaxed mb-5">
                يعرض النظام الجدول الأسبوعي للمحاضرات مفصّلاً حسب السنة الدراسية والشعبة والتخصص، مع تحديث فوري عند أي تعديل من إدارة الكلية.
              </p>
              <div className="flex flex-wrap gap-2 justify-end">
                {WEEK_DAYS.map((day) => (
                  <span
                    key={day}
                    className="px-3 py-1.5 rounded-lg bg-white/10 text-brand-beige text-sm font-medium"
                  >
                    {day}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SERVICES */}
      <section
        id="services"
        ref={(el) => { sectionRefs.current.services = el; }}
        className="w-full py-20 bg-brand-beige/50 scroll-mt-16"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <SectionHeading
            title="خدمات النظام"
            description="كل ما يحتاجه الطالب والكادر التدريسي لمتابعة الشؤون الأكاديمية إلكترونياً"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {SERVICES.map((s) => (
              <ServiceCard key={s.title} icon={s.icon} title={s.title} description={s.description} />
            ))}
          </div>
        </div>
      </section>

      {/* CONTACT */}
      <section
        id="contact"
        ref={(el) => { sectionRefs.current.contact = el; }}
        className="w-full py-20 bg-white scroll-mt-16"
      >
        <div className="max-w-2xl mx-auto px-4 sm:px-6">
          <SectionHeading title="تواصل معنا" description="لديك استفسار؟ أرسل رسالتك وسنعاود التواصل معك" />
          <form
            onSubmit={(e) => e.preventDefault()}
            className="bg-white rounded-2xl shadow-sm border border-brand-gray/60 p-6 sm:p-8 space-y-5 text-right"
          >
            <div className="space-y-1.5">
              <Label htmlFor="contact-name">الاسم</Label>
              <Input id="contact-name" placeholder="اكتب اسمك الكامل" className="text-right" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contact-email">البريد الإلكتروني</Label>
              <Input id="contact-email" type="email" placeholder="example@email.com" className="text-right" dir="ltr" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contact-message">الرسالة</Label>
              <Textarea id="contact-message" placeholder="اكتب رسالتك هنا..." rows={5} className="text-right" />
            </div>
            <Button type="submit" variant="brand" size="lg" className="w-full h-auto py-2.5">
              إرسال
            </Button>
          </form>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-brand-navy text-white py-14 px-4 sm:px-8 border-t border-white/10">

        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-10">
          <div>
            <h3 className="text-xl font-semibold mb-4">كلية الهندسة المعلوماتية</h3>
            <p className="text-white/70 text-sm leading-relaxed">
              مؤسسة تعليمية تهدف إلى إعداد مهندسين متميزين في مجالات التكنولوجيا والمعلومات.
            </p>
          </div>
          <div>
            <h3 className="text-xl font-semibold mb-4">روابط سريعة</h3>
            <ul className="space-y-2 text-white/70 text-sm">
              {NAV_LINKS.map((link) => (
                <li key={link.id}>
                  <a
                    href={`#${link.id}`}
                    className="hover:text-brand-brown transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-xl font-semibold mb-4">تواصل معنا</h3>
            <p className="text-white/70 text-sm">البريد الإلكتروني: info@hu-cs.edu.sy</p>
            <p className="text-white/70 text-sm">العنوان: جامعة حمص، حمص – سوريا</p>
          </div>
        </div>
        <div className="text-center text-white/50 text-sm mt-10">
          © 2026 جميع الحقوق محفوظة - كلية الهندسة المعلوماتية
        </div>
      </footer>
    </main>
  );
}
