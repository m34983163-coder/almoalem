import Link from "next/link";
import { notFound } from "next/navigation";
import { GraduationCap, ImageIcon } from "lucide-react";
import { createPublicClient } from "@/lib/supabase/public";
import { getSettings } from "@/lib/settings";

export const revalidate = 60;

const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function load(id: string) {
  if (!uuidRe.test(id)) return null;
  const { data } = await createPublicClient().from("public_courses").select("id,title,description,cover_url,price,is_free").eq("id", id).maybeSingle();
  return data;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const c = await load((await params).id);
  return { title: c?.title ?? "كورس" };
}

/** صفحة تفاصيل الكورس العامة (للزائر). التسجيل في الكورس نفسه من لوحة الطالب. */
export default async function PublicCourse({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await load(id);
  if (!c) notFound();
  const s = await getSettings();
  const wa = s.contact.whatsapp?.replace(/\D/g, "");
  return (
    <>
      <header className="border-b border-border bg-surface">
        <nav className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-2 text-lg font-extrabold"><GraduationCap className="text-brand" /> {s.site_name}</Link>
          <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-bold text-brand">دخول</Link>
        </nav>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8">
        <div className="aspect-video overflow-hidden rounded-2xl bg-gradient-to-br from-brand/20 to-brand/5">
          {c.cover_url /* eslint-disable-next-line @next/next/no-img-element */ ? <img src={c.cover_url} alt={c.title} className="h-full w-full object-cover" />
            : <div className="flex h-full items-center justify-center text-brand/50"><ImageIcon size={56} /></div>}
        </div>
        <h1 className="mt-6 text-3xl font-extrabold leading-snug">{c.title}</h1>
        <p className="mt-2 text-xl font-bold text-brand">{c.is_free ? "مجاني" : `${c.price} ج.م`}</p>
        {c.description && <p className="mt-4 whitespace-pre-line leading-relaxed text-muted">{c.description}</p>}
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          {c.is_free ? (
            <Link href={s.registration.open ? "/register" : "/login"} className="rounded-lg bg-brand px-8 py-3 text-center font-bold text-white">سجّل وابدأ مجانًا</Link>
          ) : (
            <>
              <Link href="/login" className="rounded-lg bg-brand px-8 py-3 text-center font-bold text-white">سجّل دخولك</Link>
              {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-brand/10 px-8 py-3 text-center font-bold text-brand">اشترك عبر واتساب</a>}
            </>
          )}
        </div>
        {!c.is_free && <p className="mt-3 text-sm text-muted">بعد الدفع تفعّل الإدارة الكورس على حسابك ويظهر في «كورساتي».</p>}
      </main>
    </>
  );
}
