import ActionForm from "@/components/action-form";
import QuestionForm from "@/components/question-form";
import { createClient } from "@/lib/supabase/server";
import { deleteQuestion, randomFromBank, gradeEssay } from "@/app/actions/exams";

const input = "w-full rounded-lg border border-border bg-transparent p-2";
const TYPE: Record<string, string> = { mcq: "اختيار من متعدد", true_false: "صح/خطأ", short_answer: "إجابة قصيرة", essay: "مقالي" };

export default async function ExamDetail({ examId }: { examId: string }) {
  const db = await createClient();
  const { data: exam } = await db.from("exams").select("id,title,total_marks,pass_marks,course_id").eq("id", examId).is("deleted_at", null).maybeSingle();
  if (!exam) return <p className="text-red-600">الامتحان غير موجود أو لا تملك صلاحية إدارته.</p>;

  const [questions, subjects, attempts, results] = await Promise.all([
    db.from("questions").select("id,type,body,marks,difficulty").eq("exam_id", examId).is("deleted_at", null).order("sort_order"),
    db.from("subjects").select("id,name").is("deleted_at", null).order("name"),
    db.from("exam_attempts").select("id,student_id,attempt_no,status,profiles(full_name)").eq("exam_id", examId),
    db.from("exam_results").select("attempt_id,score,total,passed,needs_manual_grading").eq("exam_id", examId),
  ]);
  const Q = questions.data ?? [], A = (attempts.data ?? []) as any[], R = results.data ?? [];

  // إجابات المقالي المنتظرة للتصحيح
  const essayIds = Q.filter((q) => q.type === "essay").map((q) => q.id);
  const answers = essayIds.length
    ? (await db.from("student_answers").select("id,attempt_id,question_id,text_answer,awarded_marks").in("question_id", essayIds).in("attempt_id", A.map((a) => a.id).length ? A.map((a) => a.id) : ["00000000-0000-0000-0000-000000000000"])).data ?? []
    : [];
  const toGrade = answers.filter((a) => a.awarded_marks === null);
  const diff = ["", "سهل", "متوسط", "صعب"];

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-extrabold">{exam.title} <span className="text-sm font-normal text-muted">· المجموع {exam.total_marks} · النجاح {exam.pass_marks}</span></h2>

      <section className="space-y-2">
        <h3 className="font-extrabold">الأسئلة ({Q.length})</h3>
        {Q.length === 0 && <p className="text-sm text-muted">لا أسئلة بعد.</p>}
        {Q.map((q, i) => (
          <div key={q.id} className="flex items-start justify-between gap-3 rounded-xl border border-border bg-surface p-3">
            <p className="text-sm">{i + 1}. {q.body} <span className="text-muted">({TYPE[q.type]} · {diff[q.difficulty]} · {q.marks} درجة)</span></p>
            <ActionForm action={deleteQuestion} submit="حذف" danger className="shrink-0"><input type="hidden" name="id" value={q.id} /></ActionForm>
          </div>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-surface p-5"><h3 className="mb-3 font-extrabold">إضافة سؤال</h3><QuestionForm examId={examId} subjects={subjects.data ?? []} /></section>
        <section className="rounded-2xl border border-border bg-surface p-5">
          <h3 className="mb-1 font-extrabold">سحب أسئلة عشوائية من البنك</h3>
          <p className="mb-3 text-sm text-muted">يُنسخ العدد المطلوب لكل مستوى صعوبة. لا يعمل بعد أن يبدأ الطلاب الحل.</p>
          <ActionForm action={randomFromBank} submit="سحب الأسئلة">
            <input type="hidden" name="examId" value={examId} />
            <select name="subjectId" defaultValue="" className={input}><option value="">كل المواد</option>{(subjects.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
            <div className="grid grid-cols-3 gap-2">
              <input name="easy" type="number" min={0} defaultValue={0} className={input} aria-label="سهل" placeholder="سهل" />
              <input name="medium" type="number" min={0} defaultValue={0} className={input} aria-label="متوسط" placeholder="متوسط" />
              <input name="hard" type="number" min={0} defaultValue={0} className={input} aria-label="صعب" placeholder="صعب" />
            </div>
          </ActionForm>
        </section>
      </div>

      <section className="space-y-3">
        <h3 className="font-extrabold">تصحيح الأسئلة المقالية ({toGrade.length})</h3>
        {toGrade.length === 0 && <p className="text-sm text-muted">لا إجابات مقالية تنتظر التصحيح.</p>}
        {toGrade.map((a) => {
          const q = Q.find((x) => x.id === a.question_id)!;
          const at = A.find((x) => x.id === a.attempt_id);
          return (
            <div key={a.id} className="rounded-xl border border-border bg-surface p-4">
              <p className="text-sm font-bold">{at?.profiles?.full_name} — {q.body}</p>
              <p className="my-2 whitespace-pre-wrap rounded-lg bg-background p-3 text-sm">{a.text_answer || "(لم يجب)"}</p>
              <ActionForm action={gradeEssay} submit="حفظ الدرجة" className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="answerId" value={a.id} />
                <input name="marks" type="number" step="0.5" min={0} max={q.marks} className="w-28 rounded-lg border border-border bg-transparent p-2" placeholder={`من ${q.marks}`} required />
              </ActionForm>
            </div>
          );
        })}
      </section>

      <section>
        <h3 className="mb-2 font-extrabold">المحاولات والنتائج ({A.length})</h3>
        <ul className="space-y-1 text-sm">
          {A.map((a) => { const r = R.find((x) => x.attempt_id === a.id); return (
            <li key={a.id}>{a.profiles?.full_name} · محاولة {a.attempt_no} · {r ? `${r.score}/${r.total} ${r.needs_manual_grading ? "(بانتظار التصحيح)" : r.passed ? "ناجح" : "راسب"}` : "قيد الحل"}</li>
          ); })}
        </ul>
      </section>
    </div>
  );
}
