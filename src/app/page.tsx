import Link from "next/link";
import { GraduationCap, BookOpen, ClipboardCheck, LineChart } from "lucide-react";
import { getLandingData } from "@/lib/landing-data";
import { getSettings } from "@/lib/settings";
import ThemeToggle from "@/components/theme-toggle";

export const revalidate = 60;

const NAV = [["الرئيسية", "/"], ["المراحل", "#stages"], ["المواد", "#subjects"], ["الكورسات", "#courses"], ["المدرسون", "#teachers"], ["من نحن", "#why"], ["تواصل معنا", "#contact"]] as const;
const WHY = [
  { icon: BookOpen, t: "محاضرات منظمة", d: "كورسات مقسمة إلى وحدات ودروس مع استكمال المشاهدة من حيث توقفت." },
  { icon: ClipboardCheck, t: "امتحانات تفاعلية", d: "تصحيح تلقائي ومؤقت وسجل محاولات." },
  { icon: LineChart, t: "متابعة مستمرة", d: "نسب تقدم ونتائج واضحة لكل طالب." },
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
  const { stages, subjects, courses, teachers, error } = await getLandingData(s.courses.landing_limit);
  const phoneDigits = s.contact.whatsapp?.replace(/\D/g, "");

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="flex items-center gap-2 text-xl font-extrabold text-navy dark:text-white">
            {s.logo_url ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={s.logo_url} alt="" className="h-8 w-8 object-contain" /> : <GraduationCap className="text-gold" />} {s.site_name}
          </Link>
          <ul className="hidden gap-5 lg:flex">{NAV.map(([label, href]) => <li key={href}><Link href={href} className="text-sm font-semibold text-muted hover:text-brand">{label}</Link></li>)}</ul>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-bold text-brand">دخول</Link>
            {s.registration.open && <Link href="/register" className="rounded-lg bg-brand px-3 py-2 text-sm font-bold text-white">إنشاء حساب</Link>}
          </div>
        </nav>
      </header>

      <main>
        <section className="bg-navy text-white">
          <div className="mx-auto max-w-6xl px-4 py-20 md:py-28">
            <p className="mb-3 font-bold text-gold">{s.site_tagline}</p>
            <h1 className="text-4xl font-extrabold leading-tight md:text-6xl">طريقك للتفوق يبدأ من هنا.</h1>
            <p className="mt-5 max-w-2xl text-lg text-white/80">منصة تعليمية متكاملة توفر لك أفضل تجربة تعلم، مع محاضرات منظمة وامتحانات تفاعلية ومتابعة مستمرة لمستواك الدراسي.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={s.registration.open ? "/register" : "/login"} className="rounded-xl bg-gold px-6 py-3 font-bold text-navy">ابدأ التعلم الآن</Link>
              <Link href="#courses" className="rounded-xl border border-white/30 px-6 py-3 font-bold">استكشف الكورسات</Link>
            </div>
          </div>
        </section>

        {error && <p role="alert" className="mx-auto mt-6 max-w-6xl px-4 text-red-600">تعذّر تحميل بعض البيانات. حاول لاحقًا.</p>}

        <section id="stages" className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="mb-6 text-2xl font-extrabold">المراحل الدراسية</h2>
          {stages.length === 0 ? <p className="text-muted">لم تتم إضافة مراحل بعد.</p> : (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">{stages.map((x) => <div key={x.id} className="rounded-2xl border border-border bg-surface p-5 text-center font-bold">{x.name}</div>)}</div>
          )}
        </section>

        <section id="subjects" className="mx-auto max-w-6xl px-4 pb-16">
          <h2 className="mb-6 text-2xl font-extrabold">المواد الدراسية</h2>
          {subjects.length === 0 ? <p className="text-muted">لم تتم إضافة مواد بعد.</p> : (
            <div className="flex flex-wrap gap-3">{subjects.map((x) => <span key={x.id} className="rounded-full border border-border bg-surface px-4 py-2 text-sm font-semibold">{x.name}</span>)}</div>
          )}
        </section>

        <section id="courses" className="mx-auto max-w-6xl px-4 pb-16">
          <h2 className="mb-6 text-2xl font-extrabold">الكورسات المميزة</h2>
          {courses.length === 0 ? <p className="text-muted">لا توجد كورسات منشورة بعد.</p> : (
            <div className="grid gap-5 md:grid-cols-3">
              {courses.map((c) => (
                <article key={c.id} className="overflow-hidden rounded-2xl border border-border bg-surface transition hover:-translate-y-1 hover:shadow-lg">
                  <div className="h-36 bg-gradient-to-l from-brand to-navy" style={c.cover_url ? { backgroundImage: `url(${c.cover_url})`, backgroundSize: "cover" } : undefined} />
                  <div className="p-4"><h3 className="font-extrabold">{c.title}</h3><p className="mt-1 text-sm text-muted">{c.subject_name} · {c.teacher_name}</p><p className="mt-3 font-bold text-brand">{c.is_free ? "مجاني" : `${c.price} ج.م`}</p></div>
                </article>
              ))}
            </div>
          )}
        </section>

        {teachers.length > 0 && (
          <section id="teachers" className="mx-auto max-w-6xl px-4 pb-16">
            <h2 className="mb-6 text-2xl font-extrabold">المدرسون المميزون</h2>
            <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
              {teachers.map((t) => (
                <div key={t.id} className="rounded-2xl border border-border bg-surface p-5 text-center">
                  <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-navy text-xl font-extrabold text-gold" style={t.avatar_url ? { backgroundImage: `url(${t.avatar_url})`, backgroundSize: "cover" } : undefined}>{t.avatar_url ? "" : t.full_name.slice(0, 1)}</div>
                  <p className="font-extrabold">{t.full_name}</p>{t.bio && <p className="mt-1 line-clamp-2 text-sm text-muted">{t.bio}</p>}
                </div>
              ))}
            </div>
          </section>
        )}

        <section id="why" className="bg-surface py-16">
          <div className="mx-auto max-w-6xl px-4">
            <h2 className="mb-6 text-2xl font-extrabold">لماذا منصة {s.site_name}؟</h2>
            <div className="grid gap-5 md:grid-cols-3">{WHY.map(({ icon: Icon, t, d }) => <div key={t} className="rounded-2xl border border-border p-6"><Icon className="mb-3 text-brand" /><h3 className="font-extrabold">{t}</h3><p className="mt-1 text-sm text-muted">{d}</p></div>)}</div>
          </div>
        </section>

        <section id="faq" className="mx-auto max-w-3xl px-4 py-16">
          <h2 className="mb-6 text-2xl font-extrabold">الأسئلة الشائعة</h2>
          <div className="space-y-3">{FAQ.map(([q, a]) => <details key={q} className="rounded-xl border border-border bg-surface p-4"><summary className="cursor-pointer font-bold">{q}</summary><p className="mt-2 text-sm text-muted">{a}</p></details>)}</div>
        </section>
      </main>

      <footer id="contact" className="bg-navy py-10 text-sm text-white/80">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 md:flex-row md:items-center md:justify-between">
          <div><p className="font-extrabold text-white">{s.site_name}</p><p>{s.site_tagline}</p></div>
          <ul className="space-y-1">
            {s.contact.email && <li><a href={`mailto:${s.contact.email}`} className="hover:text-gold">{s.contact.email}</a></li>}
            {s.contact.phone && <li dir="ltr" className="text-right">{s.contact.phone}</li>}
            {phoneDigits && <li><a href={`https://wa.me/${phoneDigits}`} target="_blank" rel="noopener noreferrer" className="hover:text-gold">واتساب</a></li>}
          </ul>
          <ul className="flex flex-wrap gap-3">{SOCIAL.map(([k, label]) => s.social[k] && <li key={k}><a href={s.social[k]} target="_blank" rel="noopener noreferrer" className="hover:text-gold">{label}</a></li>)}</ul>
        </div>
        <p className="mt-6 text-center text-white/60">© {new Date().getFullYear()} {s.site_name}. جميع الحقوق محفوظة.</p>
      </footer>
    </>
  );
}
