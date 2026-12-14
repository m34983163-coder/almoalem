import DashShell from "@/components/dash-shell";
import DownloadButton from "@/components/download-button";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { STUDENT_NAV } from "../nav";

export const metadata = { title: "المذكرات والملفات" };
export const dynamic = "force-dynamic";

/** ملفات الكورسات المشترك فيها الطالب. التنزيل برابط موقّع قصير بعد فحص الصلاحية على الخادم. */
export default async function Files() {
  const me = await requireRole(["student"]);
  const db = await createClient();
  const now = new Date().toISOString();
  const { data: enr } = await db.from("enrollments").select("course_id,courses(id,title,deleted_at)").eq("student_id", me.id).eq("is_active", true).or(`expires_at.is.null,expires_at.gt.${now}`);
  const courses = (enr ?? []).map((e: any) => e.courses).filter((c: any) => c && !c.deleted_at);
  const ids = courses.map((c: any) => c.id);
  const { data: files } = ids.length ? await db.from("lesson_attachments").select("id,title,course_id,lessons(title)").in("course_id", ids).order("created_at") : { data: [] };
  return (
    <DashShell title="لوحة الطالب" name={me.full_name} items={STUDENT_NAV}>
      {courses.length === 0 ? <p className="text-muted">لا توجد ملفات: لم تشترك في أي كورس بعد.</p> : courses.map((c: any) => {
        const list = (files ?? []).filter((f: any) => f.course_id === c.id);
        return (
          <section key={c.id} className="mb-8">
            <h2 className="mb-3 text-xl font-extrabold">{c.title}</h2>
            {list.length === 0 ? <p className="text-muted">لا توجد ملفات.</p> : (
              <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
                {list.map((f: any) => <li key={f.id} className="flex items-center justify-between gap-3 px-4 py-3"><DownloadButton id={f.id} title={f.title} /><span className="text-sm text-muted">{f.lessons?.title}</span></li>)}
              </ul>
            )}
          </section>
        );
      })}
    </DashShell>
  );
}
