import DashShell from "@/components/dash-shell";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { STUDENT_NAV } from "../nav";

export const metadata = { title: "النتائج" };
export const dynamic = "force-dynamic";

export default async function ResultsPage() {
  const me = await requireRole(["student"]);
  const db = await createClient();
  await db.rpc("finalize_expired_attempts");
  const { data: attempts } = await db.from("exam_attempts").select("id,exam_id,attempt_no,status,submitted_at,exams(title,show_answers)").eq("student_id", me.id).neq("status", "in_progress").order("submitted_at", { ascending: false });
  const A = (attempts ?? []) as any[];
  const ids = A.map((a) => a.id);
  const [results, answers] = ids.length
    ? await Promise.all([
        db.from("exam_results").select("attempt_id,score,total,passed,needs_manual_grading").in("attempt_id", ids), // RLS: فقط إن سمح المدرس بإظهار النتيجة
        db.from("student_answers").select("attempt_id,question_id,option_id,bool_answer,text_answer,is_correct,awarded_marks,questions(body,type,marks)").in("attempt_id", ids),
      ])
    : [{ data: [] as any[] }, { data: [] as any[] }];
  const qids = [...new Set((answers.data ?? []).map((a: any) => a.question_id))];
  // مفاتيح الإجابة: لا تُرجَع إلا إذا سمح الامتحان بذلك (RLS)
  const keys = qids.length ? (await db.from("question_keys").select("question_id,correct_bool,correct_text,correct_option_id,explanation").in("question_id", qids)).data ?? [] : [];
  const optIds = [...new Set([...(answers.data ?? []).map((a: any) => a.option_id), ...keys.map((k) => k.correct_option_id)].filter(Boolean))];
  const optText = new Map((optIds.length ? (await db.from("question_options").select("id,text").in("id", optIds)).data ?? [] : []).map((o) => [o.id, o.text]));

  return (
    <DashShell title="لوحة الطالب" name={me.full_name} items={STUDENT_NAV}>
      {A.length === 0 && <p className="text-muted">لم تسلّم أي امتحان بعد.</p>}
      <div className="space-y-4">
        {A.map((a) => {
          const r = (results.data ?? []).find((x) => x.attempt_id === a.id);
          const mine = (answers.data ?? []).filter((x: any) => x.attempt_id === a.id);
          return (
            <details key={a.id} className="rounded-2xl border border-border bg-surface p-5">
              <summary className="cursor-pointer font-bold">
                {a.exams?.title} · محاولة {a.attempt_no} ·{" "}
                {r ? <span className={r.needs_manual_grading ? "text-muted" : r.passed ? "text-green-700" : "text-red-600"}>{r.score} / {r.total} {r.needs_manual_grading ? "(مؤقتة، بانتظار تصحيح المقالي)" : r.passed ? "ناجح" : "راسب"}</span> : <span className="text-muted">تم التسليم (النتيجة غير معلنة)</span>}
              </summary>
              {a.exams?.show_answers && r && (
                <ol className="mt-4 space-y-3 text-sm">
                  {mine.map((x: any) => {
                    const k = keys.find((y) => y.question_id === x.question_id);
                    const given = x.questions?.type === "mcq" ? optText.get(x.option_id) : x.questions?.type === "true_false" ? (x.bool_answer === null ? undefined : x.bool_answer ? "صح" : "خطأ") : x.text_answer;
                    const correct = x.questions?.type === "mcq" ? optText.get(k?.correct_option_id) : x.questions?.type === "true_false" ? (k?.correct_bool ? "صح" : "خطأ") : (k?.correct_text ?? []).join(" / ");
                    return (
                      <li key={x.question_id} className="rounded-lg border border-border p-3">
                        <p className="font-bold">{x.questions?.body}</p>
                        <p>إجابتك: {given || "—"} {x.awarded_marks !== null && <span className="text-muted">({x.awarded_marks}/{x.questions?.marks})</span>}</p>
                        {x.questions?.type !== "essay" && <p className="text-green-700">الصحيح: {correct || "—"}</p>}
                        {k?.explanation && <p className="text-muted">{k.explanation}</p>}
                      </li>
                    );
                  })}
                </ol>
              )}
            </details>
          );
        })}
      </div>
    </DashShell>
  );
}
