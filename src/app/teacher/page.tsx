import DashShell from "@/components/dash-shell";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { TEACHER_NAV } from "@/app/admin/nav";

export const metadata = { title: "لوحة المدرس" };

export default async function TeacherHome() {
  const me = await requireRole(["teacher"]);
  const supabase = await createClient(); // RLS: كورسات المدرس وطلابه فقط
  const [courses, students] = await Promise.all([
    supabase.from("courses").select("id,title,is_published").eq("teacher_id", me.id).is("deleted_at", null),
    supabase.from("enrollments").select("id", { count: "exact", head: true }),
  ]);
  return (
    <DashShell title="لوحة المدرس" name={me.full_name} items={TEACHER_NAV}>
      <div className="mb-6 grid gap-5 md:grid-cols-2">
        <div className="rounded-2xl border border-border bg-surface p-5"><p className="text-sm text-muted">كورساتي</p><p className="text-3xl font-extrabold">{courses.data?.length ?? 0}</p></div>
        <div className="rounded-2xl border border-border bg-surface p-5"><p className="text-sm text-muted">الطلاب المسجلون</p><p className="text-3xl font-extrabold">{students.count ?? 0}</p></div>
      </div>
      <ul className="space-y-2">
        {(courses.data ?? []).map((c) => <li key={c.id} className="rounded-xl border border-border bg-surface p-4">{c.title} <span className="text-sm text-muted">{c.is_published ? "منشور" : "مسودة"}</span></li>)}
      </ul>
    </DashShell>
  );
}
