import DashShell from "@/components/dash-shell";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { startAttemptAction } from "@/app/actions/attempts";
import { STUDENT_NAV } from "../nav";

export const metadata = { title: "الامتحانات" };
export const dynamic = "force-dynamic";

const fmt = (iso: string) => new Date(iso).toLocaleString("ar-EG", { timeZone: "Africa/Cairo", dateStyle: "medium", timeStyle: "short" });

export default async function ExamsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const me = await requireRole(["student"]);
  const { error } = await searchParams;
  const db = await createClient();
  await db.rpc("finalize_expired_attempts");
  const [exams, attempts] = await Promise.all([
    db.from("exams").select("id,title,duration_minutes,total_marks,pass_marks,max_attempts,starts_at,ends_at,courses(title)").is("deleted_at", null).eq("is_published", true).order("created_at", { ascending: false }),
    db.from("exam_attempts").select("exam_id,status").eq("student_id", me.id),
  ]);
  const now = Date.now();

  return (
    <DashShell title="لوحة الطالب" name={me.full_name} items={STUDENT_NAV}>
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-red-700">{decodeURIComponent(error)}</p>}
      <div className="grid gap-5 md:grid-cols-2">
        {(exams.data ?? []).map((e: any) => {
          const mine = (attempts.data ?? []).filter((a) => a.exam_id === e.id);
          const open = mine.find((a) => a.status === "in_progress");
          const notYet = e.starts_at && new Date(e.starts_at).getTime() > now;
          const ended = e.ends_at && new Date(e.ends_at).getTime() < now;
          const used = mine.length >= e.max_attempts && !open;
          return (
            <article key={e.id} className="rounded-2xl border border-border bg-surface p-5">
              <h2 className="font-extrabold">{e.title}</h2>
              <p className="text-sm text-muted">{e.courses?.title}</p>
              <ul className="mt-2 space-y-1 text-sm"><li>المدة: {e.duration_minutes} دقيقة · الدرجة: {e.total_marks} · النجاح: {e.pass_marks}</li><li>المحاولات: {mine.length} من {e.max_attempts}</li>
                {e.starts_at && <li>يبدأ: {fmt(e.starts_at)}</li>}{e.ends_at && <li>ينتهي: {fmt(e.ends_at)}</li>}</ul>
              <div className="mt-4">
                {notYet ? <p className="text-sm text-muted">لم يبدأ بعد</p> : ended && !open ? <p className="text-sm text-muted">انتهى موعد الامتحان</p> : used ? <p className="text-sm text-muted">استنفدت المحاولات</p> : (
                  <form action={startAttemptAction}><input type="hidden" name="examId" value={e.id} /><button className="rounded-lg bg-brand px-5 py-2 font-bold text-white">{open ? "متابعة الامتحان" : "ابدأ الامتحان"}</button></form>
                )}
              </div>
            </article>
          );
        })}
        {(exams.data ?? []).length === 0 && <p className="text-muted">لا توجد امتحانات متاحة لك حاليًا. سجّل في كورس لتظهر امتحاناته.</p>}
      </div>
    </DashShell>
  );
}
