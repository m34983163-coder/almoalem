import AnnouncementForm from "@/components/announcement-form";
import { createClient } from "@/lib/supabase/server";

export default async function AnnouncementsPage({ userId, isAdmin }: { userId: string; isAdmin: boolean }) {
  const db = await createClient();
  let cq = db.from("courses").select("id,title").is("deleted_at", null).order("title");
  if (!isAdmin) cq = cq.eq("teacher_id", userId);
  const [courses, grades, subjects, past] = await Promise.all([
    cq,
    isAdmin ? db.from("grades").select("id,name").is("deleted_at", null).order("sort_order") : Promise.resolve({ data: [] as { id: string; name: string }[] }),
    isAdmin ? db.from("subjects").select("id,name").is("deleted_at", null).order("name") : Promise.resolve({ data: [] as { id: string; name: string }[] }),
    db.from("announcements").select("id,title,body,created_at,course_id,grade_id,subject_id").eq("author_id", userId).order("created_at", { ascending: false }).limit(20),
  ]);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="rounded-2xl border border-border bg-surface p-5">
        <h2 className="mb-3 font-extrabold">إعلان جديد</h2>
        <AnnouncementForm courses={(courses.data ?? []).map((c) => ({ id: c.id, name: c.title }))} grades={grades.data ?? []} subjects={subjects.data ?? []} isAdmin={isAdmin} />
      </section>
      <section className="space-y-2">
        <h2 className="font-extrabold">إعلاناتي السابقة</h2>
        {(past.data ?? []).length === 0 && <p className="text-sm text-muted">لم ترسل إعلانات بعد.</p>}
        {(past.data ?? []).map((a) => (
          <article key={a.id} className="rounded-xl border border-border bg-surface p-3">
            <p className="font-bold">{a.title}</p><p className="whitespace-pre-wrap text-sm">{a.body}</p>
            <p className="mt-1 text-xs text-muted">{new Date(a.created_at).toLocaleString("ar-EG", { timeZone: "Africa/Cairo" })}</p>
          </article>
        ))}
      </section>
    </div>
  );
}
