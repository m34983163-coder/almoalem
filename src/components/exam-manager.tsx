import Link from "next/link";
import ActionForm from "@/components/action-form";
import { createClient } from "@/lib/supabase/server";
import { saveExam, deleteExam } from "@/app/actions/exams";

const input = "w-full rounded-lg border border-border bg-transparent p-2";
type Exam = { id: string; course_id: string; title: string; duration_minutes: number; total_marks: number; pass_marks: number; max_attempts: number; show_result: boolean; show_answers: boolean; is_published: boolean; starts_at: string | null; ends_at: string | null };

const toLocal = (iso: string | null) => iso ? new Intl.DateTimeFormat("sv-SE", { timeZone: "Africa/Cairo", dateStyle: "short", timeStyle: "short" }).format(new Date(iso)).replace(" ", "T") : "";

export default async function ExamManager({ role }: { role: "teacher" | "admin" }) {
  const db = await createClient();
  const [exams, courses] = await Promise.all([
    db.from("exams").select("id,course_id,title,duration_minutes,total_marks,pass_marks,max_attempts,show_result,show_answers,is_published,starts_at,ends_at").is("deleted_at", null).order("created_at", { ascending: false }),
    db.from("courses").select("id,title").is("deleted_at", null).order("title"),
  ]);
  const C = courses.data ?? [];

  const Form = ({ e }: { e?: Exam }) => (
    <ActionForm action={saveExam} submit={e ? "حفظ" : "إنشاء الامتحان"}>
      {e && <input type="hidden" name="id" value={e.id} />}
      {e ? <input type="hidden" name="courseId" value={e.course_id} /> : (
        <select name="courseId" defaultValue="" className={input} required><option value="" disabled>الكورس</option>{C.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select>
      )}
      <input name="title" defaultValue={e?.title} placeholder="اسم الامتحان" className={input} required />
      <div className="grid gap-2 md:grid-cols-3">
        <input name="durationMinutes" type="number" min={1} defaultValue={e?.duration_minutes} placeholder="المدة (دقائق)" className={input} required />
        <input name="passMarks" type="number" min={0} step="0.5" defaultValue={e?.pass_marks} placeholder="درجة النجاح" className={input} required />
        <input name="maxAttempts" type="number" min={1} defaultValue={e?.max_attempts ?? 1} placeholder="عدد المحاولات" className={input} required />
      </div>
      <div className="grid gap-2 md:grid-cols-2">
        <label className="text-sm">يبدأ (توقيت القاهرة)<input name="startsAt" type="datetime-local" defaultValue={toLocal(e?.starts_at ?? null)} className={input} /></label>
        <label className="text-sm">ينتهي<input name="endsAt" type="datetime-local" defaultValue={toLocal(e?.ends_at ?? null)} className={input} /></label>
      </div>
      <div className="flex flex-wrap gap-4 text-sm">
        <label><input type="checkbox" name="showResult" defaultChecked={e?.show_result ?? true} /> إظهار النتيجة للطالب</label>
        <label><input type="checkbox" name="showAnswers" defaultChecked={e?.show_answers} /> إظهار الإجابات الصحيحة بعد التسليم</label>
        <label><input type="checkbox" name="isPublished" defaultChecked={e?.is_published} /> نشر الامتحان</label>
      </div>
    </ActionForm>
  );

  return (
    <div className="space-y-6">
      <section className="max-w-2xl rounded-2xl border border-border bg-surface p-5"><h2 className="mb-3 font-extrabold">امتحان جديد</h2><Form /></section>
      <section className="space-y-3">
        <h2 className="font-extrabold">الامتحانات ({exams.data?.length ?? 0})</h2>
        {((exams.data ?? []) as Exam[]).map((e) => (
          <details key={e.id} className="rounded-2xl border border-border bg-surface p-4">
            <summary className="cursor-pointer font-bold">{e.title} <span className="text-sm font-normal text-muted">· {C.find((c) => c.id === e.course_id)?.title} · {e.total_marks} درجة · {e.is_published ? "منشور" : "مسودة"}</span></summary>
            <div className="mt-4 space-y-4">
              <Link href={`/${role}/exams/${e.id}`} className="inline-block rounded-lg bg-navy px-4 py-2 font-bold text-white">الأسئلة والتصحيح</Link>
              <Form e={e} />
              <ActionForm action={deleteExam} submit="حذف الامتحان" danger className="inline"><input type="hidden" name="id" value={e.id} /></ActionForm>
            </div>
          </details>
        ))}
      </section>
    </div>
  );
}
