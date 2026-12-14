import Link from "next/link";
import DashShell from "@/components/dash-shell";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { STUDENT_NAV } from "../nav";

export const metadata = { title: "المحاضرات" };
export const dynamic = "force-dynamic";

/** كل محاضرات الكورسات المشترك فيها الطالب، مع حالة الإكمال. الصلاحيات تحكمها RLS. */
export default async function Lectures() {
  const me = await requireRole(["student"]);
  const db = await createClient();
  const now = new Date().toISOString();
  const { data: enr } = await db.from("enrollments").select("course_id,courses(id,title,deleted_at)").eq("student_id", me.id).eq("is_active", true).or(`expires_at.is.null,expires_at.gt.${now}`);
  const courses = (enr ?? []).map((e: any) => e.courses).filter((c: any) => c && !c.deleted_at);
  const ids = courses.map((c: any) => c.id);
  const [lessons, progress] = ids.length
    ? await Promise.all([
        db.from("lessons").select("id,title,course_id,duration_seconds,sort_order").in("course_id", ids).is("deleted_at", null).order("sort_order"),
        db.from("lesson_progress").select("lesson_id,completed").eq("student_id", me.id),
      ])
    : [{ data: [] }, { data: [] }];
  const done = new Set((progress.data ?? []).filter((p: any) => p.completed).map((p: any) => p.lesson_id));
  return (
    <DashShell title="لوحة الطالب" name={me.full_name} items={STUDENT_NAV}>
      {courses.length === 0 ? <p className="text-muted">لا توجد محاضرات: لم تشترك في أي كورس بعد.</p> : courses.map((c: any) => (
        <section key={c.id} className="mb-8">
          <h2 className="mb-3 text-xl font-extrabold">{c.title}</h2>
          <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
            {(lessons.data ?? []).filter((l: any) => l.course_id === c.id).map((l: any) => (
              <li key={l.id}>
                <Link href={`/student/courses/${c.id}?lesson=${l.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-border/40">
                  <span>{l.title}</span>
                  <span className="shrink-0 text-sm text-muted">{l.duration_seconds ? `${Math.ceil(l.duration_seconds / 60)} د · ` : ""}{done.has(l.id) ? "✓ مكتملة" : "لم تكتمل"}</span>
                </Link>
              </li>
            ))}
            {!(lessons.data ?? []).some((l: any) => l.course_id === c.id) && <li className="px-4 py-3 text-muted">لا توجد محاضرات بعد.</li>}
          </ul>
        </section>
      ))}
    </DashShell>
  );
}
