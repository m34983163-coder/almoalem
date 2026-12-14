import DashShell from "@/components/dash-shell";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { TEACHER_NAV } from "@/app/admin/nav";

export const metadata = { title: "طلابي وتقدمهم" };
export const dynamic = "force-dynamic";

/** طلاب كورسات المدرس وتقدمهم. RLS تقصر البيانات على كورساته فقط. */
export default async function Students() {
  const me = await requireRole(["teacher"]);
  const db = await createClient();
  const { data: courses } = await db.from("courses").select("id,title").eq("teacher_id", me.id).is("deleted_at", null);
  const ids = (courses ?? []).map((c) => c.id);
  const { data: enr } = ids.length ? await db.from("enrollments").select("student_id,course_id,is_active,expires_at,profiles:student_id(full_name)").in("course_id", ids).limit(500) : { data: [] };
  const { data: lessons } = ids.length ? await db.from("lessons").select("id,course_id").in("course_id", ids).is("deleted_at", null) : { data: [] };
  const lessonIds = (lessons ?? []).map((l) => l.id);
  const { data: prog } = lessonIds.length ? await db.from("lesson_progress").select("student_id,lesson_id").eq("completed", true).in("lesson_id", lessonIds).limit(5000) : { data: [] };
  const courseOf = new Map((lessons ?? []).map((l) => [l.id, l.course_id]));
  const total = (cid: string) => (lessons ?? []).filter((l) => l.course_id === cid).length;
  const doneBy = (sid: string, cid: string) => (prog ?? []).filter((p) => p.student_id === sid && courseOf.get(p.lesson_id) === cid).length;
  return (
    <DashShell title="لوحة المدرس" name={me.full_name} items={TEACHER_NAV}>
      {(courses ?? []).length === 0 ? <p className="text-muted">لا توجد كورسات بعد.</p> : (courses ?? []).map((c) => {
        const rows = (enr ?? []).filter((e: any) => e.course_id === c.id);
        return (
          <section key={c.id} className="mb-8">
            <h2 className="mb-3 text-xl font-extrabold">{c.title} <span className="text-sm font-normal text-muted">({rows.length} طالب)</span></h2>
            {rows.length === 0 ? <p className="text-muted">لا طلاب بعد.</p> : (
              <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
                <table className="w-full text-right text-sm">
                  <thead className="bg-border/40"><tr><th className="p-3">الطالب</th><th className="p-3">التقدم</th><th className="p-3">الحالة</th></tr></thead>
                  <tbody>{rows.map((e: any) => {
                    const t = total(c.id), d = doneBy(e.student_id, c.id), pct = t ? Math.round((d / t) * 100) : 0;
                    const active = e.is_active && (!e.expires_at || new Date(e.expires_at) > new Date());
                    return <tr key={e.student_id} className="border-t border-border"><td className="p-3">{e.profiles?.full_name ?? "—"}</td><td className="p-3">{d} / {t} ({pct}%)</td><td className="p-3">{active ? "نشط" : "منتهٍ/موقوف"}</td></tr>;
                  })}</tbody>
                </table>
              </div>
            )}
          </section>
        );
      })}
    </DashShell>
  );
}
