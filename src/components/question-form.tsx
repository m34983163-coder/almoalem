"use client";

import { useState } from "react";
import ActionForm from "@/components/action-form";
import { addQuestion } from "@/app/actions/exams";

const input = "w-full rounded-lg border border-border bg-transparent p-2";

/** examId فارغ = إضافة إلى بنك الأسئلة. */
export default function QuestionForm({ examId, subjects }: { examId?: string; subjects?: { id: string; name: string }[] }) {
  const [type, setType] = useState("mcq");
  return (
    <ActionForm action={addQuestion} submit="إضافة السؤال" key={type}>
      {examId && <input type="hidden" name="examId" value={examId} />}
      <select name="type" value={type} onChange={(e) => setType(e.target.value)} className={input}>
        <option value="mcq">اختيار من متعدد</option>
        <option value="true_false">صح أو خطأ</option>
        <option value="short_answer">إجابة قصيرة</option>
        <option value="essay">مقالي</option>
      </select>
      <textarea name="body" placeholder="نص السؤال" rows={3} className={input} required />
      <input name="imageUrl" placeholder="رابط صورة للسؤال (اختياري، https)" className={input} dir="ltr" />
      <div className="grid gap-2 md:grid-cols-3">
        <input name="marks" type="number" step="0.5" min="0.5" defaultValue={1} className={input} placeholder="الدرجة" required />
        <select name="difficulty" defaultValue="2" className={input}><option value="1">سهل</option><option value="2">متوسط</option><option value="3">صعب</option></select>
        {subjects && <select name="subjectId" defaultValue="" className={input}><option value="">بدون مادة</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>}
      </div>

      {type === "mcq" && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-bold">الخيارات (اختر الصحيح)</legend>
          {[1, 2, 3, 4].map((i) => (
            <label key={i} className="flex items-center gap-2"><input type="radio" name="correctOption" value={i} defaultChecked={i === 1} /><input name={`opt${i}`} placeholder={`الخيار ${i}`} className={input} /></label>
          ))}
        </fieldset>
      )}
      {type === "true_false" && (
        <div className="flex gap-4 text-sm"><label><input type="radio" name="correctBool" value="true" defaultChecked /> صح</label><label><input type="radio" name="correctBool" value="false" /> خطأ</label></div>
      )}
      {type === "short_answer" && <textarea name="shortAnswers" rows={2} placeholder="الإجابات المقبولة (كل إجابة في سطر)" className={input} />}
      <textarea name="explanation" rows={2} placeholder={type === "essay" ? "نموذج إجابة للمصحح (اختياري)" : "شرح الإجابة (اختياري)"} className={input} />
    </ActionForm>
  );
}
