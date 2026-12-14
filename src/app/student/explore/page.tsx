import Link from "next/link";
import DashShell from "@/components/dash-shell";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { STUDENT_NAV } from "../nav";

export const metadata = { title: "استكشف الكورسات" };

export default async function Explore() {
  const me = await requireRole(["student"]);
  const db = await createClient();
  const [courses, mine] = await Promise.all([
    db.from("public_courses").select("id,title,cover_url,price,is_free").order("title"),
    db.from("enrollments").select("course_id").eq("student_id", me.id).eq("is_active", true),
  ]);
  const owned = new Set((mine.data ?? []).map((e) => e.course_id));

  return (
    <DashShell title="لوحة الطالب" name={me.full_name} items={STUDENT_NAV}>
      <h2 className="mb-4 text-2xl font-extrabold">استكشف الكورسات</h2>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {(courses.data ?? []).map((c) => (
          <article key={c.id} className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
            <div className="aspect-video bg-gradient-to-br from-brand/20 to-brand/5">
              {c.cover_url /* eslint-disable-next-line @next/next/no-img-element */ ? <img src={c.cover_url} alt={c.title} loading="lazy" className="h-full w-full object-cover" /> : null}
            </div>
            <div className="p-4">
              <h3 className="line-clamp-2 min-h-[3rem] font-extrabold leading-snug">{c.title}</h3>
              <p className="mt-2 text-sm font-bold text-brand">{c.is_free ? "مجاني" : `${c.price} ج.م`}</p>
              <Link href={`/student/courses/${c.id}`} className="mt-3 block rounded-lg bg-brand/10 py-2.5 text-center text-sm font-bold text-brand hover:bg-brand/20">
                {owned.has(c.id) ? "متابعة الدراسة" : "عرض التفاصيل"}
              </Link>
            </div>
          </article>
        ))}
        {(courses.data ?? []).length === 0 && <p className="text-muted">لا توجد كورسات منشورة حاليًا.</p>}
      </div>
    </DashShell>
  );
}
