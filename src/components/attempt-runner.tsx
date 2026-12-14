"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { saveAnswerAction, submitAttemptAction } from "@/app/actions/attempts";

export type RQuestion = { id: string; type: "mcq" | "true_false" | "short_answer" | "essay"; body: string; image_url: string | null; marks: number; options: { id: string; text: string }[] };
export type RAnswer = { optionId?: string; boolAnswer?: boolean; textAnswer?: string };

const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

/**
 * الموعد النهائي يأتي من الخادم، والمؤقت هنا للعرض فقط. حتى لو عبث الطالب بالساعة فإن قاعدة البيانات
 * ترفض أي إجابة بعد deadline_at وتحسب الدرجة على الخادم.
 */
export default function AttemptRunner({ attemptId, questions, initial, deadlineAt, serverNow, title }: {
  attemptId: string; questions: RQuestion[]; initial: Record<string, RAnswer>; deadlineAt: string; serverNow: string; title: string;
}) {
  const skew = useRef(new Date(serverNow).getTime() - Date.now());
  const deadline = new Date(deadlineAt).getTime();
  const left = () => Math.max(0, Math.floor((deadline - (Date.now() + skew.current)) / 1000));
  const [remaining, setRemaining] = useState(left);
  const [answers, setAnswers] = useState(initial);
  const [saving, setSaving] = useState<Record<string, "saving" | "saved" | "error">>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const submitted = useRef(false);

  const persist = useCallback(async (qid: string, a: RAnswer) => {
    setSaving((s) => ({ ...s, [qid]: "saving" }));
    const r = await saveAnswerAction({ attemptId, questionId: qid, ...a });
    setSaving((s) => ({ ...s, [qid]: r.ok ? "saved" : "error" }));
  }, [attemptId]);

  const change = (qid: string, a: RAnswer, immediate: boolean) => {
    setAnswers((p) => ({ ...p, [qid]: a }));
    clearTimeout(timers.current[qid]);
    if (immediate) void persist(qid, a);
    else timers.current[qid] = setTimeout(() => void persist(qid, a), 800);
  };

  const finish = useCallback(async () => {
    if (submitted.current) return;
    submitted.current = true; setSubmitting(true); setError("");
    // احفظ ما لم يُحفظ بعد، ثم سلّم
    await Promise.all(Object.entries(timers.current).map(async ([qid, t]) => { clearTimeout(t); const a = answersRef.current[qid]; if (a) await persist(qid, a); }));
    const r = await submitAttemptAction(attemptId);
    if (r.error) { submitted.current = false; setSubmitting(false); setError(r.error); return; }
    window.location.href = "/student/results";
  }, [attemptId, persist]);

  const answersRef = useRef(answers);
  useEffect(() => { answersRef.current = answers; }, [answers]);

  useEffect(() => {
    const t = setInterval(() => { const l = left(); setRemaining(l); if (l <= 0) void finish(); }, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finish]);

  const answered = questions.filter((q) => { const a = answers[q.id]; return a && (a.optionId || a.boolAnswer !== undefined || a.textAnswer?.trim()); }).length;
  const low = remaining <= 60;

  return (
    <div className="space-y-5">
      <div className="sticky top-0 z-20 flex items-center justify-between rounded-2xl border border-border bg-surface p-4 shadow">
        <div><p className="font-extrabold">{title}</p><p className="text-sm text-muted">تمت الإجابة على {answered} من {questions.length}</p></div>
        <p className={`text-2xl font-extrabold tabular-nums ${low ? "text-red-600" : ""}`} aria-live="polite">{fmt(remaining)}</p>
      </div>

      {questions.map((q, i) => {
        const a = answers[q.id] ?? {};
        return (
          <section key={q.id} className="rounded-2xl border border-border bg-surface p-5">
            <p className="mb-3 font-bold">{i + 1}. {q.body} <span className="text-sm font-normal text-muted">({q.marks} درجة)</span></p>
            {q.image_url && /* eslint-disable-next-line @next/next/no-img-element */ <img src={q.image_url} alt="" className="mb-3 max-h-64 rounded-lg" loading="lazy" />}
            {q.type === "mcq" && q.options.map((o) => (
              <label key={o.id} className="mb-1 flex cursor-pointer items-center gap-2 rounded-lg p-2 hover:bg-border/50"><input type="radio" name={q.id} checked={a.optionId === o.id} onChange={() => change(q.id, { optionId: o.id }, true)} disabled={submitting} />{o.text}</label>
            ))}
            {q.type === "true_false" && (
              <div className="flex gap-6">
                <label><input type="radio" name={q.id} checked={a.boolAnswer === true} onChange={() => change(q.id, { boolAnswer: true }, true)} disabled={submitting} /> صح</label>
                <label><input type="radio" name={q.id} checked={a.boolAnswer === false} onChange={() => change(q.id, { boolAnswer: false }, true)} disabled={submitting} /> خطأ</label>
              </div>
            )}
            {q.type === "short_answer" && <input value={a.textAnswer ?? ""} onChange={(e) => change(q.id, { textAnswer: e.target.value }, false)} className="w-full rounded-lg border border-border bg-transparent p-2" placeholder="اكتب إجابتك" disabled={submitting} maxLength={300} />}
            {q.type === "essay" && <textarea value={a.textAnswer ?? ""} onChange={(e) => change(q.id, { textAnswer: e.target.value }, false)} rows={6} className="w-full rounded-lg border border-border bg-transparent p-2" placeholder="اكتب إجابتك" disabled={submitting} />}
            <p className="mt-2 h-4 text-xs text-muted">{saving[q.id] === "saving" ? "جارٍ الحفظ..." : saving[q.id] === "saved" ? "✓ تم الحفظ" : saving[q.id] === "error" ? <span className="text-red-600">تعذّر الحفظ، تحقق من اتصالك</span> : ""}</p>
          </section>
        );
      })}

      {error && <p role="alert" className="text-red-600">{error}</p>}
      <button onClick={() => { if (answered < questions.length && !confirm(`لم تجب على ${questions.length - answered} سؤال. هل تريد التسليم؟`)) return; void finish(); }}
        disabled={submitting} className="rounded-xl bg-brand px-8 py-3 font-bold text-white disabled:opacity-60">{submitting ? "جارٍ التسليم..." : "تسليم الامتحان"}</button>
    </div>
  );
}
