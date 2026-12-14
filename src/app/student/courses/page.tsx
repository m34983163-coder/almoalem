import Link from "next/link";
import DashShell from "@/components/dash-shell";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { STUDENT_NAV } from "../nav";

export const metadata = { title: "كورساتي" };

export default async function MyCourses() {
  const me = await requireRole(["student"]);
  const db = await createClient();
  const now = new Date().toISOString();
  const { data: enr } = await db.from("enrollments").select("course_id,expires_at,courses(id,title,cover_url,deleted_at)").eq("student_id", me.id).eq("is_active", true).or(`expires_at.is.null,expires_at.gt.${now}`);
  const courses = (enr ?? []).map((e: any) => ({ ...e.courses, expires_at: e.expires_at })).filter((c: any) => c && !c.deleted_at);

  const ids = courses.map((c: any) => c.id);
  const [lessons, progress] = ids.length
    ? await Promise.all([
        db.from("lessons").select("id,course_id").in("course_id", ids).is("deleted_at", null),
        db.from("lesson_progress").select("lesson_id,completed").eq("student_id", me.id).eq("completed", true),
      ])
    : [{ data: [] }, { data: [] }];
  const doneSet = new Set((progress.data ?? []).map((p: any) => p.lesson_id));

  return (
    <DashShell title="لوحة الطالب" name={me.full_name} items={STUDENT_NAV}>
      {courses.length === 0 ? (
        <p className="text-muted">لم تسجّل في أي كورس بعد. <Link href="/student/explore" className="font-bold text-brand">استكشف الكورسات</Link></p>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {courses.map((c: any) => {
            const all = (lessons.data ?? []).filter((l: any) => l.course_id === c.id);
            const done = all.filter((l: any) => doneSet.has(l.id)).length;
            const pct = all.length ? Math.round((done / all.length) * 100) : 0;
            return (
              <Link key={c.id} href={`/student/courses/${c.id}`} className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
                <div className="aspect-video bg-gradient-to-br from-brand/20 to-brand/5">{c.cover_url /* eslint-disable-next-line @next/next/no-img-element */ ? <img src={c.cover_url} alt={c.title} loading="lazy" className="h-full w-full object-cover" /> : null}</div>
                <div className="p-4">
                <h2 className="font-extrabold">{c.title}</h2>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-border"><div className="h-full bg-brand" style={{ width: `${pct}%` }} /></div>
                <p className="mt-2 text-sm text-muted">{done} من {all.length} دروس · {pct}%</p>
                {c.expires_at && <p className="text-xs text-muted">ينتهي الاشتراك: {new Date(c.expires_at).toLocaleDateString("ar-EG")}</p>}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </DashShell>
  );
}
