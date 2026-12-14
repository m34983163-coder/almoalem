import Link from "next/link";
import { GraduationCap, BookOpen, ClipboardCheck, LineChart, MessageCircle, PlayCircle } from "lucide-react";
import { getLandingData } from "@/lib/landing-data";
import { getSettings } from "@/lib/settings";
import ThemeToggle from "@/components/theme-toggle";
import CourseShowcase from "@/components/course-showcase";

export const revalidate = 60;

const WHY = [
  { icon: BookOpen, t: "محاضرات منظمة", d: "كورسات مقسمة إلى وحدات ودروس مع استكمال المشاهدة من حيث توقفت." },
  { icon: ClipboardCheck, t: "امتحانات تفاعلية", d: "تصحيح تلقائي ومؤقت وسجل محاولات." },
  { icon: LineChart, t: "متابعة مستمرة", d: "نسب تقدم ونتائج واضحة لكل طالب." },
  { icon: PlayCircle, t: "ادرس في أي وقت", d: "شاهد الدروس من الموبايل أو الكمبيوتر وقت ما يناسبك وكرر المشاهدة." },
];
const FAQ = [
  ["كيف أسجّل في كورس مدفوع؟", "اطلب الكورس وسيفعّله فريق الإدارة لحسابك بعد تأكيد الدفع، ثم يظهر في «كورساتي»."],
  ["هل توجد كورسات مجانية؟", "نعم، يمكنك التسجيل في الكورسات المجانية مباشرة من صفحة استكشاف الكورسات بعد إنشاء حسابك."],
  ["ماذا يحدث عند انتهاء الاشتراك؟", "يُغلق محتوى الكورس تلقائيًا وتصلك رسالة تنبيه قبل الانتهاء بثلاثة أيام، ويمكن تجديده من الإدارة."],
  ["هل أستطيع إعادة الامتحان؟", "يحدد المدرس عدد المحاولات المسموح بها لكل امتحان، وتظهر لك المحاولات المتبقية قبل البدء."],
] as const;
const SOCIAL: [keyof ReturnType<typeof socialKeys>, string][] = [["facebook", "فيسبوك"], ["youtube", "يوتيوب"], ["instagram", "إنستجرام"], ["tiktok", "تيك توك"], ["telegram", "تيليجرام"]];
function socialKeys() { return { facebook: 1, youtube: 1, instagram: 1, tiktok: 1, telegram: 1 }; }

