"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { answerSchema } from "@/lib/validations/exam";

const uuid = z.string().uuid();

/** يبدأ محاولة (أو يستأنف المفتوحة). كل التحققات (الاشتراك، الوقت، عدد المحاولات) داخل الدالة في قاعدة البيانات. */
export async function startAttemptAction(formData: FormData) {
  await requireRole(["student"]);
  const id = uuid.safeParse(formData.get("examId"));
  if (!id.success) redirect("/student/exams?error=bad");
  const db = await createClient();
  await db.rpc("finalize_expired_attempts");
  const { data, error } = await db.rpc("start_exam_attempt", { p_exam: id.data });
  if (error) redirect(`/student/exams?error=${encodeURIComponent(error.message)}`);
  redirect(`/student/exams/attempt/${data}`);
}

export async function saveAnswerAction(input: unknown): Promise<{ ok: boolean; error?: string }> {
  await requireRole(["student"]);
  const p = answerSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "إجابة غير صحيحة" };
  const db = await createClient();
  // RLS: المحاولة للطالب نفسه + قيد التنفيذ + قبل الموعد النهائي
  const { error } = await db.from("student_answers").upsert({
    attempt_id: p.data.attemptId, question_id: p.data.questionId,
    option_id: p.data.optionId ?? null, bool_answer: p.data.boolAnswer ?? null, text_answer: p.data.textAnswer ?? null,
  }, { onConflict: "attempt_id,question_id" });
  return error ? { ok: false, error: "انتهى وقت الامتحان أو تعذّر الحفظ" } : { ok: true };
}

export async function submitAttemptAction(attemptId: string): Promise<{ error?: string }> {
  await requireRole(["student"]);
  if (!uuid.safeParse(attemptId).success) return { error: "طلب غير صحيح" };
  const db = await createClient();
  const { error } = await db.rpc("submit_exam_attempt", { p_attempt: attemptId }); // الدرجة تُحسب على الخادم فقط
  if (error) return { error: error.message };
  revalidatePath("/student/exams", "layout");
  revalidatePath("/student/results");
  return {};
}
