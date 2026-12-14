import Link from "next/link";
import DashShell from "@/components/dash-shell";
import ActionForm from "@/components/action-form";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { enrollFree } from "@/app/actions/content";
import { STUDENT_NAV } from "../nav";

export const metadata = { title: "استكشف الكورسات" };

export default async function Explore() {
  const me = await requireRole(["student"]);
  const db = await createClient();
  const [courses, mine] = await Promise.all([
    db.from("public_courses").select("id,title,description,price,is_free,teacher_name,subject_name").order("title"),
    db.from("enrollments").select("course_id").eq("student_id", me.id).eq("is_active", true),
  ]);
  const owned = new Set((mine.data ?? []).map((e) => e.course_id));

  return (
    <DashShell title="لوحة الطالب" name={me.full_name} items={STUDENT_NAV}>
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {(courses.data ?? []).map((c) => (
          <article key={c.id} className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-extrabold">{c.title}</h2>
            <p className="text-sm text-muted">{c.subject_name} · {c.teacher_name}</p>
            {c.description && <p className="mt-2 line-clamp-3 text-sm">{c.description}</p>}
            <p className="mt-3 font-bold text-brand">{c.is_free ? "مجاني" : `${c.price} ج.م`}</p>
            <div className="mt-3">
              {owned.has(c.id) ? <Link href={`/student/courses/${c.id}`} className="font-bold text-brand">متابعة الدراسة ←</Link>
                : c.is_free ? <ActionForm action={enrollFree} submit="سجّل الآن"><input type="hidden" name="courseId" value={c.id} /></ActionForm>
                : <p className="text-sm text-muted">للاشتراك تواصل مع الإدارة لتفعيل الكورس لك بعد الدفع.</p>}
            </div>
          </article>
        ))}
        {(courses.data ?? []).length === 0 && <p className="text-muted">لا توجد كورسات منشورة حاليًا.</p>}
      </div>
    </DashShell>
  );
}