export default async function Home() {
  const s = await getSettings();
  const { courses, teachers, grades, error } = await getLandingData(s.courses.landing_limit);
  const phoneDigits = s.contact.whatsapp?.replace(/\D/g, "");
  const cta = s.registration.open ? "/register" : "/login";

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
        <nav className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="flex items-center gap-2 text-lg font-extrabold">
            {s.logo_url ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={s.logo_url} alt="" className="h-8 w-8 object-contain" /> : <GraduationCap className="text-brand" />} {s.site_name}
          </Link>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-bold text-brand">دخول</Link>
            {s.registration.open && <Link href="/register" className="rounded-lg bg-brand px-4 py-2 text-sm font-bold text-white">إنشاء حساب</Link>}
          </div>
        </nav>
      </header>

      <main>
        <section className="mx-auto max-w-3xl px-4 py-16 text-center md:py-24">
          <p className="mb-4 text-sm font-bold text-brand">{s.site_name}</p>
          <h1 className="text-4xl font-extrabold leading-[1.3] md:text-6xl">{s.site_tagline}</h1>
          <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-muted">{s.description}</p>
          <div className="mx-auto mt-8 flex max-w-xs flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
            <Link href="#courses" className="rounded-lg bg-brand px-8 py-3 font-bold text-white">اكتشف كورساتنا</Link>
            <Link href={cta} className="rounded-lg bg-brand/10 px-8 py-3 font-bold text-brand">{s.registration.open ? "ابدأ التعلم الآن" : "تسجيل الدخول"}</Link>
          </div>
        </section>

        {error && <p role="alert" className="mx-auto mb-6 max-w-5xl px-4 text-center text-red-600">تعذّر تحميل بعض البيانات. حاول لاحقًا.</p>}

        <section id="why" className="mx-auto max-w-5xl px-4 pb-16">
          <h2 className="mb-8 text-center text-3xl font-extrabold">ليه إحنا أفضل؟</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {WHY.map(({ icon: Icon, t, d }) => (
              <div key={t} className="rounded-2xl border border-border bg-surface p-5">
                <div className="mb-3 flex items-center justify-between"><h3 className="text-lg font-extrabold">{t}</h3><span className="rounded-full bg-brand/10 p-2.5 text-brand"><Icon size={22} /></span></div>
                <p className="text-sm leading-relaxed text-muted">{d}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="courses" className="mx-auto max-w-5xl px-4 pb-16">
          <h2 className="text-center text-3xl font-extrabold">كورساتنا</h2>
          <p className="mb-8 mt-2 text-center text-sm text-muted">اختر الصف وشوف الكورسات المتاحة</p>
          <CourseShowcase courses={courses} grades={grades} />
        </section>

        {teachers.length > 0 && (
          <section id="teachers" className="mx-auto max-w-5xl px-4 pb-16">
            <h2 className="mb-8 text-center text-3xl font-extrabold">المدرسون</h2>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {teachers.map((t) => (
                <div key={t.id} className="rounded-2xl border border-border bg-surface p-5 text-center">
                  <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-brand/10 text-xl font-extrabold text-brand" style={t.avatar_url ? { backgroundImage: `url(${t.avatar_url})`, backgroundSize: "cover" } : undefined}>{t.avatar_url ? "" : t.full_name.slice(0, 1)}</div>
                  <p className="font-extrabold">{t.full_name}</p>{t.bio && <p className="mt-1 line-clamp-2 text-sm text-muted">{t.bio}</p>}
                </div>
              ))}
            </div>
          </section>
        )}

        <section id="faq" className="mx-auto max-w-3xl px-4 pb-16">
          <h2 className="mb-6 text-center text-3xl font-extrabold">الأسئلة الشائعة</h2>
          <div className="space-y-3">{FAQ.map(([q, a]) => <details key={q} className="rounded-xl border border-border bg-surface p-4"><summary className="cursor-pointer font-bold">{q}</summary><p className="mt-2 text-sm text-muted">{a}</p></details>)}</div>
        </section>
      </main>

      <footer id="contact" className="bg-[#3f4450] px-4 py-10 text-white">
        <div className="mx-auto max-w-5xl">
          <p className="mb-4 text-2xl font-extrabold">{s.site_name}</p>
          <ul className="mb-6 flex flex-wrap gap-2">{SOCIAL.map(([k, label]) => s.social[k] && <li key={k}><a href={s.social[k]} target="_blank" rel="noopener noreferrer" className="block rounded-lg bg-white/10 px-4 py-2 text-sm hover:bg-white/20">{label}</a></li>)}</ul>
          <h3 className="text-lg font-extrabold">بتواجهك مشكلة في المنصة؟</h3>
          <p className="mt-1 text-sm text-white/70">إحنا معاك طول الوقت لحل أي مشكلة تواجهك.</p>
          <ul className="mt-4 space-y-1 text-sm text-white/80">
            {s.contact.email && <li><a href={`mailto:${s.contact.email}`} className="hover:text-gold">{s.contact.email}</a></li>}
            {s.contact.phone && <li dir="ltr" className="text-right">{s.contact.phone}</li>}
          </ul>
          {phoneDigits && <a href={`https://wa.me/${phoneDigits}`} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block rounded-lg border border-white/40 px-5 py-2 text-sm font-bold hover:bg-white/10">تواصل معنا</a>}
          <p className="mt-8 text-center text-xs text-white/60">© {new Date().getFullYear()} {s.site_name}. جميع الحقوق محفوظة.</p>
        </div>
      </footer>

      {phoneDigits && (
        <a href={`https://wa.me/${phoneDigits}`} target="_blank" rel="noopener noreferrer" aria-label="تواصل عبر واتساب" className="fixed bottom-5 start-5 z-40 rounded-full bg-brand p-3.5 text-white shadow-lg"><MessageCircle size={26} /></a>
      )}
    </>
  );
}
